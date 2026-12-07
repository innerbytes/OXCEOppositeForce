import express from 'express';
import { once } from 'node:events';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { handleApiError } from '../../src/server/webapi/middleware.js';
import { createControllerRouter } from '../../src/server/webapi/controllerRouter.js';
import { createBinaryFixture } from './ufo.js';

export async function startController(prefix, routing, cleanup, onError) {
  const app = express();
  app.use(createControllerRouter(routing));
  app.use(handleApiError);
  if (onError) {
    app.use(onError);
  }

  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  cleanup(() => new Promise((resolve) => server.close(resolve)));

  return `http://127.0.0.1:${server.address().port}${prefix}`;
}

export async function createInstallation(
  cleanup,
  files = createBinaryFixture().files,
) {
  const root = await mkdtemp(path.join(tmpdir(), 'mapedit-service-'));
  cleanup(() => rm(root, { recursive: true, force: true }));
  const gameDirectory = path.join(root, 'game');
  for (const [relative, bytes] of files) {
    const filename = path.join(gameDirectory, relative);
    await mkdir(path.dirname(filename), { recursive: true });
    await writeFile(filename, bytes);
  }

  const configurationFile = path.join(root, 'paths.yml');
  await writeFile(
    configurationFile,
    `XCOM: ${JSON.stringify(gameDirectory)}\n`,
  );

  return { root, gameDirectory, configurationFile };
}
