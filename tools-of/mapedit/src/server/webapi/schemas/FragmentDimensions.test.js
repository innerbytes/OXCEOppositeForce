import { expect, it } from 'vitest';
import { z } from 'zod';
import { FragmentDimensions } from './FragmentDimensions.js';

it('FragmentDimensions_RectangularMultilevelMap_PreservesDimensions', () => {
  // Arrange
  const dimensions = { width: 20, height: 10, levels: 3 };
  // Act
  const result = FragmentDimensions.create(z).parse(dimensions);
  // Assert
  expect(result).toEqual(dimensions);
});

it.each([
  { width: 0, height: 10, levels: 1 },
  { width: 10, height: -1, levels: 1 },
  { width: 10, height: 10, levels: 1.5 },
  { width: '10', height: 10, levels: 1 },
  { width: 10, height: 10 },
])('FragmentDimensions_InvalidDimensions_%j_RejectsValue', (dimensions) => {
  // Arrange
  const schema = FragmentDimensions.create(z);
  // Act
  const result = schema.safeParse(dimensions);
  // Assert
  expect(result.success).toBe(false);
});
