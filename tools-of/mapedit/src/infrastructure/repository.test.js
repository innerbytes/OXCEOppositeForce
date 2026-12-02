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
    terrainSets: sets,
    palette: 'GEODATA/PALETTES.DAT',
    cursor: { pck: 'UFOGRAPH/CURSOR.PCK', tab: 'UFOGRAPH/CURSOR.TAB' },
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
  expect(first.terrainSets[1].sprites).toHaveLength(3);
  expect(second.terrainSets[1]).toBe(first.terrainSets[1]);
  expect(
    request.mock.calls.filter(([url]) => url.includes('UFO1.PCK')),
  ).toHaveLength(1);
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
