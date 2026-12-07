const pattern = /^[A-Za-z0-9_-]+$/;

export const Id = {
  create(z, errorCode = 'INVALID_ID') {
    const message = `Cannot find a resource with the given ID (${errorCode}).`;

    return z.string({ error: message }).refine((value) => pattern.test(value), {
      message,
      params: { code: errorCode },
    });
  },
};
