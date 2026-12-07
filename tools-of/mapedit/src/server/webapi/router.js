import { Router } from 'express';
import { createGameController } from './gameController.js';
import { createAssetsController } from './assetsController.js';

export function createApiRouter({ gameDataService, assetsService }) {
  const router = Router();
  router.use('/game', createGameController(gameDataService));
  router.use('/assets', createAssetsController(assetsService));

  return router;
}
