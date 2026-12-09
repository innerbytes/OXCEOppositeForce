import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { discoverInstallation } from './installationService.js';
import { buildCatalog } from './catalogService.js';
import { createInstallation } from '../../../tests/fixtures/server.js';
import { createBinaryFixture } from '../../../tests/fixtures/ufo.js';

let service;
const cleanups = [];
const cleanup = (callback) => cleanups.push(callback);

beforeEach(async () => {
  vi.resetModules();
  service = await import('./gameDataService.js');
});

afterEach(async () => {
  for (const callback of cleanups.splice(0).reverse()) {
    await callback();
  }
});

it('GameDataService_InstalledFragment_ReturnsGameCatalogAndManifest', async () => {
  // Arrange
  const { configurationFile } = await createInstallation(cleanup);
  const installation = await discoverInstallation(configurationFile);
  const fragments = await buildCatalog(installation);
  service.initialize(installation, fragments);
  // Act
  const game = service.getGame();
  const catalog = service.listFragments();
  const manifest = service.getFragment('UFO1A');
  // Assert
  expect(game).toMatchObject({
    id: 'ufo',
    status: 'ready',
    path: installation.root,
  });
  expect(catalog).toBe(fragments);
  expect(catalog).toHaveLength(1);
  expect(manifest).toMatchObject({
    id: 'UFO1A',
    name: 'UFO1A',
    map: Buffer.from('MAPS/UFO1A.MAP').toString('base64url'),
    routes: Buffer.from('ROUTES/UFO1A.RMP').toString('base64url'),
    palette: Buffer.from('GEODATA/PALETTES.DAT').toString('base64url'),
  });
  expect(manifest.terrainSets.map((set) => set.name)).toEqual([
    'BLANKS',
    'UFO1',
  ]);
});

it('GameDataService_MissingRoutes_KeepsFragmentAvailableWithNullRouteAsset', async () => {
  // Arrange
  const fixture = createBinaryFixture();
  fixture.files.delete('ROUTES/UFO1A.RMP');
  const { configurationFile } = await createInstallation(
    cleanup,
    fixture.files,
  );
  const installation = await discoverInstallation(configurationFile);
  service.initialize(installation, await buildCatalog(installation));
  // Act
  const fragment = service.getFragment('UFO1A');
  // Assert
  expect(fragment.routes).toBeNull();
  expect(service.listFragments()[0].status).toBe('available');
});

it('GameDataService_UnavailableFragments_ReportsBusinessReasonsWithoutHttpStatuses', async () => {
  // Arrange
  const fixture = createBinaryFixture();
  fixture.files.set('MAPS/MAP3.MAP', fixture.files.get('MAPS/UFO1A.MAP'));
  fixture.files.set('MAPS/UFO_110.MAP', new Uint8Array([0, 0, 0]));
  fixture.files.delete('TERRAIN/UFO1.PCK');
  const { configurationFile } = await createInstallation(
    cleanup,
    fixture.files,
  );
  const installation = await discoverInstallation(configurationFile);
  service.initialize(installation, await buildCatalog(installation));
  // Act
  const fragments = service.listFragments();
  const failures = ['MAP3', 'UFO1A', 'UFO_110', 'UNKNOWN'].map((id) => {
    try {
      service.getFragment(id);
    } catch (error) {
      return error;
    }
  });
  // Assert
  expect(fragments.map((fragment) => fragment.status).sort()).toEqual([
    'malformed-map',
    'missing-assets',
    'uncatalogued',
  ]);
  expect(failures).toMatchObject([
    { code: 'FRAGMENT_UNAVAILABLE', fragmentStatus: 'uncatalogued' },
    { code: 'FRAGMENT_UNAVAILABLE', fragmentStatus: 'missing-assets' },
    { code: 'FRAGMENT_UNAVAILABLE', fragmentStatus: 'malformed-map' },
    { code: 'FRAGMENT_NOT_FOUND' },
  ]);
  for (const failure of failures) {
    expect(failure).not.toHaveProperty('status');
  }
});

it('GameDataService_ConfigurationChange_KeepsStartupSnapshot', async () => {
  // Arrange
  const configured = await createInstallation(cleanup);
  const installation = await discoverInstallation(configured.configurationFile);
  service.initialize(installation, await buildCatalog(installation));
  const manifest = service.getFragment('UFO1A');
  // Act
  await writeFile(configured.configurationFile, 'XCOM: missing-directory\n');
  await writeFile(
    path.join(configured.gameDirectory, 'MAPS/MAP3.MAP'),
    createBinaryFixture().files.get('MAPS/UFO1A.MAP'),
  );
  const game = service.getGame();
  const fragments = service.listFragments();
  // Assert
  expect(game.status).toBe('ready');
  expect(fragments.map((fragment) => fragment.id)).toEqual(['UFO1A']);
  expect(service.getFragment('UFO1A')).toEqual(manifest);
});

it('GameDataService_MissingConfiguration_ReportsStatusAndRejectsDataOperations', async () => {
  // Arrange
  const { configurationFile } = await createInstallation(cleanup);
  await rm(configurationFile);
  service.initialize(await discoverInstallation(configurationFile), []);
  // Act
  const game = service.getGame();
  // Assert
  expect(game.status).toBe('configuration-error');
  expect(() => service.listFragments()).toThrow(
    expect.objectContaining({ code: 'INSTALLATION_UNAVAILABLE' }),
  );
  expect(() => service.getFragment('UFO1A')).toThrow(
    expect.objectContaining({ code: 'INSTALLATION_UNAVAILABLE' }),
  );
});
