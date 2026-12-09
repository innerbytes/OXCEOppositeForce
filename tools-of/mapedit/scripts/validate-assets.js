import { once } from 'node:events';
import { createServerApp } from '../src/server/app.js';
import { createHttpRepository } from '../src/infrastructure/repository.js';
import { createEditor } from '../src/application/editor.js';

const app = await createServerApp();
const server = app.listen(0, '127.0.0.1');
await once(server, 'listening');
try {
  const editor = createEditor(
    createHttpRepository({
      baseUrl: `http://127.0.0.1:${server.address().port}/api/v1`,
    }),
  );
  const { fragments } = await editor.listFragments();
  const available = fragments.filter(
    (fragment) => fragment.status === 'available',
  );
  const failures = [];
  const routeWarnings = [];
  let tiles = 0;
  let nodes = 0;
  for (const fragment of available) {
    try {
      const { map } = await editor.loadFragment(fragment.id);
      tiles += map.width * map.height * map.levels;
      nodes += map.nodes.length;
      if (map.routeDiagnostics.length) {
        routeWarnings.push({ id: fragment.id, messages: map.routeDiagnostics });
      }
    } catch (error) {
      failures.push({ id: fragment.id, message: error.message });
    }
  }

  console.log(
    JSON.stringify(
      {
        discovered: fragments.length,
        mapped: available.length,
        validated: available.length - failures.length,
        tiles,
        nodes,
        routeWarnings,
        unavailable: fragments
          .filter((fragment) => fragment.status !== 'available')
          .map(({ id, status }) => ({ id, status })),
        failures,
      },
      null,
      2,
    ),
  );
  if (failures.length || !available.length) {
    process.exitCode = 1;
  }
} finally {
  await new Promise((resolve) => server.close(resolve));
}
