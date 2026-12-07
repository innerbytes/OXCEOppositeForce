const lineWidth = 2;
const baseColor = [252, 120, 120];
const pulseDuration = 2000;
const backPaths = [
  [
    [3, 33],
    [3, 9],
    [16, 2.5],
    [29, 9],
    [29, 33],
  ],
  [
    [16, 2.5],
    [16, 26.5],
  ],
  [
    [3, 33],
    [16, 26.5],
    [29, 33],
  ],
];
const frontPaths = [
  [
    [3, 9],
    [16, 15.5],
    [29, 9],
  ],
  [
    [16, 15.5],
    [16, 39.5],
  ],
  [
    [3, 33],
    [16, 39.5],
    [29, 33],
  ],
];
const vertices = [...backPaths, ...frontPaths].flat();
const outlineBounds = {
  left: Math.min(...vertices.map(([x]) => x)) - lineWidth / 2,
  right: Math.max(...vertices.map(([x]) => x)) + lineWidth / 2,
  top: Math.min(...vertices.map(([, y]) => y)) - lineWidth / 2,
  bottom: Math.max(...vertices.map(([, y]) => y)) + lineWidth / 2,
};

export function drawTileSelector(
  context,
  point,
  { front, elapsed, animate = true },
) {
  const blend = animate
    ? (1 - Math.cos((elapsed / pulseDuration) * Math.PI * 2)) / 2
    : 1;
  const color = baseColor.map((channel) =>
    Math.round(channel + (255 - channel) * blend),
  );
  context.save();
  context.translate(point.x, point.y);
  context.strokeStyle = `rgb(${color.join(', ')})`;
  context.lineWidth = lineWidth;
  context.lineJoin = 'round';
  context.lineCap = 'round';
  context.beginPath();
  for (const path of front ? frontPaths : backPaths) {
    context.moveTo(...path[0]);
    for (const vertex of path.slice(1)) {
      context.lineTo(...vertex);
    }
  }

  context.stroke();
  context.restore();
}

export function getTileSelectorBounds(point) {
  return {
    left: point.x + outlineBounds.left,
    right: point.x + outlineBounds.right,
    top: point.y + outlineBounds.top,
    bottom: point.y + outlineBounds.bottom,
  };
}
