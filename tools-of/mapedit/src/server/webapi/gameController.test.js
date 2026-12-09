import { afterEach, expect, it, vi } from 'vitest';
import gameController from './gameController.js';
import * as gameDataService from '../application/gameDataService.js';
import { startController } from '../../../tests/fixtures/server.js';

const cleanups = [];
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) {
    await cleanup();
  }

  vi.restoreAllMocks();
});

it('GameController_GetRoot_DelegatesAndReturnsServiceData', async () => {
  // Arrange
  const data = {
    id: 'ufo',
    name: 'UFO: Enemy Unknown',
    status: 'ready',
    message: 'Original UFO game data',
    folder: 'UFO',
    path: '/games/UFO',
  };
  const service = { getGame: vi.fn().mockResolvedValue(data) };
  mockService(service);
  const url = await startController('/game', gameController, (cleanup) =>
    cleanups.push(cleanup),
  );
  // Act
  const response = await fetch(url);
  // Assert
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual(data);
  expect(service.getGame).toHaveBeenCalledExactlyOnceWith();
});

it.each(['configuration-error', 'unsupported'])(
  'GameController_Installation_%s_PreservesNullableIdentityAndOptionalFolder',
  async (status) => {
    // Arrange
    const data = {
      id: null,
      name: 'No installation',
      status,
      message: 'Not ready.',
    };
    mockService({ getGame: () => data });
    const url = await startController('/game', gameController, (cleanup) =>
      cleanups.push(cleanup),
    );
    // Act
    const response = await fetch(`${url}?id=ignored`);
    // Assert
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(data);
  },
);

it.each([
  ['getGame', '', { id: 'ufo', status: 'invalid' }],
  ['listFragments', '/catalog', { game: 'ufo', fragments: [{ id: 'UFO1A' }] }],
  ['getFragment', '/fragments/UFO1A', { filename: '/private/internal-file' }],
])(
  'GameController_InvalidOutput_%s_ReturnsSanitizedServerError',
  async (method, endpoint, data) => {
    // Arrange
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockService({ [method]: () => data });
    const url = await startController('/game', gameController, (cleanup) =>
      cleanups.push(cleanup),
    );
    // Act
    const response = await fetch(`${url}${endpoint}`);
    // Assert
    expect(response.status).toBe(500);
    expect(response.headers.get('Content-Type')).toContain('application/json');
    expect(await response.json()).toEqual({
      error: {
        code: 'REQUEST_FAILED',
        message: 'Unable to process the request. Check the server output.',
      },
    });
    expect(log).toHaveBeenCalledOnce();
  },
);

it.each([
  ['getGame', ''],
  ['listFragments', '/catalog'],
  ['getFragment', '/fragments/UFO1A'],
])(
  'GameController_UnexpectedFailure_%s_WrapsAndLogsCauseWithoutExposingDetails',
  async (method, endpoint) => {
    // Arrange
    const error = Object.assign(new Error('Sensitive service details.'), {
      code: 'PRIVATE_FAILURE',
    });
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockService({ [method]: vi.fn().mockRejectedValue(error) });
    const url = await startController('/game', gameController, (cleanup) =>
      cleanups.push(cleanup),
    );
    // Act
    const response = await fetch(`${url}${endpoint}`);
    // Assert
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      error: {
        code: 'REQUEST_FAILED',
        message: 'Unable to process the request. Check the server output.',
      },
    });
    expect(log).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ cause: error }),
    );
  },
);

