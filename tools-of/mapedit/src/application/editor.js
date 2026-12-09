import { createMapModel, getTileParts } from '../domain/map.js';

/** Repository convention: listFragments() and loadFragment(id) return promises of plain data. */
export function createEditor(repository) {
  return {
    listFragments: () => repository.listFragments(),
    async loadFragment(id) {
      const decoded = await repository.loadFragment(id);
      const map = createMapModel(decoded);

      return {
        map,
        assets: {
          terrainSets: decoded.terrainSets.map((set) => ({
            name: set.name,
            sprites: set.sprites,
          })),
          palette: decoded.palette,
        },
      };
    },
    selectTile(map, coordinates) {
      if (
        !map ||
        !coordinates ||
        !getTileParts(map, coordinates.x, coordinates.y, coordinates.z)
      ) {
        return null;
      }

      return { ...coordinates };
    },
    /** Resolves a valid fragment node to ground-based tile coordinates. */
    selectNode(map, id) {
      const node = map?.nodes?.find(
        (candidate) => candidate.id === id && candidate.valid,
      );
      if (!node || !getTileParts(map, node.x, node.y, node.z)) {
        return null;
      }

      return { x: node.x, y: node.y, z: node.z };
    },
  };
}
