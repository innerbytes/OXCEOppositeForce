import { afterEach, expect, it, vi } from 'vitest';
import { createGameController } from './gameController.js';
import { startController } from '../../../tests/fixtures/server.js';

const cleanups = [];
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) {
    await cleanup();
  }
});

it('GameController_GetRoot_DelegatesAndReturnsServiceData', async () => {
  // Arrange
  const data = { id: 'ufo', status: 'ready' };
  const service = { getGame: vi.fn().mockResolvedValue(data) };
  const url = await startController(
    '/game',
    createGameController(service),
    (cleanup) => cleanups.push(cleanup),
  );
  // Act
  const response = await fetch(url);
  // Assert
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual(data);
  expect(service.getGame).toHaveBeenCalledExactlyOnceWith();
});

it('GameController_RejectedService_PropagatesErrorToMiddleware', async () => {
  // Arrange
  const service = {
    getGame: async () => {
      throw Object.assign(new Error('Unavailable installation.'), {
        code: 'INSTALLATION_UNAVAILABLE',
      });
    },
  };
  const url = await startController(
    '/game',
    createGameController(service),
    (cleanup) => cleanups.push(cleanup),
  );
  // Act
  const response = await fetch(url);
  // Assert
  expect(response.status).toBe(503);
  expect(await response.json()).toEqual({
    error: {
      code: 'INSTALLATION_UNAVAILABLE',
      message: 'Unavailable installation.',
    },
  });
});

it('GameController_GetCatalog_DelegatesAndReturnsServiceData', async () => {
  // Arrange
  const data = { game: 'ufo', fragments: [{ id: 'UFO1A' }] };
  const service = { listFragments: vi.fn().mockResolvedValue(data) };
  const url = await startController(
    '/game',
    createGameController(service),
    (cleanup) => cleanups.push(cleanup),
  );
  // Act
  const response = await fetch(`${url}/catalog`);
  // Assert
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual(data);
  expect(service.listFragments).toHaveBeenCalledExactlyOnceWith();
});

it('GameController_RejectedCatalogService_PropagatesErrorToMiddleware', async () => {
  // Arrange
  const service = {
    listFragments: async () => {
      throw Object.assign(new Error('Unavailable installation.'), {
        code: 'INSTALLATION_UNAVAILABLE',
      });
    },
  };
  const url = await startController(
    '/game',
    createGameController(service),
    (cleanup) => cleanups.push(cleanup),
  );
  // Act
  const response = await fetch(`${url}/catalog`);
  // Assert
  expect(response.status).toBe(503);
  expect(await response.json()).toEqual({
    error: {
      code: 'INSTALLATION_UNAVAILABLE',
      message: 'Unavailable installation.',
    },
  });
});

it('GameController_Fragment_ValidId_PassesIdAndReturnsManifest', async () => {
  // Arrange
  const manifest = { id: 'UFO_110', terrainSets: [{ name: 'BLANKS' }] };
  const service = { getFragment: vi.fn().mockResolvedValue(manifest) };
  const url = await startController(
    '/game',
    createGameController(service),
    (cleanup) => cleanups.push(cleanup),
  );
  // Act
  const response = await fetch(`${url}/fragments/UFO_110`);
  // Assert
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual(manifest);
  expect(service.getFragment).toHaveBeenCalledExactlyOnceWith('UFO_110');
});

it.each(['ufo1a', 'UFO-1', 'UFO%20A', 'UFO%2FA'])(
  'GameController_Fragment_InvalidId_%s_RejectsBeforeCallingService',
  async (id) => {
    // Arrange
    const service = { getFragment: vi.fn() };
    const url = await startController(
      '/game',
      createGameController(service),
      (cleanup) => cleanups.push(cleanup),
    );
    // Act
    const response = await fetch(`${url}/fragments/${id}`);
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
  'GameController_Fragment_Unavailable_%s_MapsBusinessReasonToStatus',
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
      '/game',
      createGameController(service),
      (cleanup) => cleanups.push(cleanup),
    );
    // Act
    const response = await fetch(`${url}/fragments/UFO1A`);
    // Assert
    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({
      error: { code: 'FRAGMENT_UNAVAILABLE', message: 'No preview.' },
    });
  },
);
