export const FragmentStatus = {
  create(z) {
    return z.enum([
      'available',
      'uncatalogued',
      'missing-assets',
      'malformed-map',
    ]);
  },
};
