import { EndpointsFactory, ResultHandler, ez } from 'express-zod-api';
import { z } from 'zod';
import createHttpError from 'http-errors';
import { ApiError } from './schemas/ApiError.js';

const errorSchema = ApiError.create(z);

export const jsonResultHandler = new ResultHandler({
  positive: (output) => ({ schema: output, mimeType: 'application/json' }),
  negative: errorSchema,
  handler: async ({ error, output, response }) => {
    if (error) {
      return response.locals.forwardApiError(error);
    }

    response.json(output);
  },
});

export const jsonEndpointsFactory = new EndpointsFactory(jsonResultHandler);

export const arrayEndpointsFactory = new EndpointsFactory(
  new ResultHandler({
    positive: (output) => ({
      schema: output.shape.items,
      mimeType: 'application/json',
    }),
    negative: errorSchema,
    handler: async ({ error, output, response }) => {
      if (error) {
        return response.locals.forwardApiError(error);
      }

      response.json(output.items);
    },
  }),
);

export const fileEndpointsFactory = new EndpointsFactory(
  new ResultHandler({
    positive: { schema: ez.buffer(), mimeType: 'application/octet-stream' },
    negative: errorSchema,
    handler: async ({ error, output, response }) => {
      if (error) {
        return response.locals.forwardApiError(error);
      }

      try {
        response.type('application/octet-stream');
        response.set('Cache-Control', 'private, max-age=0, must-revalidate');
        response.sendFile(output.filename, (error) => {
          if (error) {
            forwardFileError(error, response);
          }
        });
      } catch (error) {
        forwardFileError(error, response);
      }
    },
  }),
);

function forwardFileError(error, response) {
  if (response.headersSent) {
    return response.locals.forwardApiError(error);
  }

  const status = error.code === 'ENOENT' ? 404 : error.status || 500;
  response.locals.forwardApiError(
    createHttpError(status, error.message, {
      code: 'REQUEST_FAILED',
      cause: error,
    }),
  );
}
