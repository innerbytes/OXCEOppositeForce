import express from 'express';
import path from 'node:path';
import * as gameDataService from './application/gameDataService.js';
import * as assetsService from './application/assetsService.js';
import { discoverInstallation } from './application/installationService.js';
import { buildCatalog } from './application/catalogService.js';
import { createApiRouter } from './webapi/router.js';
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
  app.use('/api/v1', createApiRouter({ gameDataService, assetsService }));
  app.use('/api', handleUnknownApi);
  app.use(express.static(distDirectory, { dotfiles: 'deny' }));
  app.use(handlePageNotFound);
  app.use(handleApiError);

  return app;
}
