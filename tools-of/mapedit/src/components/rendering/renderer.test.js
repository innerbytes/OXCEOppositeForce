import { afterEach, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { createMapRenderer } from './renderer.js';

const cleanups = [];
afterEach(() => {
  cleanups
    .splice(0)
    .reverse()
    .forEach((cleanup) => cleanup());
  vi.restoreAllMocks();
});

it('Renderer_PanAndZoom_KeepsTilePickingInMapCoordinates', async () => {
  // Arrange
  const { canvas, renderer, actions } = setupRenderer();
  renderer.update(createScene());
  await expect.poll(() => countOpaque(canvas)).toBeGreaterThan(0);
  const centerY = 150 + 7 * actions.onZoom.mock.calls.at(-1)[0];
  // Act
  await userEvent.click(canvas, { position: { x: 200, y: centerY } });
  await userEvent.pointer([
    { target: canvas, coords: { x: 200, y: centerY }, keys: '[MouseMiddle>]' },
    { target: canvas, coords: { x: 240, y: centerY + 20 } },
    { keys: '[/MouseMiddle]' },
  ]);
  await userEvent.click(canvas, { position: { x: 240, y: centerY + 20 } });
  canvas.dispatchEvent(
    new WheelEvent('wheel', {
      clientX: canvas.getBoundingClientRect().left + 240,
      clientY: canvas.getBoundingClientRect().top + centerY + 20,
      deltaY: 100,
      cancelable: true,
    }),
  );
  await userEvent.click(canvas, { position: { x: 240, y: centerY + 20 } });
  // Assert
  expect(actions.onSelect.mock.calls).toEqual(
    Array.from({ length: 3 }, () => [{ x: 0, y: 0, z: 0 }]),
  );
});

it('Renderer_SelectionFrame_OccludesBackAndDrawsFrontOverObject', async () => {
  // Arrange
  const { canvas, renderer } = setupRenderer();
  renderer.update({ ...createScene(), selection: { x: 0, y: 0, z: 0 } });
  // Act
  await expect.poll(() => countOpaque(canvas)).toBeGreaterThan(0);
  const hiddenBack = readMapPixel(canvas, 10, 29.5);
  const visibleFront = readMapPixel(canvas, 16, 22);
  // Assert
  expect([...hiddenBack]).toEqual([0, 255, 0, 255]);
  expect(visibleFront[0]).toBeGreaterThanOrEqual(252);
  expect(visibleFront[2]).toBeGreaterThanOrEqual(120);
});

it('Renderer_NodeSelection_UsesColoredOcclusionPassesAndStopsPulsingAfterClearing', () => {
  // Arrange
  const clock = createAnimationClock();
  const { canvas, renderer } = setupRenderer();
  const scene = createScene();
  scene.map.nodeTiles = {
    '0,0,0': { hasSpawn: true, nodes: [{ id: 0 }, { id: 1 }, { id: 2 }] },
  };
  const labels = vi.spyOn(canvas.getContext('2d'), 'fillText');
  renderer.update(scene);
  // Act
  clock.advance(0);
  const idle = [...readMapPixel(canvas, 16, 22)];
  const idleQueue = clock.queue.size;
  renderer.update({ ...scene, selection: { x: 0, y: 0, z: 0 } });
  clock.advance(1000);
  const selected = [...readMapPixel(canvas, 16, 22)];
  const hiddenBack = [...readMapPixel(canvas, 10, 29.5)];
  renderer.update(scene);
  clock.advance(1016);
  // Assert
  expect(idle).toEqual([250, 204, 21, 255]);
  expect(idleQueue).toBe(0);
  expect(selected).toEqual([239, 68, 68, 255]);
  expect(hiddenBack).toEqual([0, 255, 0, 255]);
  expect([...readMapPixel(canvas, 16, 22)]).toEqual(idle);
  expect(labels.mock.calls.every(([label]) => label === '*3')).toBe(true);
  expect(labels).toHaveBeenCalled();
  expect(clock.queue.size).toBe(0);
});

it.each([true, false])(
  'Renderer_NodeVisibility_Spawn%s_HidesMarkersAndLabelsButKeepsSelection',
  (hasSpawn) => {
    // Arrange
    const clock = createAnimationClock();
    const { canvas, renderer, actions } = setupRenderer();
    const scene = createScene();
    scene.map.nodeTiles = { '0,0,0': { hasSpawn, nodes: [{ id: 0 }] } };
    const labels = vi.spyOn(canvas.getContext('2d'), 'fillText');
    renderer.update({ ...scene, showNodes: true });
    clock.advance(0);
    const visible = hasSpawn ? [250, 204, 21] : [30, 64, 175];
    const shownPixels = countColor(canvas, ...visible);
    const shownZoom = actions.onZoom.mock.calls.at(-1)[0];
    labels.mockClear();
    // Act
    renderer.update({ ...scene, showNodes: false });
    clock.advance(16);
    const hiddenPixels = countColor(canvas, ...visible);
    const hiddenLabels = labels.mock.calls.length;
    const hiddenZoom = actions.onZoom.mock.calls.at(-1)[0];
    vi.mocked(performance.now).mockReturnValue(32);
    renderer.update({
      ...scene,
      showNodes: false,
      selection: { x: 0, y: 0, z: 0 },
    });
    clock.advance(32);
    const selection = [...readMapPixel(canvas, 16, 22)];
    const selectedLabels = labels.mock.calls.length;
    renderer.update({ ...scene, showNodes: true });
    clock.advance(48);
    // Assert
    expect(shownPixels).toBeGreaterThan(0);
    expect(hiddenPixels).toBe(0);
    expect(hiddenLabels).toBe(0);
    expect(hiddenZoom).toBeGreaterThan(shownZoom);
    expect(selection).toEqual([252, 120, 120, 255]);
    expect(selectedLabels).toBe(0);
    expect(countColor(canvas, ...visible)).toBeGreaterThan(0);
    expect(labels.mock.calls.map(([label]) => label)).toEqual(['0']);
  },
);

it('Renderer_ConnectionNavigation_RevealsAcrossFloorsWithoutZoomingAndConsumesEachRequestOnce', () => {
  // Arrange
  const clock = createAnimationClock();
  const { canvas, renderer } = setupRenderer();
  const scene = createScene();
  scene.map.width = 20;
  scene.map.height = 20;
  scene.map.levels = 2;
  scene.map.tiles = new Uint8Array(20 * 20 * 2 * 4);
  renderer.update(scene);
  renderer.command('zoom-in');
  renderer.command('zoom-in');
  renderer.command('zoom-in');
  renderer.command('zoom-in');
  clock.advance(0);
  const before = canvas.getContext('2d').getTransform();
  const navigation = { id: 0, x: 19, y: 0, z: 1, sequence: 1 };
  const next = {
    ...scene,
    activeLevel: 1,
    selection: { x: 19, y: 0, z: 1 },
    showNodes: false,
    nodeNavigation: navigation,
  };
  // Act
  renderer.update(next);
  clock.advance(16);
  const revealed = canvas.getContext('2d').getTransform();
  renderer.command('zoom-in');
  clock.advance(32);
  const manuallyZoomed = canvas.getContext('2d').getTransform();
  renderer.update(next);
  clock.advance(48);
  const afterUpdate = canvas.getContext('2d').getTransform();
  // Assert
  expect(before.a).toBe(revealed.a);
  expect(revealed.e).not.toBe(before.e);
  expect(306 * revealed.a + revealed.e).toBeGreaterThanOrEqual(15);
  expect(334 * revealed.a + revealed.e).toBeLessThanOrEqual(385);
  expect(129.5 * revealed.d + revealed.f).toBeGreaterThanOrEqual(15);
  expect(168.5 * revealed.d + revealed.f).toBeLessThanOrEqual(285);
  expect(afterUpdate.toString()).toBe(manuallyZoomed.toString());
});

it('Renderer_ConnectionNavigation_LeavesVisibleTargetsAndFittedZoomUnchanged', () => {
  // Arrange
  const clock = createAnimationClock();
  const { canvas, renderer } = setupRenderer();
  const scene = createScene();
  scene.map.levels = 2;
  scene.map.tiles = new Uint8Array([2, 0, 0, 3, 0, 0, 0, 0]);
  scene.selection = { x: 0, y: 0, z: 0 };
  renderer.update(scene);
  renderer.command('zoom-out');
  clock.advance(0);
  const before = canvas.getContext('2d').getTransform();
  // Act
  const navigation = { id: 0, x: 0, y: 0, z: 0, sequence: 1 };
  renderer.update({ ...scene, nodeNavigation: navigation });
  clock.advance(16);
  const visible = canvas.getContext('2d').getTransform();
  renderer.update({
    ...scene,
    activeLevel: 1,
    nodeNavigation: { ...navigation, z: 1, sequence: 2 },
  });
  clock.advance(32);
  const after = canvas.getContext('2d').getTransform();
  // Assert
  expect(after.a).toBe(before.a);
  expect(visible.toString()).toBe(before.toString());
});

it('Renderer_SinglePatrolNode_DisplaysItsIdIncludingZero', () => {
  // Arrange
  const clock = createAnimationClock();
  const { canvas, renderer } = setupRenderer();
  const scene = createScene();
  scene.map.nodeTiles = { '0,0,0': { hasSpawn: false, nodes: [{ id: 0 }] } };
  const labels = vi.spyOn(canvas.getContext('2d'), 'fillText');
  // Act
  renderer.update(scene);
  clock.advance(0);
  // Assert
  expect(labels.mock.calls.map(([label]) => label)).toEqual(['0']);
});

it('Renderer_NodeFloors_HidesLowerMarkersAndLabelsOnlyTheActiveFloor', () => {
  // Arrange
  const clock = createAnimationClock();
  const { canvas, renderer } = setupRenderer();
  const scene = createScene();
  scene.map.levels = 2;
  scene.map.tiles = new Uint8Array([2, 0, 0, 0, 0, 0, 0, 0]);
  scene.map.nodeTiles = {
    '0,0,0': { hasSpawn: true, nodes: [{ id: 9 }] },
    '0,0,1': { hasSpawn: false, nodes: [{ id: 10 }, { id: 11 }] },
  };
  const labels = vi.spyOn(canvas.getContext('2d'), 'fillText');
  renderer.update(scene);
  clock.advance(0);
  const groundLabels = labels.mock.calls.map(([label]) => label);
  const fitted = getPaintedBounds(canvas);
  labels.mockClear();
  // Act
  renderer.update({ ...scene, activeLevel: 1 });
  clock.advance(16);
  // Assert
  expect(groundLabels).toEqual(['9']);
  expect(fitted.top).toBeGreaterThanOrEqual(7);
  expect(countColor(canvas, 250, 204, 21)).toBe(0);
  expect(countColor(canvas, 30, 64, 175)).toBeGreaterThan(0);
  expect(labels.mock.calls.map(([label]) => label)).toEqual(['*2']);
});

it('Renderer_ReducedMotion_NodeSelectionKeepsItsBaseColorWithoutSchedulingAnimation', () => {
  // Arrange
  vi.spyOn(window, 'matchMedia').mockReturnValue({
    matches: true,
    addEventListener: () => {},
  });
  const clock = createAnimationClock();
  const { canvas, renderer } = setupRenderer();
  const scene = createScene();
  scene.map.nodeTiles = { '0,0,0': { hasSpawn: false, nodes: [{ id: 0 }] } };
  // Act
  renderer.update({ ...scene, selection: { x: 0, y: 0, z: 0 } });
  clock.advance(1000);
  // Assert
  expect([...readMapPixel(canvas, 16, 22)]).toEqual([30, 64, 175, 255]);
  expect(clock.queue.size).toBe(0);
});

it('Renderer_DifferentRefreshRates_UsesSameElapsedTimeAnimationPhase', () => {
  // Arrange
  const queue = new Map();
  let sequence = 0;
  vi.spyOn(performance, 'now').mockReturnValue(0);
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
    queue.set(++sequence, callback);

    return sequence;
  });
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) =>
    queue.delete(id),
  );
  const advance = (time) => {
    const callbacks = [...queue.values()];
    queue.clear();
    callbacks.forEach((callback) => callback(time));
  };

  const scene = createScene();
  scene.map.parts[3].frames = [1, 2, 1, 2, 1, 2, 1, 2];
  const first = setupRenderer();
  first.renderer.update(scene);
  // Act
  advance(0);
  advance(100);
  const slow = first.canvas.toDataURL();
  first.renderer.dispose();
  const second = setupRenderer();
  second.renderer.update(scene);
  for (let time = 0; time <= 100; time += 10) {
    advance(time);
  }

  const fast = second.canvas.toDataURL();
  // Assert
  expect(fast).toBe(slow);
});

