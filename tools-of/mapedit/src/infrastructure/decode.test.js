import { describe, expect, it } from 'vitest';
import { decodeMap, decodeMcd, decodePck, decodeUfoPalette } from './decode.js';

describe('Original binary formats', () => {
  it('Map_RectangularLevels_NormalizesToGroundFirst', () => {
    // Arrange
    const bytes = new Uint8Array([
      1, 2, 2, 3, 0, 0, 0, 4, 0, 0, 0, 1, 0, 0, 0, 2, 0, 0, 0,
    ]);
    // Act
    const map = decodeMap(bytes);
    // Assert
    expect([map.width, map.height, map.levels]).toEqual([2, 1, 2]);
    expect([...map.tiles]).toEqual([
      1, 0, 0, 0, 2, 0, 0, 0, 3, 0, 0, 0, 4, 0, 0, 0,
    ]);
    expect(bytes[3]).toBe(3);
  });

  it('Mcd_SignedOffsetAndFlags_PreservesRecordData', () => {
    // Arrange
    const bytes = new Uint8Array(62);
    bytes.set([0, 1, 2, 3, 4, 5, 6, 7]);
    bytes[30] = 1;
    bytes[33] = 2;
    bytes[48] = 244;
    bytes[49] = 8;
    // Act
    const [record] = decodeMcd(bytes);
    // Assert
    expect(record).toMatchObject({
      frames: [0, 1, 2, 3, 4, 5, 6, 7],
      ufoDoor: true,
      bigWall: 2,
      terrainLevel: -12,
      yOffset: 8,
    });
  });

  it('Pck_16BitOffsetsAndTransparentRuns_DecodesPixels', () => {
    // Arrange
    const pck = new Uint8Array([1, 254, 2, 7, 8, 255, 0, 9, 255]);
    const tab = new Uint8Array([0, 0, 6, 0]);
    // Act
    const sprites = decodePck(pck, tab);
    // Assert
    expect(sprites).toHaveLength(2);
    expect([...sprites[0].slice(32, 37)]).toEqual([0, 0, 7, 8, 0]);
    expect(sprites[1][0]).toBe(9);
  });

  it('Pck_32BitOffsets_DecodesSeparateFrames', () => {
    // Arrange
    const pck = new Uint8Array([0, 4, 255, 0, 5, 255]);
    const tab = new Uint8Array([0, 0, 0, 0, 3, 0, 0, 0]);
    // Act
    const sprites = decodePck(pck, tab);
    // Assert
    expect(sprites.map((sprite) => sprite[0])).toEqual([4, 5]);
  });

  it('Palette_BattlescapeData_ConvertsColorsAndCorrectsGrayscale', () => {
    // Arrange
    const bytes = new Uint8Array(3870);
    bytes.set([63, 32, 1], 4 * 774 + 3);
    // Act
    const palette = decodeUfoPalette(bytes);
    // Assert
    expect([...palette.slice(4, 8)]).toEqual([252, 128, 4, 255]);
    expect(palette[3]).toBe(0);
    expect([...palette.slice(240 * 4, 241 * 4)]).toEqual([140, 152, 148, 255]);
    expect([...palette.slice(255 * 4)]).toEqual([3, 3, 6, 255]);
  });

  it('Formats_TruncatedInput_RejectsWithUsefulErrors', () => {
    // Arrange
    const invalidMap = new Uint8Array([2, 3, 1]);
    const invalidMcd = new Uint8Array(61);
    const invalidPck = new Uint8Array([0, 254]);
    // Act
    const readMap = () => decodeMap(invalidMap);
    const readMcd = () => decodeMcd(invalidMcd);
    const readPck = () => decodePck(invalidPck, new Uint8Array([0, 0]));
    // Assert
    expect(readMap).toThrow(/MAP/);
    expect(readMcd).toThrow(/MCD/);
    expect(readPck).toThrow(/Truncated/);
    expect(() => decodeUfoPalette(new Uint8Array(10))).toThrow(/palette/);
  });
});
