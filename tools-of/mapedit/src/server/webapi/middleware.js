const errorStatuses = {
  INVALID_FRAGMENT_ID: 400,
  INVALID_ASSET_ID: 400,
  INSTALLATION_UNAVAILABLE: 503,
  FRAGMENT_NOT_FOUND: 404,
  ASSET_NOT_FOUND: 404,
  ASSET_FORBIDDEN: 403,
  ENDPOINT_NOT_FOUND: 404,
  ENOENT: 404,
};

export function handleUnknownApi(_request, _response, next) {
  next(
    Object.assign(new Error('Unknown API endpoint.'), {
      code: 'ENDPOINT_NOT_FOUND',
    }),
  );
}

export function handlePageNotFound(_request, response) {
  response.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: 'Page not found. Run pnpm build before pnpm start.',
    },
  });
}

export function handleApiError(error, _request, response, next) {
  if (response.headersSent) {
    return next(error);
  }

  const knownCode = Object.hasOwn(errorStatuses, error.code);
  const status =
    error.code === 'FRAGMENT_UNAVAILABLE'
      ? error.fragmentStatus === 'uncatalogued'
        ? 409
        : 422
      : (knownCode ? errorStatuses[error.code] : error.status) || 500;
  if (status === 500) {
    console.error(error);
  }

  response.status(status).json({
    error: {
      code:
        (knownCode && error.code !== 'ENOENT') ||
        error.code === 'FRAGMENT_UNAVAILABLE'
          ? error.code
          : 'REQUEST_FAILED',
      message:
        status === 500
          ? 'Unable to read game data. Check the server output.'
          : error.message,
    },
  });
}
