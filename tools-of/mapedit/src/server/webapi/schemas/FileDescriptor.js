export const FileDescriptor = {
  create(z) {
    return z.object({ filename: z.string() });
  },
};
