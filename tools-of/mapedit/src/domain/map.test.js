import { describe, expect, it } from 'vitest';
import { createMapModel, getTileParts } from './map.js';
import { createDecodedFixture } from '../../tests/fixtures/ufo.js';

describe('Map domain', () => {
  it('Map_ReservedRecordsAndSetBoundary_ResolvesCorrectTerrain', () => {
    // Arrange
    const decoded = createDecodedFixture();
    // Act
    const map = createMapModel(decoded);
    const tile = getTileParts(map, 1, 0, 0);
    // Assert
    expect(map.parts).toHaveLength(4);
    expect(tile[0]).toMatchObject({ setIndex: 1, yOffset: 4 });
    expect(tile.slice(1)).toEqual([null, null, null]);
    expect(getTileParts(map, 0, 0, 1)[3]).toMatchObject({ setIndex: 1 });
  });

  it('Map_OutOfBoundsCoordinates_ReturnsNoTile', () => {
    // Arrange
    const map = createMapModel(createDecodedFixture());
    // Act
    const tiles = [
      [-1, 0, 0],
      [2, 0, 0],
      [0, 1, 0],
      [0, 0, 2],
      [0.5, 0, 0],
    ].map((position) => getTileParts(map, ...position));
    // Assert
    expect(tiles).toEqual(Array(5).fill(null));
  });

  it('Map_InvalidTerrainReference_RejectsInsteadOfGuessing', () => {
    // Arrange
    const decoded = createDecodedFixture();
    decoded.map.tiles[0] = 99;
    // Act
    const load = () => createMapModel(decoded);
    // Assert
    expect(load).toThrow(/Terrain reference 99/);
  });

  it('Map_InvalidAnimationReference_RejectsFragment', () => {
    // Arrange
    const decoded = createDecodedFixture();
    decoded.terrainSets[1].records[0].frames = Array(8).fill(99);
    // Act
    const load = () => createMapModel(decoded);
    // Assert
    expect(load).toThrow(/animation frame/);
  });
});
