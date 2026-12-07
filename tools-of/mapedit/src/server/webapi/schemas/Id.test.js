import { expect, it } from 'vitest';
import { z } from 'zod';
import { Id } from './Id.js';

it.each(['UFO1A', 'ufo1a', 'UFO-1', 'aZ09_-', 'TUFQUy9VRk8xQS5NQVA'])(
  'Id_UrlSafeValue_%s_PreservesValueAndCase',
  (value) => {
    // Arrange
    const schema = Id.create(z);
    // Act
    const result = schema.parse(value);
    // Assert
    expect(result).toBe(value);
  },
);

it.each([
  '',
  'with space',
  'path/file',
  'asset.bin',
  'a=b',
  'é',
  42,
  null,
  undefined,
])('Id_InvalidValue_%s_RejectsWithoutCoercion', (value) => {
  // Arrange
  const schema = Id.create(z);
  // Act
  const result = schema.safeParse(value);
  // Assert
  expect(result.success).toBe(false);
});

it.each([
  [
    undefined,
    'INVALID_ID',
    'Cannot find a resource with the given ID (INVALID_ID).',
  ],
  [
    'INVALID_ASSET_ID',
    'INVALID_ASSET_ID',
    'Cannot find a resource with the given ID (INVALID_ASSET_ID).',
  ],
  [
    'INVALID_FRAGMENT_ID',
    'INVALID_FRAGMENT_ID',
    'Cannot find a resource with the given ID (INVALID_FRAGMENT_ID).',
  ],
  [
    'INVALID_RESOURCE_ID',
    'INVALID_RESOURCE_ID',
    'Cannot find a resource with the given ID (INVALID_RESOURCE_ID).',
  ],
])('Id_ErrorCode_%s_GeneratesMessageAndMetadata', (argument, code, message) => {
  // Arrange
  const schema = Id.create(z, argument);
  // Act
  const result = schema.safeParse('bad/id');
  // Assert
  expect(result.error.issues).toContainEqual(
    expect.objectContaining({
      message,
      params: { code },
    }),
  );
});
