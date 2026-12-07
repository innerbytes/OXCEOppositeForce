import { afterEach, expect, it, vi } from 'vitest';
import { createFragmentsController } from './fragmentsController.js';
import { startController } from '../../../tests/fixtures/server.js';

const cleanups = [];
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
});

it('FragmentsController_ValidId_PassesIdAndReturnsManifest', async () => {
  // Arrange
  const manifest = { id: 'UFO_110', terrainSets: [{ name: 'BLANKS' }] };
  const service = { getFragment: vi.fn().mockResolvedValue(manifest) };
  const url = await startController(
    '/fragments',
    createFragmentsController(service),
    (cleanup) => cleanups.push(cleanup),
  );
  // Act
  const response = await fetch(`${url}/UFO_110`);
  // Assert
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual(manifest);
  expect(service.getFragment).toHaveBeenCalledExactlyOnceWith('UFO_110');
});

it.each(['ufo1a', 'UFO-1', 'UFO%20A', 'UFO%2FA'])(
  'FragmentsController_InvalidId_%s_RejectsBeforeCallingService',
  async (id) => {
    // Arrange
    const service = { getFragment: vi.fn() };
    const url = await startController(
      '/fragments',
      createFragmentsController(service),
      (cleanup) => cleanups.push(cleanup),
    );
    // Act
    const response = await fetch(`${url}/${id}`);
    // Assert
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: { code: 'INVALID_FRAGMENT_ID', message: 'Invalid fragment ID.' },
    });
    expect(service.getFragment).not.toHaveBeenCalled();
  },
);

it.each([
  ['uncatalogued', 409],
  ['missing-assets', 422],
  ['malformed-map', 422],
])(
  'FragmentsController_Unavailable_%s_MapsBusinessReasonToStatus',
  async (fragmentStatus, status) => {
    // Arrange
    const service = {
      getFragment: async () => {
        throw Object.assign(new Error('No preview.'), {
          code: 'FRAGMENT_UNAVAILABLE',
          fragmentStatus,
        });
      },
    };
    const url = await startController(
      '/fragments',
      createFragmentsController(service),
      (cleanup) => cleanups.push(cleanup),
    );
    // Act
    const response = await fetch(`${url}/UFO1A`);
    // Assert
    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({
      error: { code: 'FRAGMENT_UNAVAILABLE', message: 'No preview.' },
    });
  },
);
