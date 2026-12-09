import { expect, it, vi } from 'vitest';
import { createHttpRepository } from './repository.js';
import { createBinaryFixture } from '../../tests/fixtures/ufo.js';

it('Repository_RepeatedFragmentLoads_DecodesDataAndReusesTerrainAssets', async () => {
  // Arrange
  const { files } = createBinaryFixture();
  const sets = ['BLANKS', 'UFO1'].map((name) => ({
    name,
    mcd: `TERRAIN/${name}.MCD`,
    pck: `TERRAIN/${name}.PCK`,
    tab: `TERRAIN/${name}.TAB`,
  }));
  const manifest = {
    id: 'UFO1A',
    name: 'UFO1A',
    map: 'MAPS/UFO1A.MAP',
    routes: 'ROUTES/UFO1A.RMP',
    terrainSets: sets,
    palette: 'GEODATA/PALETTES.DAT',
  };
  const request = vi.fn(async (url) =>
    url.includes('/assets/')
      ? new Response(files.get(decodeURIComponent(url.split('/assets/')[1])))
      : Response.json(manifest),
  );
  const repository = createHttpRepository({ fetch: request });
  // Act
  const first = await repository.loadFragment('UFO1A');
  const second = await repository.loadFragment('UFO1A');
  // Assert
  expect(first.map).toMatchObject({ width: 2, height: 1, levels: 2 });
  expect(first.map.tiles[3]).toBe(0);
  expect(first.routes.map((node) => node.id)).toEqual([0, 1, 2, 3, 4]);
  expect(first.routeDiagnostics).toEqual([]);
  expect(first.terrainSets[1].sprites).toHaveLength(3);
  expect(second.terrainSets[1]).toBe(first.terrainSets[1]);
  expect(
    request.mock.calls
      .map(([url]) => url)
      .filter((url) => !url.includes('/assets/')),
  ).toEqual(['/api/v1/game/fragments/UFO1A', '/api/v1/game/fragments/UFO1A']);
  expect(request).toHaveBeenCalledWith('/api/v1/assets/MAPS%2FUFO1A.MAP');
  expect(
    request.mock.calls.filter(([url]) => url.includes('UFO1.PCK')),
  ).toHaveLength(1);
});

it.each(['missing', 'malformed', 'unreadable', 'empty'])(
  'Repository_Routes_%s_KeepsTerrainUsable',
  async (mode) => {
    // Arrange
    const { files } = createBinaryFixture();
    const manifest = {
      id: 'UFO1A',
      name: 'UFO1A',
      map: 'MAPS/UFO1A.MAP',
      routes: mode === 'missing' ? null : 'ROUTES/UFO1A.RMP',
      palette: 'GEODATA/PALETTES.DAT',
      terrainSets: ['BLANKS', 'UFO1'].map((name) => ({
        name,
        mcd: `TERRAIN/${name}.MCD`,
        pck: `TERRAIN/${name}.PCK`,
        tab: `TERRAIN/${name}.TAB`,
      })),
    };
    const request = vi.fn(async (url) => {
      if (!url.includes('/assets/')) {
        return Response.json(manifest);
      }

      const id = decodeURIComponent(url.split('/assets/')[1]);
      if (id.startsWith('ROUTES/')) {
        if (mode === 'unreadable') {
          return Response.json(
            { error: { message: 'Route asset missing.' } },
            { status: 404 },
          );
        }

        return new Response(new Uint8Array(mode === 'malformed' ? 25 : 0));
      }

      return new Response(files.get(id));
    });
    // Act
    const result = await createHttpRepository({ fetch: request }).loadFragment(
      'UFO1A',
    );
    // Assert
    expect(result.map.width).toBe(2);
    expect(result.terrainSets).toHaveLength(2);
    expect(result.routes).toEqual([]);
    expect(result.routeDiagnostics).toHaveLength(mode === 'empty' ? 0 : 1);
    if (mode === 'missing') {
      expect(request.mock.calls.some(([url]) => url.includes('ROUTES'))).toBe(
        false,
      );
    }
  },
);

it('Repository_Catalog_UsesGameRoutesUnderConfiguredBaseUrl', async () => {
  // Arrange
  const game = { id: 'ufo', status: 'ready' };
  const fragments = [{ id: 'UFO1A', status: 'available' }];
  const responses = new Map([
    ['/viewer/api/v1/game', game],
    ['/viewer/api/v1/game/catalog', fragments],
  ]);
  const request = vi.fn(async (url) => Response.json(responses.get(url)));
  const repository = createHttpRepository({
    baseUrl: '/viewer/api/v1',
    fetch: request,
  });
  // Act
  const catalog = await repository.listFragments();
  // Assert
  expect(catalog).toEqual({ game, fragments });
  expect(request).toHaveBeenNthCalledWith(1, '/viewer/api/v1/game');
  expect(request).toHaveBeenNthCalledWith(2, '/viewer/api/v1/game/catalog');
});

it('Repository_ApiFailure_PropagatesActionableMessage', async () => {
  // Arrange
  const repository = createHttpRepository({
    fetch: async () =>
      Response.json(
        { error: { message: 'No terrain mapping.' } },
        { status: 409 },
      ),
  });
  // Act
  const operation = repository.loadFragment('UNKNOWN');
  // Assert
  await expect(operation).rejects.toThrow('No terrain mapping.');
});
