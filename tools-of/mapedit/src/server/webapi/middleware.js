import { InputValidationError } from 'express-zod-api';
import createHttpError from 'http-errors';

export function throwHttpError(status, error) {
  throw createHttpError(status, error.message, {
    code: error.code,
    expose: status !== 500,
    cause: error,
  });
}

export function handleUnknownApi(_request, _response, next) {
  next(
    createHttpError(404, 'Unknown API endpoint.', {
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

  if (error instanceof InputValidationError) {
    const issue = error.cause.issues.find((issue) => issue.params?.code);
    error = createHttpError(400, issue?.message || 'Invalid request input.', {
      code: issue?.params?.code || 'INVALID_INPUT',
    });
  }

  const httpError = createHttpError.isHttpError(error);
  const status = httpError ? error.status : 500;
  const exposed = httpError && error.expose;
  if (status >= 500 && !exposed) {
    console.error(error);
  }

  response
    .status(status)
    .type('application/json')
    .json({
      error: {
        code: exposed ? error.code || 'REQUEST_FAILED' : 'REQUEST_FAILED',
        message: exposed
          ? error.message
          : 'Unable to process the request. Check the server output.',
      },
    });
}
