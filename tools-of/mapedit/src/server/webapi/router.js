import { createGameController } from './gameController.js';
import { createAssetsController } from './assetsController.js';
import { createControllerRouter } from './controllerRouter.js';

export function createApiRouter({ gameDataService, assetsService }) {
  return createControllerRouter({
    ...createGameController(gameDataService),
    ...createAssetsController(assetsService),
  });
}