it('Renderer_StaticMapSelection_PulsesByElapsedTimeAndStopsAfterClearing', () => {
  // Arrange
  const queue = new Map();
  let sequence = 0;
  vi.spyOn(performance, 'now').mockReturnValue(0);
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
    queue.set(++sequence, callback);

    return sequence;
  });
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) =>
    queue.delete(id),
  );
  const advance = (time) => {
    const callbacks = [...queue.values()];
    queue.clear();
    callbacks.forEach((callback) => callback(time));
  };

  const { canvas, renderer } = setupRenderer();
  const scene = { ...createScene(), selection: { x: 0, y: 0, z: 0 } };
  renderer.update(scene);
  // Act
  advance(0);
  const red = [...readMapPixel(canvas, 16, 22)];
  advance(1000);
  const white = [...readMapPixel(canvas, 16, 22)];
  advance(2000);
  const returned = [...readMapPixel(canvas, 16, 22)];
  renderer.update({ ...scene, selection: null });
  advance(2016);
  // Assert
  expect(red).toEqual([252, 120, 120, 255]);
  expect(white).toEqual([255, 255, 255, 255]);
  expect(returned).toEqual(red);
  expect(queue.size).toBe(0);
});

it('Renderer_DisposeAndRecreate_ReleasesOldInputListeners', async () => {
  // Arrange
  const first = setupRenderer();
  first.renderer.update(createScene());
  first.renderer.dispose();
  const secondActions = createActions();
  const second = createMapRenderer(first.canvas, secondActions);
  cleanups.push(() => second.dispose());
  second.update(createScene());
  // Act
  first.canvas.focus();
  await userEvent.keyboard('{ArrowRight}');
  // Assert
  expect(first.actions.onMoveSelection).not.toHaveBeenCalled();
  expect(secondActions.onMoveSelection).toHaveBeenCalledExactlyOnceWith(1, 0);
});

