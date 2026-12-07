import express from 'express';
import { attachRouting, createConfig } from 'express-zod-api';
import path from 'node:path';
import * as gameDataService from './application/gameDataService.js';
import * as assetsService from './application/assetsService.js';
import { discoverInstallation } from './application/installationService.js';
import { buildCatalog } from './application/catalogService.js';
import { createGameController } from './webapi/gameController.js';
import { createAssetsController } from './webapi/assetsController.js';
import { jsonResultHandler } from './webapi/endpointFactories.js';
import {
  handleApiError,
  handleUnknownApi,
  handlePageNotFound,
} from './webapi/middleware.js';

/** Creates the local read-only API. Configuration errors are reported through /game. */
export async function createServerApp({
  configurationFile = path.resolve('paths.yml'),
  distDirectory = path.resolve('dist'),
} = {}) {
  const installation = await discoverInstallation(configurationFile);
  const catalog = await buildCatalog(installation);

  gameDataService.initialize(installation, catalog);
  assetsService.initialize(installation);

  const app = express();
  app.disable('x-powered-by');
  app.use('/api/v1', createControllerRouter());
  app.use('/api', handleUnknownApi);
  app.use(express.static(distDirectory, { dotfiles: 'deny' }));
  app.use(handlePageNotFound);
  app.use(handleApiError);

  return app;
}

function createControllerRouter() {
  const routing = {
    ...createGameController(gameDataService),
    ...createAssetsController(assetsService),
  };
  const router = express.Router();
  router.use((_request, response, next) => {
    response.locals.forwardApiError = next;
    next();
  });
  attachRouting(
    createConfig({
      app: router,
      cors: false,
      inputSources: { get: ['params'] },
      errorHandler: jsonResultHandler,
      hintAllowedMethods: false,
      accessLogger: null,
      startupLogo: false,
      logger: { level: 'warn' },
    }),
    routing,
  );

  return router;
}
