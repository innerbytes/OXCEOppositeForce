import express from 'express';
import path from 'node:path';
import * as gameDataService from './application/gameDataService.js';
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
  await gameDataService.initialize({ configurationFile });
  const app = express();
  app.disable('x-powered-by');
  app.use('/api/v1', createApiRouter(gameDataService));
  app.use('/api', handleUnknownApi);
  app.use(express.static(distDirectory, { dotfiles: 'deny' }));
  app.use(handlePageNotFound);
  app.use(handleApiError);
  return app;
}