it('Renderer_LevelChange_RevealsUpperFloorAndRetainsGroundFloor', async () => {
  // Arrange
  const { canvas, renderer } = setupRenderer();
  const scene = createScene();
  scene.map.levels = 2;
  scene.assets.terrainSets[0].sprites.push(
    scene.assets.terrainSets[0].sprites[0].map((pixel) => (pixel ? 3 : 0)),
  );
  scene.map.parts.push({ ...scene.map.parts[2], frames: Array(8).fill(3) });
  scene.map.tiles = new Uint8Array([2, 0, 0, 0, 4, 0, 0, 3]);
  renderer.update(scene);
  await expect.poll(() => countOpaque(canvas)).toBeGreaterThan(0);
  const hiddenUpperFloor = countColor(canvas, 255, 0, 0);
  // Act
  renderer.update({ ...scene, activeLevel: 1 });
  await expect.poll(() => countColor(canvas, 0, 255, 0)).toBeGreaterThan(0);
  // Assert
  expect(hiddenUpperFloor).toBe(0);
  expect(countColor(canvas, 0, 0, 255)).toBeGreaterThan(0);
  expect(countColor(canvas, 255, 0, 0)).toBeGreaterThan(0);
});

it('Renderer_IntersectingWalls_ClipsNorthWallToRightHalf', async () => {
  // Arrange
  const { canvas, renderer } = setupRenderer();
  const scene = createScene();
  scene.assets.terrainSets[0].sprites[2] = new Uint8Array(1280).fill(3);
  scene.map.parts[2].frames = Array(8).fill(1);
  scene.map.parts[3].frames = Array(8).fill(2);
  scene.map.tiles = new Uint8Array([0, 2, 3, 0]);
  renderer.update(scene);
  await expect.poll(() => countColor(canvas, 255, 0, 0)).toBeGreaterThan(0);
  const clipped = countColor(canvas, 255, 0, 0);
  const visibleWestWall = countColor(canvas, 0, 255, 0);
  // Act
  renderer.update({
    ...scene,
    map: { ...scene.map, tiles: new Uint8Array([0, 0, 3, 0]) },
  });
  await expect
    .poll(() => countColor(canvas, 255, 0, 0))
    .toBeGreaterThan(clipped * 1.9);
  // Assert
  expect(visibleWestWall).toBeGreaterThan(0);
  expect(countColor(canvas, 255, 0, 0) / clipped).toBeCloseTo(2, 1);
});

