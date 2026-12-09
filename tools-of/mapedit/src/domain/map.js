import { createRouteModel } from './routes.js';

/** Interprets decoded terrain references as a domain map. Input data is never modified. */
export function createMapModel({
  id,
  name,
  map,
  terrainSets,
  routes = [],
  routeDiagnostics = [],
}) {
  const { width, height, levels, tiles } = map;
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    !Number.isInteger(levels) ||
    width < 1 ||
    height < 1 ||
    levels < 1 ||
    tiles.length !== width * height * levels * 4
  ) {
    throw new Error('Invalid map dimensions or tile count.');
  }

  if (
    terrainSets[0]?.name !== 'BLANKS' ||
    terrainSets[0].records.length !== 2
  ) {
    throw new Error('The map requires the two reserved BLANKS records.');
  }

  const parts = terrainSets.flatMap((set, setIndex) =>
    set.records.map((record) => ({ ...record, setIndex })),
  );
  for (const [setIndex, set] of terrainSets.entries()) {
    for (const record of set.records) {
      if (
        record.frames.length !== 8 ||
        record.frames.some((frame) => !set.sprites[frame])
      ) {
        throw new Error(
          `Invalid animation frame in terrain ${terrainSets[setIndex].name}.`,
        );
      }
    }
  }

  for (const reference of tiles) {
    if (reference !== 0 && !parts[reference]) {
      throw new Error(
        `Terrain reference ${reference} exceeds the map's ordered terrain sets.`,
      );
    }
  }

  return {
    id,
    name,
    width,
    height,
    levels,
    tiles,
    parts,
    ...createRouteModel(routes, map, routeDiagnostics),
  };
}

export function getTileParts(map, x, y, z) {
  if (
    ![x, y, z].every(Number.isInteger) ||
    x < 0 ||
    y < 0 ||
    z < 0 ||
    x >= map.width ||
    y >= map.height ||
    z >= map.levels
  ) {
    return null;
  }

  const offset = ((z * map.height + y) * map.width + x) * 4;

  return Array.from(map.tiles.subarray(offset, offset + 4), (reference) =>
    reference === 0 ? null : map.parts[reference],
  );
}
