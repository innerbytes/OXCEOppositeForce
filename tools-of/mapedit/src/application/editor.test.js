import { expect, it } from 'vitest';
import { createEditor } from './editor.js';
import { createDecodedFixture } from '../../tests/fixtures/ufo.js';

it('Editor_LoadFragment_ReturnsDomainAndAssetsWithoutMutatingRepositoryData', async () => {
  // Arrange
  const decoded = createDecodedFixture();
  const before = structuredClone(decoded);
  const editor = createEditor({ loadFragment: async () => decoded });
  // Act
  const result = await editor.loadFragment('TEST');
  // Assert
  expect(result.map.parts[2].setIndex).toBe(1);
  expect(result.map.nodeTiles['1,0,0'].nodes.map((node) => node.id)).toEqual([
    0, 1, 2,
  ]);
  expect(result.assets.palette).toBe(decoded.palette);
  expect(decoded).toEqual(before);
  expect(editor.selectTile(result.map, { x: 0, y: 0, z: 0 })).toEqual({
    x: 0,
    y: 0,
    z: 0,
  });
  expect(editor.selectTile(result.map, { x: 20, y: 0, z: 0 })).toBeNull();
});

it('Editor_SelectNode_ResolvesOriginalIdsAndRejectsMissingOrInvalidPositions', async () => {
  // Arrange
  const decoded = createDecodedFixture();
  decoded.routes[1].x = 20;
  const editor = createEditor({ loadFragment: async () => decoded });
  const { map } = await editor.loadFragment('TEST');
  const before = structuredClone(map);
  // Act
  const selections = [0, 3, 1, 999, '0'].map((id) =>
    editor.selectNode(map, id),
  );
  // Assert
  expect(selections).toEqual([
    { x: 1, y: 0, z: 0 },
    { x: 1, y: 0, z: 1 },
    null,
    null,
    null,
  ]);
  expect(editor.selectNode(null, 0)).toBeNull();
  expect(map).toEqual(before);
});
