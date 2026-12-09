import { pickTile, projectTile } from './projection.js';
import { getVisibleMapBounds } from './bounds.js';
import { drawTileSelector, getTileSelectorBounds } from './selector.js';

const zoomLevels = [0.5, 0.75, 1, 1.5, 2, 3, 4, 6, 8];
const fitPadding = 8;
const revealPadding = 16;

/** Owns graphics resources and input listeners. Scene data is read-only. */
export function createMapRenderer(canvas, actions) {
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('Canvas 2D is unavailable in this browser.');
  }

  const events = new AbortController();
  const sprites = new Map();
  const keys = new Set();
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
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
  let selectionEpoch = epoch;
  let drag = null;
  let space = false;
  let fitted = true;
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
  listen(reducedMotion, 'change', invalidate);

  return {
    update(nextScene) {
      if (disposed) {
        return;
      }

      const changedMap = nextScene.map !== scene?.map;
      const changedLevel = nextScene.activeLevel !== scene?.activeLevel;
      const changedVisibility =
        (nextScene.showNodes ?? true) !== (scene?.showNodes ?? true);
      const changedSelection = ['x', 'y', 'z'].some(
        (axis) => nextScene.selection?.[axis] !== scene?.selection?.[axis],
      );
      const navigate =
        nextScene.nodeNavigation &&
        nextScene.nodeNavigation.sequence !== scene?.nodeNavigation?.sequence;
      if (changedMap || changedSelection) {
        selectionEpoch = performance.now();
      }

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
      } else if (!navigate && fitted && (changedLevel || changedVisibility)) {
        fit();
      }

      if (navigate) {
        revealTile(nextScene.nodeNavigation);
      }

      invalidate();
    },
    command(type) {
      if (disposed || !scene) {
        return;
      }

      if (type === 'fit') {
        fit();
      } else if (type === 'zoom-in') {
        zoomAt(1, width / 2, height / 2);
      } else if (type === 'zoom-out') {
        zoomAt(-1, width / 2, height / 2);
      }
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
    if (disposed) {
      return;
    }

    const previousWidth = width;
    const previousHeight = height;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    pixelRatio = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    camera.x += (width - previousWidth) / 2;
    camera.y += (height - previousHeight) / 2;
    if (fitted && scene) {
      fit();
    }

    invalidate();
  }

  function fit() {
    if (!scene || !width || !height) {
      return;
    }

    const { left, right, top, bottom } = getVisibleMapBounds(scene);
    camera.zoom = Math.min(
      Math.max(1, width - fitPadding * 2) / (right - left),
      Math.max(1, height - fitPadding * 2) / (bottom - top),
    );
    fitted = true;
    camera.x = Math.round((width - (right + left) * camera.zoom) / 2);
    camera.y = Math.round((height - (bottom + top) * camera.zoom) / 2);
    actions.onZoom?.(camera.zoom);
    invalidate();
  }

  function zoomAt(direction, x, y) {
    const zoom =
      direction > 0
        ? (zoomLevels.find((level) => level > camera.zoom + 0.000001) ??
          camera.zoom * 2)
        : (zoomLevels.findLast((level) => level < camera.zoom - 0.000001) ??
          camera.zoom / 2);
    fitted = false;
    camera.x = x - ((x - camera.x) * zoom) / camera.zoom;
    camera.y = y - ((y - camera.y) * zoom) / camera.zoom;
    camera.zoom = zoom;
    actions.onZoom?.(zoom);
    invalidate();
  }

  function revealTile({ x, y, z }) {
    const bounds = getTileSelectorBounds(projectTile(x, y, z));
    camera.x += getRevealShift(
      camera.x + bounds.left * camera.zoom,
      camera.x + bounds.right * camera.zoom,
      width,
    );
    camera.y += getRevealShift(
      camera.y + bounds.top * camera.zoom,
      camera.y + bounds.bottom * camera.zoom,
      height,
    );
    fitted = false;
  }

  function invalidate() {
    if (disposed) {
      return;
    }

    dirty = true;
    if (!request) {
      request = requestAnimationFrame(tick);
    }
  }

  function tick(time) {
    request = 0;
    if (disposed || !scene) {
      return;
    }

    const elapsed = lastTime ? Math.min(time - lastTime, 50) : 0;
    lastTime = time;
    if (keys.size) {
      fitted = false;
      const distance = (elapsed / 1000) * 500;
      camera.x += (Number(keys.has('a')) - Number(keys.has('d'))) * distance;
      camera.y += (Number(keys.has('w')) - Number(keys.has('s'))) * distance;
      dirty = true;
    }

    const frame = Math.floor(Math.max(0, time - epoch) / 100) % 8;
    const pulsing = Boolean(scene.selection) && !reducedMotion.matches;
    if (dirty || (animated && frame !== lastFrame) || pulsing) {
      const start = performance.now();
      draw(frame, Math.max(0, time - selectionEpoch));
      performance.measure('mapedit:draw', { start, end: performance.now() });
      if (performance.getEntriesByName('mapedit:draw').length > 500) {
        performance.clearMeasures('mapedit:draw');
      }

      lastFrame = frame;
      dirty = false;
    }

    if (animated || keys.size || pulsing) {
      request = requestAnimationFrame(tick);
    }
  }

  function draw(frame, elapsed) {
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
            screenY + 41 * camera.zoom < 0
          ) {
            continue;
          }

          const offset = ((z * map.height + y) * map.width + x) * 4;
          const references = map.tiles.subarray(offset, offset + 4);
          const selected =
            selection?.x === x && selection?.y === y && selection?.z === z;
          const group =
            scene.showNodes !== false && z === activeLevel
              ? map.nodeTiles?.[`${x},${y},${z}`]
              : null;
          const marker = {
            elapsed,
            animate: selected && !reducedMotion.matches,
            kind: group ? (group.hasSpawn ? 'spawn' : 'patrol') : 'selection',
            label: group
              ? group.nodes.length > 1
                ? `*${group.nodes.length}`
                : group.nodes[0].id
              : undefined,
          };
          drawPart(references[0], point, frame);
          if (selected || group) {
            drawTileSelector(context, point, {
              ...marker,
              front: false,
            });
          }

          drawPart(references[1], point, frame);
          drawPart(references[2], point, frame, references[1] !== 0);
          drawPart(references[3], point, frame);
          if (selected || group) {
            drawTileSelector(context, point, {
              ...marker,
              front: true,
            });
          }
        }
      }
    }
  }

  function drawPart(reference, point, frame, half = false) {
    if (reference === 0) {
      return;
    }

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
    if (!scene || (event.button !== 0 && event.button !== 1)) {
      return;
    }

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
    if (drag.pan) {
      canvas.style.cursor = 'grabbing';
    }
  }

  function movePointer(event) {
    if (!drag) {
      return;
    }

    const point = pointerPosition(event);
    if (Math.hypot(point.x - drag.startX, point.y - drag.startY) > 4) {
      drag.moved = true;
    }

    if (drag.pan) {
      fitted = false;
      camera.x += point.x - drag.x;
      camera.y += point.y - drag.y;
      invalidate();
    }

    drag.x = point.x;
    drag.y = point.y;
  }

  function endPointer(event) {
    if (!drag) {
      return;
    }

    if (!drag.pan && !drag.moved && scene) {
      const point = pointerPosition(event);
      const tile = pickTile(
        point.x,
        point.y,
        { ...camera, x: Math.round(camera.x), y: Math.round(camera.y) },
        scene.activeLevel,
        scene.map,
      );
      if (tile) {
        actions.onSelect(tile);
      }
    }

    drag = null;
    if (canvas.hasPointerCapture(event.pointerId)) {
      canvas.releasePointerCapture(event.pointerId);
    }

    canvas.style.cursor = space ? 'grab' : 'crosshair';
  }

  function handleKeyDown(event) {
    if (event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }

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
    } else if (event.key === 'Escape') {
      actions.onSelect(null);
    } else if (event.key === '+' || event.key === '=') {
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
      if (!keys.size) {
        lastTime = performance.now();
      }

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

function getRevealShift(start, end, size) {
  if (start >= 0 && end <= size) {
    return 0;
  }

  const padding = Math.min(revealPadding, size / 2);
  if (end - start > size - padding * 2) {
    return (size - start - end) / 2;
  }

  if (start < padding) {
    return padding - start;
  }

  return end > size - padding ? size - padding - end : 0;
}
