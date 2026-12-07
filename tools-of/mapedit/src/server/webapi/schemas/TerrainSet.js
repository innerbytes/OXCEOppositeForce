import { Id } from './Id.js';

export const TerrainSet = {
  create(z) {
    return z.object({
      name: z.string(),
      mcd: Id.create(z),
      pck: Id.create(z),
      tab: Id.create(z),
    });
  },
};
