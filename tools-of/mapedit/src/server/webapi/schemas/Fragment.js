import { Id } from './Id.js';
import { TerrainSet } from './TerrainSet.js';

export const Fragment = {
  create(z) {
    return z.object({
      id: Id.create(z),
      name: z.string(),
      map: Id.create(z),
      routes: Id.create(z).nullable(),
      palette: Id.create(z),
      terrainSets: z.array(TerrainSet.create(z)),
    });
  },
};
