import { expect, it } from 'vitest';
import { pickTile, projectTile } from './projection.js';

it('Projection_ElevatedTileWithPanAndZoom_PicksOriginalCoordinates', () => {
  // Arrange
  const map = { width: 20, height: 10 };
  const camera = { x: 123, y: -44, zoom: 3 };
  const point = projectTile(7, 3, 2);
  // Act
  const selection = pickTile(
    camera.x + (point.x + 16) * camera.zoom,
    camera.y + (point.y + 32) * camera.zoom,
    camera,
    2,
    map,
  );
  const outside = pickTile(-10000, 0, camera, 2, map);
  // Assert
  expect(point).toEqual({ x: 64, y: 32 });
  expect(selection).toEqual({ x: 7, y: 3, z: 2 });
  expect(outside).toBeNull();
});

it('Projection_OxceTileAxes_UsesRightDownXLeftDownYAndGroundBasedZ', () => {
  // Arrange
  const origin = [0, 0, 0];
  // Act
  const points = [origin, [1, 0, 0], [0, 1, 0], [0, 0, 1]].map((position) =>
    projectTile(...position),
  );
  // Assert
  expect(points).toEqual([
    { x: 0, y: 0 },
    { x: 16, y: 8 },
    { x: -16, y: 8 },
    { x: 0, y: -24 },
  ]);
});
