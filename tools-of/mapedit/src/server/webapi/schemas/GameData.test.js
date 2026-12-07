import { expect, it } from 'vitest';
import { z } from 'zod';
import { GameData } from './GameData.js';

it.each([
  { id: 'ufo', name: 'UFO', status: 'ready', message: '', folder: 'UFO' },
  {
    id: null,
    name: 'No installation',
    status: 'configuration-error',
    message: 'Configure paths.',
  },
  {
    id: null,
    name: 'Unsupported installation',
    status: 'unsupported',
    message: 'Unsupported data.',
  },
])(
  'GameData_Installation_$status_PreservesIdentityAndOptionalFolder',
  (data) => {
    // Arrange
    const schema = GameData.create(z);
    // Act
    const result = schema.parse(data);
    // Assert
    expect(result).toEqual(data);
  },
);

it('GameData_UnknownInstallationStatus_RejectsInvalidOutput', () => {
  // Arrange
  const schema = GameData.create(z);
  // Act
  const result = schema.safeParse({
    id: null,
    name: 'UFO',
    status: 'available',
    message: '',
  });
  // Assert
  expect(result.success).toBe(false);
});
