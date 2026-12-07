import { Router } from 'express';
import { attachRouting, createConfig } from 'express-zod-api';
import { jsonResultHandler } from './endpointFactories.js';

/** Attaches declarative controllers with shared input and response handling. */
export function createControllerRouter(routing) {
  const router = Router();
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
