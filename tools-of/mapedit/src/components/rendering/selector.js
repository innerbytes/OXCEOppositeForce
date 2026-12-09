const lineWidth = 2;
const baseColor = [252, 120, 120];
const colors = {
  selection: {
    steady: [255, 255, 255],
    cycle: [baseColor, [255, 255, 255], baseColor],
  },
  spawn: {
    steady: [250, 204, 21],
    cycle: [
      [255, 255, 255],
      [250, 204, 21],
      [239, 68, 68],
      [250, 204, 21],
      [255, 255, 255],
    ],
  },
  patrol: {
    steady: [30, 64, 175],
    cycle: [
      [255, 255, 255],
      [96, 165, 250],
      [30, 64, 175],
      [167, 86, 255],
      [255, 255, 255],
    ],
  },
};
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
  { front, elapsed, animate = true, kind = 'selection', label },
) {
  const color = getColor(colors[kind], elapsed, animate);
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
  if (front && label !== undefined) {
    const text = String(label);
    context.font = 'bold 8px monospace';
    const size = Math.min(
      8,
      (8 * 14) / Math.max(1, context.measureText(text).width),
    );
    context.font = `bold ${size}px monospace`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.lineWidth = 1.4;
    context.strokeStyle = '#10181c';
    context.fillStyle = `rgb(${color.join(', ')})`;
    context.strokeText(text, 16, 9.5);
    context.fillText(text, 16, 9.5);
  }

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

function getColor(palette, elapsed, animate) {
  if (!animate) {
    return palette.steady;
  }

  const phase =
    ((elapsed % pulseDuration) / pulseDuration) * (palette.cycle.length - 1);
  const step = Math.floor(phase);
  const blend = (1 - Math.cos((phase - step) * Math.PI)) / 2;

  return palette.cycle[step].map((channel, index) =>
    Math.round(channel + (palette.cycle[step + 1][index] - channel) * blend),
  );
}
