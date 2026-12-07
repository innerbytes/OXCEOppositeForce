import { expect, it } from 'vitest';
import { z } from 'zod';
import { Fragment } from './Fragment.js';

const manifest = {
  id: 'UFO1A',
  name: 'UFO1A',
  map: 'map_asset',
  palette: 'palette_asset',
  terrainSets: [
    { name: 'BLANKS', mcd: 'blanks_mcd', pck: 'blanks_pck', tab: 'blanks_tab' },
    { name: 'UFO1', mcd: 'ufo_mcd', pck: 'ufo_pck', tab: 'ufo_tab' },
  ],
};

it('Fragment_CompleteManifest_PreservesFieldsAndTerrainSetOrder', () => {
  // Arrange
  const schema = Fragment.create(z);
  // Act
  const result = schema.parse(manifest);
  // Assert
  expect(result).toEqual(manifest);
});

it.each([
  { map: 'MAPS/UFO1A.MAP' },
  { palette: '' },
  { terrainSets: [{ name: 'BLANKS', mcd: 'mcd', pck: 'bad/pck', tab: 'tab' }] },
])('Fragment_InvalidAssetReference_%j_RejectsManifest', (change) => {
  // Arrange
  const data = { ...manifest, ...change };
  // Act
  const result = Fragment.create(z).safeParse(data);
  // Assert
  expect(result.success).toBe(false);
});