it.each([
  { width: 1000, height: 800, axis: 'width' },
  { width: 1000, height: 300, axis: 'height' },
])(
  'Renderer_InitialAndCommandFit_FillsViewportBy$axis',
  async ({ width, height, axis }) => {
    // Arrange
    const { canvas, renderer, actions } = setupRenderer(width, height);
    const scene = createScene();
    scene.map.width = 20;
    scene.map.height = 20;
    scene.map.levels = 5;
    scene.map.parts[3].yOffset = 200;
    scene.map.tiles = new Uint8Array(20 * 20 * 5 * 4);
    for (let tile = 0; tile < 400; tile++) {
      scene.map.tiles[tile * 4] = 2;
    }

    scene.assets.terrainSets[0].sprites[0] = new Uint8Array(1280).fill(1);
    // Act
    renderer.update(scene);
    await expect.poll(() => countOpaque(canvas)).toBeGreaterThan(0);
    const initial = canvas.toDataURL();
    const fittedZoom = actions.onZoom.mock.calls.at(-1)[0];
    renderer.command('zoom-in');
    const enlargedZoom = actions.onZoom.mock.calls.at(-1)[0];
    renderer.command('zoom-out');
    const reducedZoom = actions.onZoom.mock.calls.at(-1)[0];
    renderer.command('fit');
    await expect.poll(() => canvas.toDataURL()).toBe(initial);
    // Assert
    const bounds = getPaintedBounds(canvas);
    expect(bounds[axis]).toBeGreaterThanOrEqual(
      (axis === 'width' ? width : height) - 18,
    );
    expect(bounds.left).toBeGreaterThanOrEqual(7);
    expect(bounds.top).toBeGreaterThanOrEqual(7);
    expect(bounds.right).toBeLessThanOrEqual(width - 7);
    expect(bounds.bottom).toBeLessThanOrEqual(height - 7);
    expect(enlargedZoom).toBeGreaterThan(fittedZoom);
    expect(reducedZoom).toBeLessThan(enlargedZoom);
    expect(actions.onZoom.mock.calls.at(-1)[0]).toBeCloseTo(fittedZoom);
  },
);

