import { Id } from './Id.js';
import { FragmentStatus } from './FragmentStatus.js';
import { FragmentDimensions } from './FragmentDimensions.js';

export const FragmentData = {
  create(z) {
    return z.object({
      id: Id.create(z),
      name: z.string(),
      group: z.string(),
      category: z.string(),
      terrains: z.array(z.string()),
      status: FragmentStatus.create(z),
      message: z.string(),
      dimensions: FragmentDimensions.create(z).optional(),
    });
  },
};
