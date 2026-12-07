import { Router } from 'express';
import { createGameController } from './gameController.js';
import { createCatalogController } from './catalogController.js';
import { createFragmentsController } from './fragmentsController.js';
import { createAssetsController } from './assetsController.js';

export function createApiRouter(service) {
  const router = Router();
  router.use('/game', createGameController(service));
  router.use('/catalog', createCatalogController(service));
  router.use('/fragments', createFragmentsController(service));
  router.use('/assets', createAssetsController(service));
  return router;
}
