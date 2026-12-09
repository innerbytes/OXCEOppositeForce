import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { mkdtemp, mkdir, writeFile, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { once } from 'node:events';
import { createHttpRepository } from '../../src/infrastructure/repository.js';
import { createEditor } from '../../src/application/editor.js';
import { createBinaryFixture } from '../fixtures/ufo.js';

let createServerApp;
const cleanups = [];
beforeEach(async () => {
  vi.resetModules();
  ({ createServerApp } = await import('../../src/server/app.js'));
});

afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) {
    await cleanup();
  }
});

it('Api_SyntheticInstallation_LoadsDomainThroughRealHttpAndListsUnmappedFiles', async () => {
  // Arrange
  const fixture = createBinaryFixture();
  fixture.files.set('MAPS/MAP3.MAP', fixture.files.get('MAPS/UFO1A.MAP'));
  const { url } = await startFixture(fixture.files);
  const editor = createEditor(
    createHttpRepository({ baseUrl: `${url}/api/v1` }),
  );
  // Act
  const catalog = await editor.listFragments();
  const loaded = await editor.loadFragment('UFO1A');
  const unavailable = await fetch(`${url}/api/v1/game/fragments/MAP3`);
  // Assert
  expect(catalog.fragments).toHaveLength(2);
  expect(catalog.game.path).toBeTruthy();
  expect(path.isAbsolute(catalog.game.path)).toBe(true);
  expect(
    catalog.fragments.find((fragment) => fragment.id === 'MAP3').status,
  ).toBe('uncatalogued');
  expect(loaded.map).toMatchObject({
    id: 'UFO1A',
    width: 2,
    height: 1,
    levels: 2,
  });
  expect(loaded.map.parts).toHaveLength(4);
  expect(loaded.map.nodeTiles['1,0,0'].nodes.map((node) => node.id)).toEqual([
    0, 1, 2,
  ]);
  expect(loaded.map.routeDiagnostics).toEqual([]);
  expect(unavailable.status).toBe(409);
  expect((await unavailable.json()).error.message).toMatch(/mapping/);
});

it('Api_RouteAsset_ReturnsRegisteredBinaryAndProtectsAgainstSymlinkEscape', async () => {
  // Arrange
  const fixture = createBinaryFixture();
  const { url, root } = await startFixture(fixture.files);
  const manifest = await fetch(`${url}/api/v1/game/fragments/UFO1A`).then(
    (response) => response.json(),
  );
  const routeUrl = `${url}/api/v1/assets/${manifest.routes}`;
  // Act
  const response = await fetch(routeUrl);
  const bytes = new Uint8Array(await response.arrayBuffer());
  const secret = path.join(root, 'outside.rmp');
  await writeFile(secret, new Uint8Array(24));
  const resource = path.join(root, 'game/ROUTES/UFO1A.RMP');
  await rm(resource);
  await symlink(secret, resource);
  const escaped = await fetch(routeUrl);
  // Assert
  expect(bytes).toEqual(fixture.files.get('ROUTES/UFO1A.RMP'));
  expect(response.headers.get('Content-Type')).toContain(
    'application/octet-stream',
  );
  expect(escaped.status).toBe(403);
});

it.each(['missing', 'malformed'])(
  'Api_Routes_%s_DoesNotBlockTerrain',
  async (mode) => {
    // Arrange
    const fixture = createBinaryFixture();
    if (mode === 'missing') {
      fixture.files.delete('ROUTES/UFO1A.RMP');
    } else {
      fixture.files.set('ROUTES/UFO1A.RMP', new Uint8Array(25));
    }

    const { url } = await startFixture(fixture.files);
    // Act
    const loaded = await createEditor(
      createHttpRepository({ baseUrl: `${url}/api/v1` }),
    ).loadFragment('UFO1A');
    // Assert
    expect(loaded.map.id).toBe('UFO1A');
    expect(loaded.map.nodes).toEqual([]);
    expect(loaded.map.routeDiagnostics).toHaveLength(1);
  },
);

it('Api_MissingTerrain_ReportsOnlyAffectedFragmentUnavailable', async () => {
  // Arrange
  const fixture = createBinaryFixture();
  fixture.files.delete('TERRAIN/UFO1.PCK');
  const { url } = await startFixture(fixture.files);
  // Act
  const catalog = await fetch(`${url}/api/v1/game/catalog`).then((response) =>
    response.json(),
  );
  const response = await fetch(`${url}/api/v1/game/fragments/UFO1A`);
  // Assert
  expect(Array.isArray(catalog)).toBe(true);
  expect(catalog[0].status).toBe('missing-assets');
  expect(response.status).toBe(422);
  expect((await response.json()).error.message).toContain('UFO1.PCK');
});

it('Api_AssetRegistry_RejectsUnknownResourcesAndSymlinkEscape', async () => {
  // Arrange
  const { url, root } = await startFixture(createBinaryFixture().files);
  const manifest = await fetch(`${url}/api/v1/game/fragments/UFO1A`).then(
    (response) => response.json(),
  );
  const secret = path.join(root, 'outside.txt');
  await writeFile(secret, 'must not be served');
  const resource = path.join(root, 'game/TERRAIN/UFO1.PCK');
  await rm(resource);
  await symlink(secret, resource);
  // Act
  const unknown = await fetch(`${url}/api/v1/assets/not-registered`);
  const escaped = await fetch(
    `${url}/api/v1/assets/${manifest.terrainSets[1].pck}`,
  );
  // Assert
  expect(unknown.status).toBe(404);
  expect(escaped.status).toBe(403);
  expect(await escaped.text()).not.toContain('must not be served');
});