it('Renderer_SmallFragment_FitsBeyondFormerZoomCap', async () => {
  // Arrange
  const { canvas, renderer, actions } = setupRenderer();
  // Act
  renderer.update(createScene());
  await expect.poll(() => countOpaque(canvas)).toBeGreaterThan(0);
  // Assert
  expect(actions.onZoom.mock.calls.at(-1)[0]).toBeGreaterThan(8);
  expect(getPaintedBounds(canvas).height).toBeGreaterThanOrEqual(282);
});

it('Renderer_ClosedUfoDoor_DoesNotCycleItsFrames', () => {
  // Arrange
  const queue = new Map();
  let sequence = 0;
  vi.spyOn(performance, 'now').mockReturnValue(0);
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
    queue.set(++sequence, callback);

    return sequence;
  });
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) =>
    queue.delete(id),
  );
  const advance = (time) => {
    const callbacks = [...queue.values()];
    queue.clear();
    callbacks.forEach((callback) => callback(time));
  };

  const { canvas, renderer } = setupRenderer();
  const scene = createScene();
  scene.map.parts[3] = {
    ...scene.map.parts[3],
    frames: [1, 2, 1, 2, 1, 2, 1, 2],
    ufoDoor: true,
  };
  renderer.update(scene);
  advance(0);
  const closed = canvas.toDataURL();
  // Act
  renderer.update(scene);
  advance(100);
  // Assert
  expect(canvas.toDataURL()).toBe(closed);
});

