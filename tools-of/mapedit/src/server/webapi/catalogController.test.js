import { afterEach, expect, it, vi } from 'vitest';
import { createCatalogController } from './catalogController.js';
import { startController } from '../../../tests/fixtures/server.js';

const cleanups = [];
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
});

it('CatalogController_GetRoot_DelegatesAndReturnsServiceData', async () => {
  // Arrange
  const data = { game: 'ufo', fragments: [{ id: 'UFO1A' }] };
  const service = { listFragments: vi.fn().mockResolvedValue(data) };
  const url = await startController(
    '/catalog',
    createCatalogController(service),
    (cleanup) => cleanups.push(cleanup),
  );
  // Act
  const response = await fetch(url);
  // Assert
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual(data);
  expect(service.listFragments).toHaveBeenCalledExactlyOnceWith();
});

it('CatalogController_RejectedService_PropagatesErrorToMiddleware', async () => {
  // Arrange
  const service = {
    listFragments: async () => {
      throw Object.assign(new Error('Unavailable installation.'), {
        code: 'INSTALLATION_UNAVAILABLE',
      });
    },
  };
  const url = await startController(
    '/catalog',
    createCatalogController(service),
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
