import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { discoverInstallation } from './installationService.js';
import { createInstallation } from '../../../tests/fixtures/server.js';
import { createBinaryFixture } from '../../../tests/fixtures/ufo.js';

let service;
const cleanups = [];
const cleanup = (callback) => cleanups.push(callback);

beforeEach(async () => {
  vi.resetModules();
  service = await import('./assetsService.js');
});

afterEach(async () => {
  for (const callback of cleanups.splice(0).reverse()) {
    await callback();
  }
});

it('AssetsService_RegisteredAsset_ResolvesOriginalBinaryFile', async () => {
  // Arrange
  const fixture = createBinaryFixture();
  const configured = await createInstallation(cleanup, fixture.files);
  const installation = await discoverInstallation(configured.configurationFile);
  service.initialize(installation);
  const id = installation.files.get('MAPS/UFO1A.MAP').id;
  // Act
  const asset = await service.getAsset(id);
  // Assert
  expect(asset.filename).toBe(
    await realpath(path.join(configured.gameDirectory, 'MAPS/UFO1A.MAP')),
  );
  expect(await readFile(asset.filename)).toEqual(
    Buffer.from(fixture.files.get('MAPS/UFO1A.MAP')),
  );
});

it('AssetsService_UnknownId_RejectsUnregisteredAsset', async () => {
  // Arrange
  const { configurationFile } = await createInstallation(cleanup);
  service.initialize(await discoverInstallation(configurationFile));
  // Act
  const operation = service.getAsset('not-registered');
  // Assert
  await expect(operation).rejects.toMatchObject({ code: 'ASSET_NOT_FOUND' });
});

it.each(['configuration-error', 'unsupported'])(
  'AssetsService_UnavailableInstallation_%s_RejectsAccess',
  async (status) => {
    // Arrange
    const fixture = createBinaryFixture();
    if (status === 'unsupported') {
      fixture.files.set('GEODATA/PALETTES.DAT', new Uint8Array(2322));
    }

    const { configurationFile } = await createInstallation(
      cleanup,
      fixture.files,
    );
    if (status === 'configuration-error') {
      await rm(configurationFile);
    }

    const installation = await discoverInstallation(configurationFile);
    service.initialize(installation);
    // Act
    const operation = service.getAsset('unknown');
    // Assert
    expect(installation.game.status).toBe(status);
    await expect(operation).rejects.toMatchObject({
      code: 'INSTALLATION_UNAVAILABLE',
    });
  },
);

it('AssetsService_MissingRegisteredFile_ReportsReadFailure', async () => {
  // Arrange
  const configured = await createInstallation(cleanup);
  const installation = await discoverInstallation(configured.configurationFile);
  const id = installation.files.get('MAPS/UFO1A.MAP').id;
  service.initialize(installation);
  await rm(path.join(configured.gameDirectory, 'MAPS/UFO1A.MAP'));
  // Act
  const operation = service.getAsset(id);
  // Assert
  await expect(operation).rejects.toMatchObject({ code: 'ENOENT' });
});

it('AssetsService_AssetChangedToOutsideSymlink_RejectsAccess', async () => {
  // Arrange
  const configured = await createInstallation(cleanup);
  const installation = await discoverInstallation(configured.configurationFile);
  const id = installation.files.get('MAPS/UFO1A.MAP').id;
  service.initialize(installation);
  const filename = path.join(configured.gameDirectory, 'MAPS/UFO1A.MAP');
  const outside = path.join(configured.root, 'outside.MAP');
  await writeFile(outside, 'secret');
  await rm(filename);
  await symlink(outside, filename);
  // Act
  const operation = service.getAsset(id);
  // Assert
  await expect(operation).rejects.toMatchObject({ code: 'ASSET_FORBIDDEN' });
});
