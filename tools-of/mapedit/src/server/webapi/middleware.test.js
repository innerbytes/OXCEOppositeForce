import { afterEach, expect, it, vi } from 'vitest';
import { handleApiError } from './middleware.js';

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
  const response = { status: vi.fn().mockReturnThis(), json: vi.fn() };
  // Act
  handleApiError(error, {}, response, vi.fn());
  // Assert
  expect(log).toHaveBeenCalledExactlyOnceWith(error);
  expect(response.status).toHaveBeenCalledExactlyOnceWith(500);
  expect(response.json).toHaveBeenCalledExactlyOnceWith({
    error: {
      code: 'REQUEST_FAILED',
      message: 'Unable to read game data. Check the server output.',
    },
  });
});
