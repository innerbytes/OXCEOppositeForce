import { decodeMap, decodeMcd, decodePck, decodeUfoPalette } from './decode.js';
import { decodeRmp } from './routes.js';

/** Supplies decoded plain data to the application over a configurable REST endpoint. */
export function createHttpRepository({
  baseUrl = '/api/v1',
  fetch: request = globalThis.fetch,
} = {}) {
  const cache = new Map();
  const json = (route) => read(`${baseUrl}${route}`, 'json');
  const bytes = (id) =>
    read(`${baseUrl}/assets/${encodeURIComponent(id)}`, 'arrayBuffer');
  const terrain = (entry) =>
    cached(`terrain:${entry.mcd}`, async () => {
      const [mcd, pck, tab] = await Promise.all([
        bytes(entry.mcd),
        bytes(entry.pck),
        bytes(entry.tab),
      ]);

      return {
        name: entry.name,
        records: decodeMcd(mcd),
        sprites: decodePck(pck, tab),
      };
    });

  return {
    async listFragments() {
      const game = await json('/game');
      if (game.status !== 'ready') {
        throw new Error(game.message);
      }

      const fragments = await json('/game/catalog');

      return { game, fragments };
    },
    async loadFragment(id) {
      const manifest = await json(`/game/fragments/${encodeURIComponent(id)}`);
      const [map, terrainSets, palette, routes] = await Promise.all([
        bytes(manifest.map).then(decodeMap),
        Promise.all(manifest.terrainSets.map(terrain)),
        cached(`palette:${manifest.palette}`, async () =>
          decodeUfoPalette(await bytes(manifest.palette)),
        ),
        loadRoutes(manifest.routes),
      ]);

      return {
        id: manifest.id,
        name: manifest.name,
        map,
        terrainSets,
        palette,
        ...routes,
      };
    },
  };

  async function loadRoutes(id) {
    if (!id) {
      return {
        routes: [],
        routeDiagnostics: ['No RMP route file is available for this fragment.'],
      };
    }

    try {
      return { routes: decodeRmp(await bytes(id)), routeDiagnostics: [] };
    } catch (error) {
      return {
        routes: [],
        routeDiagnostics: [`Route nodes unavailable: ${error.message}`],
      };
    }
  }

  async function read(url, format) {
    const response = await request(url);
    if (!response.ok) {
      const body = await response.json().catch(() => null);
      throw new Error(
        body?.error?.message ||
          `Game data request failed (${response.status}).`,
      );
    }

    return response[format]();
  }

  function cached(key, create) {
    if (!cache.has(key)) {
      const pending = create().catch((error) => {
        cache.delete(key);
        throw error;
      });
      cache.set(key, pending);
    }

    return cache.get(key);
  }
}
