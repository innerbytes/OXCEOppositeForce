export const GameData = {
  create(z) {
    return z.object({
      id: z.string().nullable(),
      name: z.string(),
      status: z.enum(['ready', 'configuration-error', 'unsupported']),
      message: z.string(),
      folder: z.string().optional(),
      path: z.string().optional(),
    });
  },
};
