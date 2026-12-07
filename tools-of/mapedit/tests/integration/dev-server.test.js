import { afterEach, expect, it } from 'vitest';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const cleanups = [];
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) {
    await cleanup();
  }
});

it('DevServer_OccupiedPort_StartsIndependentFrontendAndApiOnNextPort', async () => {
  // Arrange
  const existing = createServer((_request, response) =>
    response.end('existing server'),
  );
  existing.listen(0, '127.0.0.1');
  await once(existing, 'listening');
  cleanups.push(() => new Promise((resolve) => existing.close(resolve)));
  const preferredPort = existing.address().port;
  const root = await mkdtemp(path.join(tmpdir(), 'mapedit-dev-'));
  cleanups.push(() => rm(root, { recursive: true, force: true }));
  await writeFile(
    path.join(root, 'index.html'),
    '<html><body>independent frontend</body></html>',
  );
  const script = fileURLToPath(
    new URL('../../scripts/dev.js', import.meta.url),
  );
  const first = spawn(process.execPath, [script], {
    cwd: root,
    env: { ...process.env, MAPEDIT_DEV_PORT: String(preferredPort) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  cleanups.push(() => stop(first));
  // Act
  const firstUrl = await getLocalUrl(first);
  const second = spawn(process.execPath, [script], {
    cwd: root,
    env: { ...process.env, MAPEDIT_DEV_PORT: String(preferredPort) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  cleanups.push(() => stop(second));
  const secondUrl = await getLocalUrl(second);
  const original = await fetch(`http://127.0.0.1:${preferredPort}`).then(
    (response) => response.text(),
  );
  const firstFrontend = await fetch(firstUrl).then((response) =>
    response.text(),
  );
  const secondFrontend = await fetch(secondUrl).then((response) =>
    response.text(),
  );
  const firstApi = await fetch(`${firstUrl}/api/v1/game`).then((response) =>
    response.json(),
  );
  const secondApi = await fetch(`${secondUrl}/api/v1/game`).then((response) =>
    response.json(),
  );
  // Assert
  expect(original).toBe('existing server');
  expect(Number(new URL(firstUrl).port)).toBeGreaterThan(preferredPort);
  expect(Number(new URL(secondUrl).port)).toBeGreaterThan(preferredPort);
  expect(secondUrl).not.toBe(firstUrl);
  expect(firstFrontend).toContain('independent frontend');
  expect(secondFrontend).toContain('independent frontend');
  expect(firstApi.status).toBe('configuration-error');
  expect(secondApi.status).toBe('configuration-error');
}, 15000);

function getLocalUrl(child) {
  return new Promise((resolve, reject) => {
    let output = '';
    child.stdout.on('data', (data) => {
      output += data.toString();
      const match = output.match(/Local: (http:\/\/127\.0\.0\.1:\d+)/);
      if (match) {
        resolve(match[1]);
      }
    });
    child.stderr.on('data', (data) => {
      output += data.toString();
    });
    child.once('error', reject);
    child.once('exit', (code) =>
      reject(new Error(`Dev server exited (${code}): ${output}`)),
    );
  });
}

async function stop(child) {
  if (child.exitCode !== null || child.signalCode !== null) {
    return;
  }

  const exited = once(child, 'exit');
  const timeout = setTimeout(() => child.kill('SIGKILL'), 3000);
  child.kill('SIGTERM');
  try {
    await exited;
  } finally {
    clearTimeout(timeout);
  }
}
