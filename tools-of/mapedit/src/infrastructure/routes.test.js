import { expect, it } from 'vitest';
import { decodeRmp } from './routes.js';

it('Rmp_RecordFields_PreservesCoordinatesFlagsAndFiveLinkSlots', () => {
  // Arrange
  const bytes = new Uint8Array([
    9, 7, 2, 17, 0, 8, 3, 251, 0, 0, 252, 0, 0, 254, 0, 0, 255, 0, 0, 7, 8, 200,
    5, 255,
  ]);
  const padded = new Uint8Array(28);
  padded.set(bytes, 2);
  // Act
  const nodes = decodeRmp(padded.subarray(2, 26));
  // Assert
  expect(nodes).toEqual([
    {
      id: 0,
      x: 7,
      y: 9,
      fileLevel: 2,
      unused: 17,
      links: [
        { target: 0, unused: [8, 3] },
        { target: 251, unused: [0, 0] },
        { target: 252, unused: [0, 0] },
        { target: 254, unused: [0, 0] },
        { target: 255, unused: [0, 0] },
      ],
      type: 7,
      rank: 8,
      patrolPriority: 200,
      reserved: 5,
      spawnPriority: 255,
    },
  ]);
});

it('Rmp_EmptyAndIncompleteFiles_AcceptsEmptyAndRejectsPartialRecords', () => {
  // Arrange
  const empty = new ArrayBuffer(0);
  const partial = new Uint8Array(25);
  // Act
  const nodes = decodeRmp(empty);
  // Assert
  expect(nodes).toEqual([]);
  expect(() => decodeRmp(partial)).toThrow(/24-byte/);
  expect(decodeRmp(new ArrayBuffer(48)).map((node) => node.id)).toEqual([0, 1]);
});
