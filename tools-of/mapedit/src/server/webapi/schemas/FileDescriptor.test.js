import { expect, it } from 'vitest';
import { z } from 'zod';
import { FileDescriptor } from './FileDescriptor.js';

it('FileDescriptor_ServiceResult_PreservesFilenameWithoutOtherInternalFields', () => {
  // Arrange
  const data = { filename: '/game/MAPS/UFO1A.MAP', private: 'internal' };
  // Act
  const result = FileDescriptor.create(z).parse(data);
  // Assert
  expect(result).toEqual({ filename: '/game/MAPS/UFO1A.MAP' });
});

it.each([{}, { filename: 42 }, null])(
  'FileDescriptor_InvalidFilename_%j_RejectsValue',
  (data) => {
    // Arrange
    const schema = FileDescriptor.create(z);
    // Act
    const result = schema.safeParse(data);
    // Assert
    expect(result.success).toBe(false);
  },
);
