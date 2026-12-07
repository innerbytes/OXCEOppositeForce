import { expect, it } from 'vitest';
import { z } from 'zod';
import { ApiError } from './ApiError.js';

it('ApiError_PublicFailure_PreservesCodeAndMessageWithoutInternalFields', () => {
  // Arrange
  const data = {
    error: {
      code: 'RESOURCE_MISSING',
      message: 'Resource not found.',
      stack: 'private',
    },
  };
  // Act
  const result = ApiError.create(z).parse(data);
  // Assert
  expect(result).toEqual({
    error: { code: 'RESOURCE_MISSING', message: 'Resource not found.' },
  });
});

it.each([
  { error: { message: 'Missing code.' } },
  { message: 'Wrong envelope.' },
])('ApiError_InvalidEnvelope_%j_RejectsValue', (data) => {
  // Arrange
  const schema = ApiError.create(z);
  // Act
  const result = schema.safeParse(data);
  // Assert
  expect(result.success).toBe(false);
});
