import { afterEach, expect, it, vi } from 'vitest';
import express from 'express';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import assetsController from './assetsController.js';
import * as assetsService from '../application/assetsService.js';
import { startController } from '../../../tests/fixtures/server.js';

const cleanups = [];
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) {
    await cleanup();
  }

  vi.restoreAllMocks();
});

it('AssetsController_RegisteredAsset_StreamsOriginalBytesAndHeaders', async () => {
  // Arrange
  const directory = await mkdtemp(path.join(tmpdir(), 'mapedit-controller-'));
  cleanups.push(() => rm(directory, { recursive: true, force: true }));
  const filename = path.join(directory, 'asset.bin');
  const bytes = new Uint8Array([0, 255, 17]);
  await writeFile(filename, bytes);
  const service = { getAsset: vi.fn().mockResolvedValue({ filename }) };
  mockService(service);
  const url = await startController('/assets', assetsController, (cleanup) =>
    cleanups.push(cleanup),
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
    mockService(service);
    const url = await startController('/assets', assetsController, (cleanup) =>
      cleanups.push(cleanup),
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
  mockService(service);
  const url = await startController('/assets', assetsController, (cleanup) =>
    cleanups.push(cleanup),
  );
  // Act
  const response = await fetch(`${url}/registered`);
  // Assert
  expect(response.status).toBe(403);
  expect(await response.json()).toEqual({
    error: { code: 'ASSET_FORBIDDEN', message: 'Outside installation.' },
  });
});

it.each([
  ['INSTALLATION_UNAVAILABLE', 503, 'INSTALLATION_UNAVAILABLE'],
  ['ASSET_NOT_FOUND', 404, 'ASSET_NOT_FOUND'],
  ['ENOENT', 404, 'REQUEST_FAILED'],
])(
  'AssetsController_ServiceFailure_%s_MapsExpectedEndpointErrors',
  async (code, status, publicCode) => {
    // Arrange
    const service = {
      getAsset: () => {
        throw Object.assign(new Error('Cannot obtain asset.'), { code });
      },
    };
    mockService(service);
    const url = await startController('/assets', assetsController, (cleanup) =>
      cleanups.push(cleanup),
    );
    // Act
    const response = await fetch(`${url}/registered`);
    // Assert
    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({
      error: { code: publicCode, message: 'Cannot obtain asset.' },
    });
  },
);

it('AssetsController_UnrelatedBusinessFailure_DoesNotApplyAnotherEndpointsMapping', async () => {
  // Arrange
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const service = {
    getAsset: () => {
      throw Object.assign(new Error('Private fragment failure.'), {
        code: 'FRAGMENT_NOT_FOUND',
      });
    },
  };
  mockService(service);
  const url = await startController('/assets', assetsController, (cleanup) =>
    cleanups.push(cleanup),
  );
  // Act
  const response = await fetch(`${url}/registered`);
  // Assert
  expect(response.status).toBe(500);
  expect(await response.json()).toEqual({
    error: {
      code: 'REQUEST_FAILED',
      message: 'Unable to process the request. Check the server output.',
    },
  });
  expect(log).toHaveBeenCalledOnce();
});

it('AssetsController_FileTransmissionFailure_ForwardsErrorAsJson', async () => {
  // Arrange
  const directory = await mkdtemp(path.join(tmpdir(), 'mapedit-missing-'));
  cleanups.push(() => rm(directory, { recursive: true, force: true }));
  const service = {
    getAsset: async () => ({ filename: path.join(directory, 'missing.bin') }),
  };
  mockService(service);
  const url = await startController('/assets', assetsController, (cleanup) =>
    cleanups.push(cleanup),
  );
  // Act
  const response = await fetch(`${url}/registered`);
  // Assert
  expect(response.status).toBe(404);
  expect(response.headers.get('Content-Type')).toContain('application/json');
  expect((await response.json()).error.code).toBe('REQUEST_FAILED');
});

it('AssetsController_SynchronousTransmissionFailure_UsesSharedJsonErrorHandling', async () => {
  // Arrange
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  mockService({ getAsset: () => ({ filename: 'relative.bin' }) });
  const url = await startController('/assets', assetsController, (cleanup) =>
    cleanups.push(cleanup),
  );
  // Act
  const response = await fetch(`${url}/registered`);
  // Assert
  expect(response.status).toBe(500);
  expect(response.headers.get('Content-Type')).toContain('application/json');
  expect(await response.json()).toEqual({
    error: {
      code: 'REQUEST_FAILED',
      message: 'Unable to process the request. Check the server output.',
    },
  });
  expect(log).toHaveBeenCalledOnce();
});

it('AssetsController_RangeRequest_StreamsOnlyRequestedBytes', async () => {
  // Arrange
  const { url } = await startAsset(new Uint8Array([0, 255, 17, 42]));
  // Act
  const response = await fetch(`${url}/registered`, {
    headers: { Range: 'bytes=1-2' },
  });
  // Assert
  expect(response.status).toBe(206);
  expect(response.headers.get('Content-Range')).toBe('bytes 1-2/4');
  expect(response.headers.get('Accept-Ranges')).toBe('bytes');
  expect(new Uint8Array(await response.arrayBuffer())).toEqual(
    new Uint8Array([255, 17]),
  );
});

it('AssetsController_UnsatisfiableRange_ReturnsGenericTransportError', async () => {
  // Arrange
  const { url } = await startAsset(new Uint8Array([0, 255, 17]));
  // Act
  const response = await fetch(`${url}/registered`, {
    headers: { Range: 'bytes=100-200' },
  });
  // Assert
  expect(response.status).toBe(416);
  expect(response.headers.get('Content-Range')).toBe('bytes */3');
  expect(response.headers.get('Content-Type')).toContain('application/json');
  expect((await response.json()).error.code).toBe('REQUEST_FAILED');
});

it('AssetsController_ConditionalRequest_ReturnsNotModifiedWithoutBody', async () => {
  // Arrange
  const { url } = await startAsset(new Uint8Array([0, 255, 17]));
  const original = await fetch(`${url}/registered`);
  await original.arrayBuffer();
  const etag = original.headers.get('ETag');
  // Act
  const response = await fetch(`${url}/registered`, {
    cache: 'no-cache',
    headers: { 'If-None-Match': etag },
  });
  // Assert
  expect(etag).toEqual(expect.any(String));
  expect(response.status).toBe(304);
  expect(await response.text()).toBe('');
  expect(response.headers.get('Cache-Control')).toBe(
    'private, max-age=0, must-revalidate',
  );
});

it('AssetsController_HeadRequest_PreservesHeadersWithoutBody', async () => {
  // Arrange
  const { url } = await startAsset(new Uint8Array([0, 255, 17]));
  // Act
  const response = await fetch(`${url}/registered`, { method: 'HEAD' });
  // Assert
  expect(response.status).toBe(200);
  expect(response.headers.get('Content-Type')).toBe('application/octet-stream');
  expect(response.headers.get('Content-Length')).toBe('3');
  expect(await response.text()).toBe('');
});

it('AssetsController_InvalidFileDescriptor_DoesNotTransmitOrExposeInternalData', async () => {
  // Arrange
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const send = vi.spyOn(express.response, 'sendFile');
  mockService({
    getAsset: () => ({ filename: 42, secret: 'private' }),
  });
  const url = await startController('/assets', assetsController, (cleanup) =>
    cleanups.push(cleanup),
  );
  // Act
  const response = await fetch(`${url}/registered`);
  // Assert
  expect(response.status).toBe(500);
  expect(await response.json()).toEqual({
    error: {
      code: 'REQUEST_FAILED',
      message: 'Unable to process the request. Check the server output.',
    },
  });
  expect(send).not.toHaveBeenCalled();
  expect(log).toHaveBeenCalledOnce();
});

it('AssetsController_ErrorAfterHeaders_ForwardsOriginalErrorWithoutAppendingJson', async () => {
  // Arrange
  const error = new Error('Stream interrupted.');
  vi.spyOn(express.response, 'sendFile').mockImplementation(
    function (_filename, callback) {
      this.write(Buffer.from([0, 255, 17]));
      callback(error);

      return this;
    },
  );
  const terminalError = vi.fn((failure, _request, response, _next) => {
    expect(response.headersSent).toBe(true);
    expect(failure).toBe(error);
    response.end();
  });
  mockService({
    getAsset: () => ({ filename: '/unused/asset.bin' }),
  });
  const url = await startController(
    '/assets',
    assetsController,
    (cleanup) => cleanups.push(cleanup),
    terminalError,
  );
  // Act
  const response = await fetch(`${url}/registered`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  // Assert
  expect(terminalError).toHaveBeenCalledOnce();
  expect(bytes).toEqual(new Uint8Array([0, 255, 17]));
});

async function startAsset(bytes) {
  const directory = await mkdtemp(path.join(tmpdir(), 'mapedit-asset-http-'));
  cleanups.push(() => rm(directory, { recursive: true, force: true }));
  const filename = path.join(directory, 'asset.bin');
  await writeFile(filename, bytes);
  const service = { getAsset: vi.fn().mockResolvedValue({ filename }) };
  mockService(service);
  const url = await startController('/assets', assetsController, (cleanup) =>
    cleanups.push(cleanup),
  );

  return { url, service };
}

function mockService(stubs) {
  for (const [method, implementation] of Object.entries(stubs)) {
    vi.spyOn(assetsService, method).mockImplementation(implementation);
  }
}
