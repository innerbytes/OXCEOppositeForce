import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createInstallation } from '../../../tests/fixtures/server.js';
import { createBinaryFixture } from '../../../tests/fixtures/ufo.js';

let service;
beforeEach(async () => {
  vi.resetModules();
  service = await import('./gameDataService.js');
});

const cleanups = [];
const cleanup = (callback) => cleanups.push(callback);
afterEach(async () => {
  for (const callback of cleanups.splice(0).reverse()) await callback();
});

it('GameDataService_InstalledFragment_ReturnsManifestAndRegisteredAsset', async () => {
  // Arrange
  const fixture = createBinaryFixture();
  const installation = await createInstallation(cleanup, fixture.files);
  await service.initialize(installation);
  // Act
  const game = service.getGame();
  const catalog = service.listFragments();
  const manifest = service.getFragment('UFO1A');
  const asset = await service.getAsset(manifest.map);
  // Assert
  expect(game).toMatchObject({ id: 'ufo', status: 'ready' });
  expect(catalog.fragments).toHaveLength(1);
  expect(manifest.terrainSets.map((set) => set.name)).toEqual([
    'BLANKS',
    'UFO1',
  ]);
  expect(asset.filename).toBe(
    await realpath(path.join(installation.gameDirectory, 'MAPS/UFO1A.MAP')),
  );
  expect(await readFile(asset.filename)).toEqual(
    Buffer.from(fixture.files.get('MAPS/UFO1A.MAP')),
  );
});

it('GameDataService_UnavailableFragments_ReportsBusinessReasonsWithoutHttpStatuses', async () => {
  // Arrange
  const fixture = createBinaryFixture();
  fixture.files.set('MAPS/MAP3.MAP', fixture.files.get('MAPS/UFO1A.MAP'));
  fixture.files.set('MAPS/UFO_110.MAP', new Uint8Array([0, 0, 0]));
  fixture.files.delete('TERRAIN/UFO1.PCK');
  await service.initialize(await createInstallation(cleanup, fixture.files));
  // Act
  const fragments = service.listFragments().fragments;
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
  for (const failure of failures) expect(failure).not.toHaveProperty('status');
});

it('GameDataService_ConfigurationChange_KeepsStartupSnapshot', async () => {
  // Arrange
  const installation = await createInstallation(cleanup);
  await service.initialize(installation);
  const manifest = service.getFragment('UFO1A');
  // Act
  await writeFile(installation.configurationFile, 'XCOM: missing-directory\n');
  await writeFile(
    path.join(installation.gameDirectory, 'MAPS/MAP3.MAP'),
    createBinaryFixture().files.get('MAPS/UFO1A.MAP'),
  );
  const game = service.getGame();
  const fragments = service.listFragments().fragments;
  const asset = await service.getAsset(manifest.map);
  // Assert
  expect(game.status).toBe('ready');
  expect(fragments.map((fragment) => fragment.id)).toEqual(['UFO1A']);
  expect(asset.filename).toBe(
    await realpath(path.join(installation.gameDirectory, 'MAPS/UFO1A.MAP')),
  );
});

it('GameDataService_MissingConfiguration_ReportsStatusAndRejectsDataOperations', async () => {
  // Arrange
  const installation = await createInstallation(cleanup);
  await rm(installation.configurationFile);
  await service.initialize(installation);
  // Act
  const game = service.getGame();
  const asset = service.getAsset('unknown');
  // Assert
  expect(game.status).toBe('configuration-error');
  expect(() => service.listFragments()).toThrow(
    expect.objectContaining({ code: 'INSTALLATION_UNAVAILABLE' }),
  );
  expect(() => service.getFragment('UFO1A')).toThrow(
    expect.objectContaining({ code: 'INSTALLATION_UNAVAILABLE' }),
  );
  await expect(asset).rejects.toMatchObject({
    code: 'INSTALLATION_UNAVAILABLE',
  });
});

it('GameDataService_AssetChangedToOutsideSymlink_RejectsAccess', async () => {
  // Arrange
  const installation = await createInstallation(cleanup);
  await service.initialize(installation);
  const id = service.getFragment('UFO1A').map;
  const filename = path.join(installation.gameDirectory, 'MAPS/UFO1A.MAP');
  const outside = path.join(installation.root, 'outside.MAP');
  await writeFile(outside, 'secret');
  await rm(filename);
  await symlink(outside, filename);
  // Act
  const unknown = service.getAsset('not-registered');
  const escaped = service.getAsset(id);
  // Assert
  await expect(unknown).rejects.toMatchObject({ code: 'ASSET_NOT_FOUND' });
  await expect(escaped).rejects.toMatchObject({ code: 'ASSET_FORBIDDEN' });
});
