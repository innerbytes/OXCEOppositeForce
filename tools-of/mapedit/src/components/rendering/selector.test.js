import { expect, it, vi } from 'vitest';
import { drawTileSelector, getTileSelectorBounds } from './selector.js';

it('Selector_ElapsedTime_TransitionsFromOriginalRedToWhiteAndBack', () => {
  // Arrange
  const { canvas, context } = createCanvas(8);
  // Act
  const colors = [0, 500, 1000, 1500, 2000].map((elapsed) => {
    context.clearRect(-2, -2, 40, 48);
    drawTileSelector(context, { x: 0, y: 0 }, { front: true, elapsed });

    return readPixel(canvas, 16, 22, 8);
  });
  // Assert
  expect(colors).toEqual([
    [252, 120, 120, 255],
    [254, 188, 188, 255],
    [255, 255, 255, 255],
    [254, 188, 188, 255],
    [252, 120, 120, 255],
  ]);
});

it.each([1.5, 4, 8])('Selector_Zoom%s_RasterizesSmoothVectorEdges', (zoom) => {
  // Arrange
  const { canvas, context } = createCanvas(zoom);
  // Act
  for (const front of [false, true]) {
    drawTileSelector(context, { x: 0, y: 0 }, { front, elapsed: 0 });
  }

  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
  // Assert
  expect(
    pixels.some((value, index) => index % 4 === 3 && value > 0 && value < 255),
  ).toBe(true);
  expect(readPixel(canvas, 16, 22, zoom)).toEqual([252, 120, 120, 255]);
});

it('Selector_StrokeWidthAndBounds_UsesTwoMapUnitsAndIncludesStrokeExtents', () => {
  // Arrange
  const { canvas, context } = createCanvas(8);
  // Act
  drawTileSelector(context, { x: 0, y: 0 }, { front: true, elapsed: 0 });
  const row = context.getImageData(16 + 14 * 8, 16 + 22 * 8, 4 * 8, 1).data;
  const opaque = Array.from(row).filter(
    (value, index) => index % 4 === 3 && value === 255,
  ).length;
  const bounds = getTileSelectorBounds({ x: 10, y: 20 });
  // Assert
  expect(opaque).toBe(16);
  expect(bounds).toEqual({ left: 12, right: 40, top: 21.5, bottom: 60.5 });
  expect(canvas.width).toBeGreaterThan(bounds.right);
});

it('Selector_ReducedMotion_UsesSteadyHighContrastWhite', () => {
  // Arrange
  const { canvas, context } = createCanvas(8);
  // Act
  drawTileSelector(
    context,
    { x: 0, y: 0 },
    { front: true, elapsed: 0, animate: false },
  );
  // Assert
  expect(readPixel(canvas, 16, 22, 8)).toEqual([255, 255, 255, 255]);
});

it.each([
  [
    'spawn',
    [250, 204, 21, 255],
    [
      [255, 255, 255, 255],
      [250, 204, 21, 255],
      [239, 68, 68, 255],
      [250, 204, 21, 255],
      [255, 255, 255, 255],
    ],
  ],
  [
    'patrol',
    [30, 64, 175, 255],
    [
      [255, 255, 255, 255],
      [96, 165, 250, 255],
      [30, 64, 175, 255],
      [167, 86, 255, 255],
      [255, 255, 255, 255],
    ],
  ],
])(
  'Selector_Node_%s_IsStaticUntilSelectedThenRepeatsItsFullColorCycle',
  (kind, base, expected) => {
    // Arrange
    const { canvas, context } = createCanvas(8);
    const draw = (elapsed, animate) => {
      context.clearRect(-2, -2, 40, 48);
      drawTileSelector(
        context,
        { x: 0, y: 0 },
        { front: true, elapsed, animate, kind },
      );

      return readPixel(canvas, 16, 22, 8);
    };

    // Act
    const idle = [draw(0, false), draw(1000, false)];
    const times = expected.map(
      (_, index) => (index * 2000) / (expected.length - 1),
    );
    const pulse = times.map((time) => draw(time, true));
    const repeated = times.map((time) => draw(time + 2000, true));
    const transition = draw(250, true);
    // Assert
    expect(idle).toEqual([base, base]);
    expect(pulse).toEqual(expected);
    expect(repeated).toEqual(expected);
    expect(transition).not.toEqual(expected[0]);
    expect(transition).not.toEqual(expected[1]);
  },
);

it.each(['0', '*2', '*3', '250'])(
  'Selector_Label_%s_DrawsTextOnlyInTheFrontPass',
  (label) => {
    // Arrange
    const { context } = createCanvas(4);
    const fill = vi.spyOn(context, 'fillText');
    // Act
    drawTileSelector(
      context,
      { x: 0, y: 0 },
      { front: false, elapsed: 0, kind: 'spawn', label, animate: false },
    );
    const backCalls = fill.mock.calls.length;
    drawTileSelector(
      context,
      { x: 0, y: 0 },
      { front: true, elapsed: 0, kind: 'spawn', label, animate: false },
    );
    // Assert
    expect(backCalls).toBe(0);
    expect(fill).toHaveBeenCalledExactlyOnceWith(label, 16, 9.5);
  },
);

function createCanvas(zoom) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(32 * zoom + 32);
  canvas.height = Math.ceil(44 * zoom + 32);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.setTransform(zoom, 0, 0, zoom, 16, 16);
  context.imageSmoothingEnabled = false;

  return { canvas, context };
}

function readPixel(canvas, x, y, zoom) {
  return [
    ...canvas
      .getContext('2d')
      .getImageData(Math.floor(16 + x * zoom), Math.floor(16 + y * zoom), 1, 1)
      .data,
  ];
}
