import { pickTile, projectTile } from './projection.js';

/** Owns graphics resources and input listeners. Scene data is read-only. */
export function createMapRenderer(canvas, actions) {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D is unavailable in this browser.');
  const events = new AbortController();
  const sprites = new Map();
  const keys = new Set();
  const camera = { x: 0, y: 0, zoom: 2 };
  let scene = null;
  let width = 0;
  let height = 0;
  let pixelRatio = 1;
  let request = 0;
  let disposed = false;
  let dirty = false;
  let animated = false;
  let spriteOffset = 0;
  let lastFrame = 0;
  let lastTime = 0;
  let epoch = performance.now();
  let drag = null;
  let space = false;
  const listen = (target, type, handler, options = {}) =>
    target.addEventListener(type, handler, {
      ...options,
      signal: events.signal,
    });
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  listen(canvas, 'pointerdown', beginPointer);
  listen(canvas, 'pointermove', movePointer);
  listen(canvas, 'pointerup', endPointer);
  listen(canvas, 'pointercancel', () => {
    drag = null;
  });
  listen(canvas, 'contextmenu', (event) => event.preventDefault());
  listen(
    canvas,
    'wheel',
    (event) => {
      event.preventDefault();
      const point = pointerPosition(event);
      zoomAt(event.deltaY < 0 ? 1 : -1, point.x, point.y);
    },
    { passive: false },
  );
  listen(canvas, 'keydown', handleKeyDown);
  listen(window, 'keyup', (event) => {
    keys.delete(event.key.toLowerCase());
    if (event.code === 'Space') {
      space = false;
      canvas.style.cursor = 'crosshair';
    }
  });
  listen(canvas, 'blur', clearInput);
  listen(window, 'blur', clearInput);
  listen(window, 'resize', resize);

  return {
    update(nextScene) {
      if (disposed) return;
      const changedMap = nextScene.map !== scene?.map;
      scene = nextScene;
      if (changedMap) {
        releaseSprites();
        epoch = performance.now();
        spriteOffset = Math.max(
          0,
          ...scene.map.parts.map((part) => part.yOffset),
        );
        animated = scene.map.parts.some(
          (part) =>
            !part.ufoDoor &&
            part.frames.some((frame) => frame !== part.frames[0]),
        );
        fit();
      }
      invalidate();
    },
    command(type) {
      if (disposed || !scene) return;
      if (type === 'fit') fit();
      else if (type === 'zoom-in') zoomAt(1, width / 2, height / 2);
      else if (type === 'zoom-out') zoomAt(-1, width / 2, height / 2);
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(request);
      observer.disconnect();
      events.abort();
      keys.clear();
      releaseSprites();
      context.clearRect(0, 0, canvas.width, canvas.height);
      scene = null;
    },
  };

  function resize() {
    if (disposed) return;
    const previousWidth = width;
    const previousHeight = height;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    pixelRatio = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    camera.x += (width - previousWidth) / 2;
    camera.y += (height - previousHeight) / 2;
    invalidate();
  }

  function fit() {
    if (!scene || !width || !height) return;
    const { map } = scene;
    const left = -(map.height - 1) * 16;
    const right = (map.width - 1) * 16 + 32;
    const top = -(map.levels - 1) * 24 - spriteOffset;
    const bottom = (map.width + map.height - 2) * 8 + 40;
    const scale = Math.min(
      (width - 100) / (right - left),
      (height - 100) / (bottom - top),
      4,
    );
    camera.zoom =
      zoomLevels.filter((zoom) => zoom <= scale).at(-1) || zoomLevels[0];
    camera.x = Math.round((width - (right + left) * camera.zoom) / 2);
    camera.y = Math.round((height - (bottom + top) * camera.zoom) / 2);
    actions.onZoom?.(camera.zoom);
    invalidate();
  }

  function zoomAt(direction, x, y) {
    const current = zoomLevels.indexOf(camera.zoom);
    const zoom =
      zoomLevels[
        Math.min(zoomLevels.length - 1, Math.max(0, current + direction))
      ];
    camera.x = x - ((x - camera.x) * zoom) / camera.zoom;
    camera.y = y - ((y - camera.y) * zoom) / camera.zoom;
    camera.zoom = zoom;
    actions.onZoom?.(zoom);
    invalidate();
  }

  function invalidate() {
    if (disposed) return;
    dirty = true;
    if (!request) request = requestAnimationFrame(tick);
  }

  function tick(time) {
    request = 0;
    if (disposed || !scene) return;
    const elapsed = lastTime ? Math.min(time - lastTime, 50) : 0;
    lastTime = time;
    if (keys.size) {
      const distance = (elapsed / 1000) * 500;
      camera.x += (Number(keys.has('a')) - Number(keys.has('d'))) * distance;
      camera.y += (Number(keys.has('w')) - Number(keys.has('s'))) * distance;
      dirty = true;
    }
    const frame = Math.floor(Math.max(0, time - epoch) / 100) % 8;
    if (dirty || (animated && frame !== lastFrame)) {
      const start = performance.now();
      draw(frame);
      performance.measure('mapedit:draw', { start, end: performance.now() });
      if (performance.getEntriesByName('mapedit:draw').length > 500)
        performance.clearMeasures('mapedit:draw');
      lastFrame = frame;
      dirty = false;
    }
    if (animated || keys.size) request = requestAnimationFrame(tick);
  }

  function draw(frame) {
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    context.clearRect(0, 0, width, height);
    context.imageSmoothingEnabled = false;
    context.translate(Math.round(camera.x), Math.round(camera.y));
    context.scale(camera.zoom, camera.zoom);
    const { map, activeLevel, selection } = scene;
    for (let z = 0; z <= activeLevel; z++) {
      for (let y = 0; y < map.height; y++) {
        for (let x = 0; x < map.width; x++) {
          const point = projectTile(x, y, z);
          const screenX = point.x * camera.zoom + camera.x;
          const screenY = point.y * camera.zoom + camera.y;
          if (
            screenX > width ||
            screenX + 32 * camera.zoom < 0 ||
            screenY - spriteOffset * camera.zoom > height ||
            screenY + 40 * camera.zoom < 0
          )
            continue;
          const offset = ((z * map.height + y) * map.width + x) * 4;
          const references = map.tiles.subarray(offset, offset + 4);
          const selected =
            selection?.x === x && selection?.y === y && selection?.z === z;
          drawPart(references[0], point, frame);
          if (selected) drawCursor(0, point);
          drawPart(references[1], point, frame);
          drawPart(references[2], point, frame, references[1] !== 0);
          drawPart(references[3], point, frame);
          if (selected) drawCursor(3, point);
        }
      }
    }
  }

  function drawPart(reference, point, frame, half = false) {
    if (reference === 0) return;
    const part = scene.map.parts[reference];
    const spriteIndex = part.frames[part.ufoDoor ? 0 : frame];
    const key = `${part.setIndex}:${spriteIndex}`;
    const image = getSprite(
      key,
      scene.assets.terrainSets[part.setIndex].sprites[spriteIndex],
    );
    const sourceX = half ? 16 : 0;
    context.drawImage(
      image,
      sourceX,
      0,
      32 - sourceX,
      40,
      point.x + sourceX,
      point.y - part.yOffset,
      32 - sourceX,
      40,
    );
  }

  function drawCursor(index, point) {
    const pixels = scene.assets.cursor[index];
    if (pixels)
      context.drawImage(getSprite(`cursor:${index}`, pixels), point.x, point.y);
  }

  function getSprite(key, pixels) {
    if (!sprites.has(key)) {
      const image = document.createElement('canvas');
      image.width = 32;
      image.height = 40;
      const imageContext = image.getContext('2d');
      const data = imageContext.createImageData(32, 40);
      for (let index = 0; index < pixels.length; index++) {
        data.data.set(
          scene.assets.palette.subarray(
            pixels[index] * 4,
            pixels[index] * 4 + 4,
          ),
          index * 4,
        );
      }
      imageContext.putImageData(data, 0, 0);
      sprites.set(key, image);
    }
    return sprites.get(key);
  }

  function releaseSprites() {
    for (const image of sprites.values()) {
      image.width = 0;
      image.height = 0;
    }
    sprites.clear();
  }

  function pointerPosition(event) {
    const bounds = canvas.getBoundingClientRect();
    return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
  }

  function beginPointer(event) {
    if (!scene || (event.button !== 0 && event.button !== 1)) return;
    event.preventDefault();
    canvas.focus();
    const point = pointerPosition(event);
    drag = {
      startX: point.x,
      startY: point.y,
      x: point.x,
      y: point.y,
      pan: event.button === 1 || space,
      moved: false,
    };
    canvas.setPointerCapture(event.pointerId);
    if (drag.pan) canvas.style.cursor = 'grabbing';
  }

  function movePointer(event) {
    if (!drag) return;
    const point = pointerPosition(event);
    if (Math.hypot(point.x - drag.startX, point.y - drag.startY) > 4)
      drag.moved = true;
    if (drag.pan) {
      camera.x += point.x - drag.x;
      camera.y += point.y - drag.y;
      invalidate();
    }
    drag.x = point.x;
    drag.y = point.y;
  }

  function endPointer(event) {
    if (!drag) return;
    if (!drag.pan && !drag.moved && scene) {
      const point = pointerPosition(event);
      const tile = pickTile(
        point.x,
        point.y,
        { ...camera, x: Math.round(camera.x), y: Math.round(camera.y) },
        scene.activeLevel,
        scene.map,
      );
      if (tile) actions.onSelect(tile);
    }
    drag = null;
    if (canvas.hasPointerCapture(event.pointerId))
      canvas.releasePointerCapture(event.pointerId);
    canvas.style.cursor = space ? 'grab' : 'crosshair';
  }

  function handleKeyDown(event) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const moves = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    if (moves[event.key]) {
      event.preventDefault();
      actions.onMoveSelection(...moves[event.key]);
    } else if (event.key === 'PageUp' || event.key === 'PageDown') {
      event.preventDefault();
      actions.onLevelChange(event.key === 'PageUp' ? 1 : -1);
    } else if (event.key === 'Escape') actions.onSelect(null);
    else if (event.key === '+' || event.key === '=') {
      event.preventDefault();
      zoomAt(1, width / 2, height / 2);
    } else if (event.key === '-') {
      event.preventDefault();
      zoomAt(-1, width / 2, height / 2);
    } else if (event.key === 'Home') {
      event.preventDefault();
      fit();
    } else if (event.code === 'Space') {
      event.preventDefault();
      space = true;
      canvas.style.cursor = 'grab';
    } else if (['w', 'a', 's', 'd'].includes(event.key.toLowerCase())) {
      event.preventDefault();
      if (!keys.size) lastTime = performance.now();
      keys.add(event.key.toLowerCase());
      invalidate();
    }
  }

  function clearInput() {
    keys.clear();
    space = false;
    drag = null;
    lastTime = 0;
    canvas.style.cursor = 'crosshair';
  }
}

const zoomLevels = [0.5, 0.75, 1, 1.5, 2, 3, 4, 6, 8];