function setupRenderer(width = 400, height = 300) {
  const canvas = document.createElement('canvas');
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  canvas.tabIndex = 0;
  document.body.append(canvas);
  const actions = createActions();
  const renderer = createMapRenderer(canvas, actions);
  cleanups.push(() => {
    renderer.dispose();
    canvas.remove();
  });

  return { canvas, renderer, actions };
}

function createAnimationClock() {
  const queue = new Map();
  let sequence = 0;
  vi.spyOn(performance, 'now').mockReturnValue(0);
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
    queue.set(++sequence, callback);

    return sequence;
  });
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) =>
    queue.delete(id),
  );

  return {
    queue,
    advance(time) {
      const callbacks = [...queue.values()];
      queue.clear();
      callbacks.forEach((callback) => callback(time));
    },
  };
}

function createActions() {
  return {
    onSelect: vi.fn(),
    onMoveSelection: vi.fn(),
    onLevelChange: vi.fn(),
    onZoom: vi.fn(),
  };
}

function createScene() {
  const floor = new Uint8Array(1280);
  for (let y = 24; y < 40; y++) {
    for (let x = 0; x < 32; x++) {
      if (Math.abs(x - 15.5) / 16 + Math.abs(y - 31.5) / 8 <= 1) {
        floor[y * 32 + x] = 1;
      }
    }
  }

  const object = new Uint8Array(1280);
  for (let y = 10; y < 32; y++) {
    for (let x = 8; x < 24; x++) {
      object[y * 32 + x] = 2;
    }
  }

  const palette = new Uint8Array(1024);
  palette.set([0, 0, 255, 255, 0, 255, 0, 255, 255, 0, 0, 255], 4);
  const record = {
    frames: Array(8).fill(0),
    yOffset: 0,
    setIndex: 0,
    ufoDoor: false,
  };
  const map = {
    id: 'TEST',
    width: 1,
    height: 1,
    levels: 1,
    tiles: new Uint8Array([2, 0, 0, 3]),
    parts: [
      { ...record },
      { ...record },
      { ...record },
      { ...record, frames: Array(8).fill(1) },
    ],
  };
  const assets = {
    palette,
    terrainSets: [
      { sprites: [floor, object, object.map((pixel) => (pixel ? 3 : 0))] },
    ],
  };

  return { map, assets, activeLevel: 0, selection: null };
}

function countOpaque(canvas) {
  const pixels = canvas
    .getContext('2d')
    .getImageData(0, 0, canvas.width, canvas.height).data;
  let count = 0;
  for (let index = 3; index < pixels.length; index += 4) {
    if (pixels[index]) {
      count++;
    }
  }

  return count;
}

function countColor(canvas, red, green, blue) {
  const pixels = canvas
    .getContext('2d')
    .getImageData(0, 0, canvas.width, canvas.height).data;
  let count = 0;
  for (let index = 0; index < pixels.length; index += 4) {
    if (
      pixels[index] === red &&
      pixels[index + 1] === green &&
      pixels[index + 2] === blue &&
      pixels[index + 3]
    ) {
      count++;
    }
  }

  return count;
}

function getPaintedBounds(canvas) {
  const pixels = canvas
    .getContext('2d')
    .getImageData(0, 0, canvas.width, canvas.height).data;
  let left = canvas.width;
  let top = canvas.height;
  let right = 0;
  let bottom = 0;
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      if (!pixels[(y * canvas.width + x) * 4 + 3]) {
        continue;
      }

      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x + 1);
      bottom = Math.max(bottom, y + 1);
    }
  }

  return {
    left,
    top,
    right,
    bottom,
    width: right - left,
    height: bottom - top,
  };
}

function readMapPixel(canvas, x, y) {
  const context = canvas.getContext('2d');
  const point = new DOMPoint(x, y).matrixTransform(context.getTransform());

  return context.getImageData(Math.floor(point.x), Math.floor(point.y), 1, 1)
    .data;
}
