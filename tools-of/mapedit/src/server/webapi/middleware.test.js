import { afterEach, expect, it, vi } from 'vitest';
import createHttpError from 'http-errors';
import { InputValidationError } from 'express-zod-api';
import { z } from 'zod';
import { handleApiError } from './middleware.js';
import { Id } from './schemas/Id.js';

afterEach(() => vi.restoreAllMocks());

it('ApiError_HeadersAlreadySent_DelegatesWithoutWritingResponse', () => {
  // Arrange
  const error = new Error('Stream interrupted.');
  const next = vi.fn();
  const response = { headersSent: true, status: vi.fn(), json: vi.fn() };
  // Act
  handleApiError(error, {}, response, next);
  // Assert
  expect(next).toHaveBeenCalledExactlyOnceWith(error);
  expect(response.status).not.toHaveBeenCalled();
  expect(response.json).not.toHaveBeenCalled();
});

it('ApiError_UnexpectedFailure_LogsAndHidesInternalDetails', () => {
  // Arrange
  const error = new Error('Sensitive filesystem details.');
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const response = {
    status: vi.fn().mockReturnThis(),
    type: vi.fn().mockReturnThis(),
    json: vi.fn(),
  };
  // Act
  handleApiError(error, {}, response, vi.fn());
  // Assert
  expect(log).toHaveBeenCalledExactlyOnceWith(error);
  expect(response.status).toHaveBeenCalledExactlyOnceWith(500);
  expect(response.json).toHaveBeenCalledExactlyOnceWith({
    error: {
      code: 'REQUEST_FAILED',
      message: 'Unable to process the request. Check the server output.',
    },
  });
});

it.each([
  'FRAGMENT_NOT_FOUND',
  'FRAGMENT_UNAVAILABLE',
  'ASSET_FORBIDDEN',
  'INSTALLATION_UNAVAILABLE',
])(
  'ApiError_RawBusinessFailure_%s_DoesNotInferHttpStatusOrExposeDetails',
  (code) => {
    // Arrange
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const error = Object.assign(new Error('Internal service failure.'), {
      code,
    });
    const response = createResponse();
    // Act
    handleApiError(error, {}, response, vi.fn());
    // Assert
    expect(response.status).toHaveBeenCalledExactlyOnceWith(500);
    expect(response.json).toHaveBeenCalledExactlyOnceWith({
      error: {
        code: 'REQUEST_FAILED',
        message: 'Unable to process the request. Check the server output.',
      },
    });
  },
);

it.each([
  [404, 'RESOURCE_MISSING'],
  [503, 'SERVICE_BUSY'],
])(
  'ApiError_ExplicitHttpFailure_%s_FormatsPublicMetadataWithoutKnowingItsCode',
  (status, code) => {
    // Arrange
    const error = createHttpError(status, 'Public endpoint message.', {
      code,
      expose: true,
    });
    const response = createResponse();
    // Act
    handleApiError(error, {}, response, vi.fn());
    // Assert
    expect(response.status).toHaveBeenCalledExactlyOnceWith(status);
    expect(response.json).toHaveBeenCalledExactlyOnceWith({
      error: { code, message: 'Public endpoint message.' },
    });
  },
);

it('ApiError_SchemaFailure_UsesEndpointSuppliedCodeWithoutFeatureLookup', () => {
  // Arrange
  const parsed = Id.create(z, 'INVALID_RESOURCE_ID').safeParse('bad/id');
  const error = new InputValidationError(parsed.error);
  const response = createResponse();
  // Act
  handleApiError(error, {}, response, vi.fn());
  // Assert
  expect(response.status).toHaveBeenCalledExactlyOnceWith(400);
  expect(response.json).toHaveBeenCalledExactlyOnceWith({
    error: {
      code: 'INVALID_RESOURCE_ID',
      message:
        'Cannot find a resource with the given ID (INVALID_RESOURCE_ID).',
    },
  });
});

it('ApiError_SchemaFailureWithoutMetadata_ReturnsGenericBadRequest', () => {
  // Arrange
  const parsed = z.object({ name: z.string() }).safeParse({});
  const error = new InputValidationError(parsed.error);
  const response = createResponse();
  // Act
  handleApiError(error, {}, response, vi.fn());
  // Assert
  expect(response.status).toHaveBeenCalledExactlyOnceWith(400);
  expect(response.json).toHaveBeenCalledExactlyOnceWith({
    error: { code: 'INVALID_INPUT', message: 'Invalid request input.' },
  });
});

function createResponse() {
  return {
    status: vi.fn().mockReturnThis(),
    type: vi.fn().mockReturnThis(),
    json: vi.fn(),
  };
}
