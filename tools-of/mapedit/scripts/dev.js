import { createServer } from 'node:http';
import { createServer as createViteServer } from 'vite';
import { createServerApp } from '../src/server/app.js';

const server = createServer();
const api = await createServerApp();
const vite = await createViteServer({
  server: { middlewareMode: true, ws: { server } },
});
server.on('request', (request, response) => {
  if (request.url === '/api' || request.url.startsWith('/api/')) {
    api(request, response);
  } else {
    vite.middlewares(request, response);
  }
});

try {
  const requestedPort = Number(
    process.env.MAPEDIT_DEV_PORT ?? vite.config.server.port ?? 5173,
  );
  if (
    !Number.isInteger(requestedPort) ||
    requestedPort < 0 ||
    requestedPort > 65535
  ) {
    throw new Error(
      'MAPEDIT_DEV_PORT must be a port number between 0 and 65535.',
    );
  }

  await listen(requestedPort);
  console.log(
    `Map editor development server\n  Local: http://127.0.0.1:${server.address().port}/`,
  );
} catch (error) {
  await vite.close();
  throw error;
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, async () => {
    await vite.close();
    server.close(() => process.exit(0));
  });
}

function listen(port) {
  return new Promise((resolve, reject) => {
    function onListening() {
      server.off('error', onError);
      resolve();
    }

    function onError(error) {
      server.off('listening', onListening);
      if (error.code === 'EADDRINUSE' && port < 65535) {
        console.log(`Port ${port} is in use, trying ${port + 1}…`);
        listen(port + 1).then(resolve, reject);
      } else {
        reject(error);
      }
    }

    server.once('error', onError);
    server.once('listening', onListening);
    server.listen(port, '127.0.0.1');
  });
}
