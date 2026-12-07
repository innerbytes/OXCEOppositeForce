import { z } from 'zod';
import { throwHttpError } from './middleware.js';
import {
  jsonEndpointsFactory,
  arrayEndpointsFactory,
} from './endpointFactories.js';
import { Id } from './schemas/Id.js';
import { GameData } from './schemas/GameData.js';
import { FragmentData } from './schemas/FragmentData.js';
import { Fragment } from './schemas/Fragment.js';

export function createGameController(service) {
  /** Returns installation identity and configuration status. Input: none. Output: installation information. */
  const getGameEndpoint = jsonEndpointsFactory.build({
    method: 'get',
    input: z.object({}),
    output: GameData.create(z),
    handler: async () => {
      try {
        return await service.getGame();
      } catch (error) {
        if (error.code === 'INSTALLATION_UNAVAILABLE') {
          throwHttpError(503, error);
        }

        throwHttpError(500, error);
      }
    },
  });

  /** Lists installed fragments. Input: none. Output: fragments with preview availability. */
  const listFragmentsEndpoint = arrayEndpointsFactory.build({
    method: 'get',
    input: z.object({}),
    output: z.object({ items: z.array(FragmentData.create(z)) }),
    handler: async () => {
      try {
        return { items: await service.listFragments() };
      } catch (error) {
        if (error.code === 'INSTALLATION_UNAVAILABLE') {
          throwHttpError(503, error);
        }

        throwHttpError(500, error);
      }
    },
  });

  /** Loads a fragment manifest. Input: fragment ID. Output: map, palette, and ordered terrain asset IDs. */
  const getFragmentEndpoint = jsonEndpointsFactory.build({
    method: 'get',
    input: z.object({ id: Id.create(z, 'INVALID_FRAGMENT_ID') }),
    output: Fragment.create(z),
    handler: async ({ input: { id } }) => {
      try {
        return await service.getFragment(id);
      } catch (error) {
        let status;
        switch (error.code) {
          case 'INSTALLATION_UNAVAILABLE':
            status = 503;
            break;
          case 'FRAGMENT_NOT_FOUND':
            status = 404;
            break;
          case 'FRAGMENT_UNAVAILABLE':
            status = error.fragmentStatus === 'uncatalogued' ? 409 : 422;
            break;
          default:
            status = 500;
            break;
        }

        throwHttpError(status, error);
      }
    },
  });

  return {
    game: getGameEndpoint.nest({
      catalog: listFragmentsEndpoint,
      fragments: { ':id': getFragmentEndpoint },
    }),
  };
}
