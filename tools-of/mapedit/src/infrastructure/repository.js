import { decodeMap, decodeMcd, decodePck, decodeUfoPalette } from './decode.js';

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
      if (game.status !== 'ready') throw new Error(game.message);
      const catalog = await json('/catalog');
      return { game, fragments: catalog.fragments };
    },
    async loadFragment(id) {
      const manifest = await json(`/fragments/${encodeURIComponent(id)}`);
      const [map, terrainSets, palette, cursor] = await Promise.all([
        bytes(manifest.map).then(decodeMap),
        Promise.all(manifest.terrainSets.map(terrain)),
        cached(`palette:${manifest.palette}`, async () =>
          decodeUfoPalette(await bytes(manifest.palette)),
        ),
        cached(`cursor:${manifest.cursor.pck}`, async () => {
          const [pck, tab] = await Promise.all([
            bytes(manifest.cursor.pck),
            bytes(manifest.cursor.tab),
          ]);
          return decodePck(pck, tab);
        }),
      ]);
      return {
        id: manifest.id,
        name: manifest.name,
        map,
        terrainSets,
        palette,
        cursor,
      };
    },
  };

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
