export function projectTile(x, y, z) {
  return { x: (x - y) * 16, y: (x + y) * 8 - z * 24 };
}

export function pickTile(screenX, screenY, camera, level, map) {
  const horizontal = ((screenX - camera.x) / camera.zoom - 16) / 16;
  const vertical = ((screenY - camera.y) / camera.zoom - 32 + level * 24) / 8;
  const x = Math.floor((vertical + horizontal) / 2 + 0.5);
  const y = Math.floor((vertical - horizontal) / 2 + 0.5);

  return x >= 0 && y >= 0 && x < map.width && y < map.height
    ? { x, y, z: level }
    : null;
}
