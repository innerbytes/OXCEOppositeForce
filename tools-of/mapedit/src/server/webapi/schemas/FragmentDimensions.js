export const FragmentDimensions = {
  create(z) {
    return z.object({
      width: z.number().int().positive(),
      height: z.number().int().positive(),
      levels: z.number().int().positive(),
    });
  },
};