it('GameController_RejectedService_PropagatesErrorToMiddleware', async () => {
  // Arrange
  const service = {
    getGame: async () => {
      throw Object.assign(new Error('Unavailable installation.'), {
        code: 'INSTALLATION_UNAVAILABLE',
      });
    },
  };
  mockService(service);
  const url = await startController('/game', gameController, (cleanup) =>
    cleanups.push(cleanup),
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
  const data = [
    {
      id: 'UFO1A',
      name: 'UFO1A',
      group: 'Ships',
      category: 'UFO',
      terrains: ['UFO1'],
      status: 'available',
      message: '',
      dimensions: { width: 10, height: 10, levels: 3 },
    },
    {
      id: 'MAP3',
      name: 'MAP3',
      group: 'Other files',
      category: 'Uncatalogued',
      terrains: [],
      status: 'malformed-map',
      message: 'The MAP header or file length is invalid.',
    },
  ];
  const service = { listFragments: vi.fn().mockResolvedValue(data) };
  mockService(service);
  const url = await startController('/game', gameController, (cleanup) =>
    cleanups.push(cleanup),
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
  mockService(service);
  const url = await startController('/game', gameController, (cleanup) =>
    cleanups.push(cleanup),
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
  const manifest = {
    id: 'UFO_110',
    name: 'UFO_110',
    map: 'map_asset',
    routes: 'routes_asset',
    palette: 'palette_asset',
    terrainSets: [
      {
        name: 'BLANKS',
        mcd: 'blanks_mcd',
        pck: 'blanks_pck',
        tab: 'blanks_tab',
      },
      { name: 'UFO1', mcd: 'ufo_mcd', pck: 'ufo_pck', tab: 'ufo_tab' },
    ],
  };
  const service = { getFragment: vi.fn().mockResolvedValue(manifest) };
  mockService(service);
  const url = await startController('/game', gameController, (cleanup) =>
    cleanups.push(cleanup),
  );
  // Act
  const response = await fetch(
    `${url}/fragments/UFO_110?id=ufo1a&extra=ignored`,
  );
  // Assert
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual(manifest);
  expect(service.getFragment).toHaveBeenCalledExactlyOnceWith('UFO_110');
});

it.each(['UFO.1', 'UFO%20A', 'UFO%2FA'])(
  'GameController_Fragment_InvalidId_%s_RejectsBeforeCallingService',
  async (id) => {
    // Arrange
    const service = { getFragment: vi.fn() };
    mockService(service);
    const url = await startController('/game', gameController, (cleanup) =>
      cleanups.push(cleanup),
    );
    // Act
    const response = await fetch(`${url}/fragments/${id}`);
    // Assert
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: {
        code: 'INVALID_FRAGMENT_ID',
        message:
          'Cannot find a resource with the given ID (INVALID_FRAGMENT_ID).',
      },
    });
    expect(service.getFragment).not.toHaveBeenCalled();
  },
);

it.each(['ufo1a', 'UFO-1'])(
  'GameController_Fragment_UnknownUrlSafeId_%s_PreservesCaseAndReturnsNotFound',
  async (id) => {
    // Arrange
    const service = {
      getFragment: vi.fn().mockRejectedValue(
        Object.assign(new Error('Unknown fragment.'), {
          code: 'FRAGMENT_NOT_FOUND',
        }),
      ),
    };
    mockService(service);
    const url = await startController('/game', gameController, (cleanup) =>
      cleanups.push(cleanup),
    );
    // Act
    const response = await fetch(`${url}/fragments/${id}`);
    // Assert
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      error: { code: 'FRAGMENT_NOT_FOUND', message: 'Unknown fragment.' },
    });
    expect(service.getFragment).toHaveBeenCalledExactlyOnceWith(id);
  },
);

it('GameController_EmptyCatalog_ReturnsAnArrayWithoutWrappers', async () => {
  // Arrange
  mockService({ listFragments: () => [] });
  const url = await startController('/game', gameController, (cleanup) =>
    cleanups.push(cleanup),
  );
  // Act
  const response = await fetch(`${url}/catalog`);
  // Assert
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual([]);
});

it('GameController_Fragment_UnavailableInstallation_MapsServiceFailureToHttp', async () => {
  // Arrange
  mockService({
    getFragment: () => {
      throw Object.assign(new Error('Installation unavailable.'), {
        code: 'INSTALLATION_UNAVAILABLE',
      });
    },
  });
  const url = await startController('/game', gameController, (cleanup) =>
    cleanups.push(cleanup),
  );
  // Act
  const response = await fetch(`${url}/fragments/UFO1A`);
  // Assert
  expect(response.status).toBe(503);
  expect(await response.json()).toEqual({
    error: {
      code: 'INSTALLATION_UNAVAILABLE',
      message: 'Installation unavailable.',
    },
  });
});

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
    mockService(service);
    const url = await startController('/game', gameController, (cleanup) =>
      cleanups.push(cleanup),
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

function mockService(stubs) {
  for (const [method, implementation] of Object.entries(stubs)) {
    vi.spyOn(gameDataService, method).mockImplementation(implementation);
  }
}
