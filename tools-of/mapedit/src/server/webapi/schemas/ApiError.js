export const ApiError = {
  create(z) {
    return z.object({
      error: z.object({ code: z.string(), message: z.string() }),
    });
  },
};
