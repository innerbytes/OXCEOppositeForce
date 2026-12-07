import { z } from 'zod';
import { throwHttpError } from './middleware.js';
import { fileEndpointsFactory } from './endpointFactories.js';
import { Id } from './schemas/Id.js';
import { FileDescriptor } from './schemas/FileDescriptor.js';

export function createAssetsController(service) {
  /** Retrieves original asset bytes. Input: registered asset ID. Output: binary file content. */
  const getAssetEndpoint = fileEndpointsFactory.build({
    method: 'get',
    input: z.object({ id: Id.create(z, 'INVALID_ASSET_ID') }),
    output: FileDescriptor.create(z),
    handler: async ({ input: { id } }) => {
      try {
        return await service.getAsset(id);
      } catch (error) {
        let status;
        switch (error.code) {
          case 'INSTALLATION_UNAVAILABLE':
            status = 503;
            break;
          case 'ASSET_NOT_FOUND':
          case 'ENOENT':
            status = 404;
            break;
          case 'ASSET_FORBIDDEN':
            status = 403;
            break;
          default:
            status = 500;
            break;
        }

        const failure =
          error.code === 'ENOENT'
            ? Object.assign(new Error(error.message, { cause: error }), {
                code: 'REQUEST_FAILED',
              })
            : error;
        throwHttpError(status, failure);
      }
    },
  });

  return { assets: { ':id': getAssetEndpoint } };
}
