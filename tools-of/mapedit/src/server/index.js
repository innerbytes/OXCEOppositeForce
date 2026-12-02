import { createServerApp } from './app.js';

const port = Number(process.env.MAPEDIT_PORT || 3001);
const app = await createServerApp();
const server = app.listen(port, '127.0.0.1', () => {
  console.log(`Map editor API: http://127.0.0.1:${port}`);
});

server.on('error', (error) => {
  console.error(error.message);
  process.exitCode = 1;
});
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.close(() => process.exit(0)));
}
