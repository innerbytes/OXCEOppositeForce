import { afterEach, expect, it, vi } from 'vitest';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createAssetsController } from './assetsController.js';
import { startController } from '../../../tests/fixtures/server.js';

const cleanups = [];
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) {
    await cleanup();
  }
});

it('AssetsController_RegisteredAsset_StreamsOriginalBytesAndHeaders', async () => {
  // Arrange
  const directory = await mkdtemp(path.join(tmpdir(), 'mapedit-controller-'));
  cleanups.push(() => rm(directory, { recursive: true, force: true }));
  const filename = path.join(directory, 'asset.bin');
  const bytes = new Uint8Array([0, 255, 17]);
  await writeFile(filename, bytes);
  const service = { getAsset: vi.fn().mockResolvedValue({ filename }) };
  const url = await startController(
    '/assets',
    createAssetsController(service),
    (cleanup) => cleanups.push(cleanup),
  );
  // Act
  const response = await fetch(`${url}/aZ09_-`);
  // Assert
  expect(response.status).toBe(200);
  expect(new Uint8Array(await response.arrayBuffer())).toEqual(bytes);
  expect(response.headers.get('Content-Type')).toBe('application/octet-stream');
  expect(response.headers.get('Cache-Control')).toBe(
    'private, max-age=0, must-revalidate',
  );
  expect(service.getAsset).toHaveBeenCalledExactlyOnceWith('aZ09_-');
});

it.each(['asset.bin', 'a%20b', 'a%2Fb', 'a%3Db'])(
  'AssetsController_InvalidId_%s_RejectsBeforeCallingService',
  async (id) => {
    // Arrange
    const service = { getAsset: vi.fn() };
    const url = await startController(
      '/assets',
      createAssetsController(service),
      (cleanup) => cleanups.push(cleanup),
    );
    // Act
    const response = await fetch(`${url}/${id}`);
    // Assert
    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe('INVALID_ASSET_ID');
    expect(service.getAsset).not.toHaveBeenCalled();
  },
);

it('AssetsController_RejectedService_MapsForbiddenResponse', async () => {
  // Arrange
  const service = {
    getAsset: async () => {
      throw Object.assign(new Error('Outside installation.'), {
        code: 'ASSET_FORBIDDEN',
      });
    },
  };
  const url = await startController(
    '/assets',
    createAssetsController(service),
    (cleanup) => cleanups.push(cleanup),
  );
  // Act
  const response = await fetch(`${url}/registered`);
  // Assert
  expect(response.status).toBe(403);
  expect(await response.json()).toEqual({
    error: { code: 'ASSET_FORBIDDEN', message: 'Outside installation.' },
  });
});

it('AssetsController_FileTransmissionFailure_ForwardsErrorAsJson', async () => {
  // Arrange
  const directory = await mkdtemp(path.join(tmpdir(), 'mapedit-missing-'));
  cleanups.push(() => rm(directory, { recursive: true, force: true }));
  const service = {
    getAsset: async () => ({ filename: path.join(directory, 'missing.bin') }),
  };
  const url = await startController(
    '/assets',
    createAssetsController(service),
    (cleanup) => cleanups.push(cleanup),
  );
  // Act
  const response = await fetch(`${url}/registered`);
  // Assert
  expect(response.status).toBe(404);
  expect((await response.json()).error.code).toBe('REQUEST_FAILED');
});
