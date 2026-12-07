import { expect, it } from 'vitest';
import { z } from 'zod';
import { FragmentStatus } from './FragmentStatus.js';

it.each(['available', 'uncatalogued', 'missing-assets', 'malformed-map'])(
  'FragmentStatus_KnownAvailability_%s_AcceptsValue',
  (status) => {
    // Arrange
    const schema = FragmentStatus.create(z);
    // Act
    const result = schema.parse(status);
    // Assert
    expect(result).toBe(status);
  },
);

it.each(['ready', 'missing', '', null])(
  'FragmentStatus_UnknownAvailability_%s_RejectsValue',
  (status) => {
    // Arrange
    const schema = FragmentStatus.create(z);
    // Act
    const result = schema.safeParse(status);
    // Assert
    expect(result.success).toBe(false);
  },
);
