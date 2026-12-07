import { afterEach, expect, it, vi } from 'vitest';
import { createGameController } from './gameController.js';
import { startController } from '../../../tests/fixtures/server.js';

const cleanups = [];
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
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
