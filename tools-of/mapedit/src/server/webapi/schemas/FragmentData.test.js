import { expect, it } from 'vitest';
import { z } from 'zod';
import { FragmentData } from './FragmentData.js';

const fragment = {
  id: 'UFO_110',
  name: 'UFO_110',
  group: 'Ships',
  category: 'UFO',
  terrains: ['U_EXT02', 'U_WALL02', 'U_BITS'],
  status: 'available',
  message: '',
  dimensions: { width: 20, height: 10, levels: 3 },
};

it('FragmentData_AvailableFragment_PreservesCatalogFieldsAndTerrainOrder', () => {
  // Arrange
  const schema = FragmentData.create(z);
  // Act
  const result = schema.parse(fragment);
  // Assert
  expect(result).toEqual(fragment);
});

it('FragmentData_UnavailableFragment_AllowsMissingDimensions', () => {
  // Arrange
  const data = {
    ...fragment,
    status: 'malformed-map',
    message: 'Invalid MAP.',
    dimensions: undefined,
  };
  // Act
  const result = FragmentData.create(z).parse(data);
  // Assert
  expect(result).toEqual(data);
});

it.each([
  { id: 'bad/id' },
  { status: 'ready' },
  { dimensions: { width: 10, height: 10, levels: 0 } },
])('FragmentData_InvalidComposedField_%j_RejectsValue', (change) => {
  // Arrange
  const data = { ...fragment, ...change };
  // Act
  const result = FragmentData.create(z).safeParse(data);
  // Assert
  expect(result.success).toBe(false);
});
