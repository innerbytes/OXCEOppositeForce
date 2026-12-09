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
