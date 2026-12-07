import { expect, it } from 'vitest';
import { z } from 'zod';
import { TerrainSet } from './TerrainSet.js';

it('TerrainSet_RegisteredAssets_PreservesNameAndReferences', () => {
  // Arrange
  const data = {
    name: 'BLANKS',
    mcd: 'mcd_asset',
    pck: 'pck-asset',
    tab: 'TAB_0',
  };
  // Act
  const result = TerrainSet.create(z).parse(data);
  // Assert
  expect(result).toEqual(data);
});

it.each(['mcd', 'pck', 'tab'])(
  'TerrainSet_InvalidAsset_%s_RejectsPathInsteadOfId',
  (part) => {
    // Arrange
    const data = {
      name: 'BLANKS',
      mcd: 'mcd',
      pck: 'pck',
      tab: 'tab',
      [part]: 'TERRAIN/FILE.PCK',
    };
    // Act
    const result = TerrainSet.create(z).safeParse(data);
    // Assert
    expect(result.success).toBe(false);
  },
);