it('Api_UnsupportedPalette_ReportsUnsupportedInstallation', async () => {
  // Arrange
  const fixture = createBinaryFixture();
  fixture.files.set('GEODATA/PALETTES.DAT', new Uint8Array(2322));
  const { url } = await startFixture(fixture.files);
  // Act
  const game = await fetch(`${url}/api/v1/game`).then((response) =>
    response.json(),
  );
  const catalog = await fetch(`${url}/api/v1/game/catalog`);
  // Assert
  expect(game.status).toBe('unsupported');
  expect(catalog.status).toBe(503);
});

it('Api_MissingConfiguration_ProvidesSetupInstructions', async () => {
  // Arrange
  const root = await mkdtemp(path.join(tmpdir(), 'mapedit-config-'));
  cleanups.push(() => rm(root, { recursive: true, force: true }));
  const app = await createServerApp({
    configurationFile: path.join(root, 'paths.yml'),
  });
  const url = await listen(app);
  // Act
  const game = await fetch(`${url}/api/v1/game`).then((response) =>
    response.json(),
  );
  // Assert
  expect(game.status).toBe('configuration-error');
  expect(game.message).toContain('paths.example.yml');
});

it('Api_InvalidAndUnknownIds_PreservesJsonErrorsAndRouteBoundaries', async () => {
  // Arrange
  const { url } = await startFixture(createBinaryFixture().files);
  const requests = [
    ['/game/fragments/ufo1a', 404, 'FRAGMENT_NOT_FOUND'],
    ['/game/fragments/UFO-1', 404, 'FRAGMENT_NOT_FOUND'],
    ['/game/fragments/UFO%20A', 400, 'INVALID_FRAGMENT_ID'],
    ['/assets/asset.bin', 400, 'INVALID_ASSET_ID'],
    ['/game/fragments/UNKNOWN', 404, 'FRAGMENT_NOT_FOUND'],
    ['/assets/not-registered', 404, 'ASSET_NOT_FOUND'],
    ['/catalog', 404, 'ENDPOINT_NOT_FOUND'],
    ['/fragments/UFO1A', 404, 'ENDPOINT_NOT_FOUND'],
    ['/unknown', 404, 'ENDPOINT_NOT_FOUND'],
  ];
  // Act
  const results = await Promise.all(
    requests.map(async ([endpoint]) => {
      const response = await fetch(`${url}/api/v1${endpoint}`);

      return { status: response.status, body: await response.json() };
    }),
  );
  // Assert
  for (const [index, [, status, code]] of requests.entries()) {
    expect(results[index]).toMatchObject({ status, body: { error: { code } } });
    expect(results[index].body.error.message).toEqual(expect.any(String));
  }
});

it('Api_MalformedFragment_IsolatesFailureAndReturnsUnprocessableStatus', async () => {
  // Arrange
  const fixture = createBinaryFixture();
  fixture.files.set('MAPS/UFO_110.MAP', new Uint8Array([0, 0, 0]));
  const { url } = await startFixture(fixture.files);
  // Act
  const malformed = await fetch(`${url}/api/v1/game/fragments/UFO_110`);
  const available = await fetch(`${url}/api/v1/game/fragments/UFO1A`);
  // Assert
  expect(malformed.status).toBe(422);
  expect(await malformed.json()).toEqual({
    error: {
      code: 'FRAGMENT_UNAVAILABLE',
      message: 'The MAP header or file length is invalid.',
    },
  });
  expect(available.status).toBe(200);
});

it('Api_StaticFrontend_KeepsStaticServingAndApiFallbackSeparate', async () => {
  // Arrange
  const { url, root } = await startFixture(createBinaryFixture().files);
  await mkdir(path.join(root, 'dist/assets'), { recursive: true });
  await writeFile(
    path.join(root, 'dist/index.html'),
    '<html>Built viewer</html>',
  );
  await writeFile(
    path.join(root, 'dist/assets/app.js'),
    'console.log("viewer");',
  );
  // Act
  const page = await fetch(url);
  const asset = await fetch(`${url}/assets/app.js`);
  const unknownApi = await fetch(`${url}/api/v1/unknown`);
  const unknownPage = await fetch(`${url}/missing.html`);
  const unsupportedMethod = await fetch(`${url}/api/v1/game`, {
    method: 'POST',
  });
  // Assert
  expect(page.status).toBe(200);
  expect(await page.text()).toBe('<html>Built viewer</html>');
  expect(asset.status).toBe(200);
  expect(await asset.text()).toBe('console.log("viewer");');
  expect(unknownApi.status).toBe(404);
  expect(await unknownApi.json()).toEqual({
    error: { code: 'ENDPOINT_NOT_FOUND', message: 'Unknown API endpoint.' },
  });
  expect(unknownPage.status).toBe(404);
  expect((await unknownPage.json()).error.code).toBe('NOT_FOUND');
  expect(unsupportedMethod.status).toBe(404);
  expect((await unsupportedMethod.json()).error.code).toBe(
    'ENDPOINT_NOT_FOUND',
  );
});

async function startFixture(files) {
  const root = await mkdtemp(path.join(tmpdir(), 'mapedit-api-'));
  cleanups.push(() => rm(root, { recursive: true, force: true }));
  for (const [relative, bytes] of files) {
    const destination = path.join(root, 'game', relative);
    await mkdir(path.dirname(destination), { recursive: true });
    await writeFile(destination, bytes);
  }

  const configurationFile = path.join(root, 'paths.yml');
  await writeFile(
    configurationFile,
    `XCOM: ${JSON.stringify(path.join(root, 'game'))}\n`,
  );
  const app = await createServerApp({
    configurationFile,
    distDirectory: path.join(root, 'dist'),
  });

  return { url: await listen(app), root };
}

async function listen(app) {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  cleanups.push(() => new Promise((resolve) => server.close(resolve)));

  return `http://127.0.0.1:${server.address().port}`;
}
