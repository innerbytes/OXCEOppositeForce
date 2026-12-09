import { expect, it } from 'vitest';
import { createRouteModel } from './routes.js';
import { createRouteRecords } from '../../tests/fixtures/ufo.js';

const dimensions = { width: 3, height: 2, levels: 2 };

it('Routes_CoincidentNodes_PreservesIdsGroupsByTileAndUsesAnySpawnEligibility', () => {
  // Arrange
  const records = createRouteRecords();
  const before = structuredClone(records);
  // Act
  const model = createRouteModel(records, dimensions);
  // Assert
  expect(model.nodes.map(({ id, z }) => [id, z])).toEqual([
    [0, 0],
    [1, 0],
    [2, 0],
    [3, 1],
    [4, 1],
  ]);
  expect(model.nodeTiles['1,0,0']).toMatchObject({
    hasSpawn: true,
    nodes: [{ id: 0 }, { id: 1 }, { id: 2 }],
  });
  expect(model.nodeTiles['1,0,1']).toMatchObject({
    hasSpawn: false,
    nodes: [{ id: 3 }, { id: 4 }],
  });
  expect(model.routeDiagnostics).toEqual([]);
  expect(records).toEqual(before);
  expect(() => {
    model.nodes[0].spawnPriority = 0;
  }).toThrow(TypeError);
  expect(() => model.nodeTiles['1,0,0'].nodes.pop()).toThrow(TypeError);
});

it('Routes_OxceProperties_InterpretsBitsNumericPrioritiesAndBaseAttackTarget', () => {
  // Arrange
  const records = createRouteRecords();
  records[0] = {
    ...records[0],
    type: 143,
    rank: 8,
    patrolPriority: 255,
    spawnPriority: 255,
  };
  records[1].type = 4;
  // Act
  const { nodes } = createRouteModel(records, dimensions);
  // Assert
  expect(nodes[0]).toMatchObject({
    rankName: 'Miscellaneous 2',
    patrolPriority: 255,
    spawnPriority: 255,
    baseAttackTarget: true,
    flags: { flyingOnly: true, smallOnly: true, dangerous: true, unknown: 136 },
  });
  expect(nodes[1]).toMatchObject({
    hasSpawn: false,
    flags: { smallOnly: false, dangerous: true },
  });
});

it.each([
  'Scout / civilian',
  'XCOM',
  'Soldier',
  'Navigator',
  'Leader',
  'Engineer',
  'Miscellaneous 1',
  'Medic',
  'Miscellaneous 2',
  'Unknown',
])('Routes_Rank_%s_PreservesRawValue', (name) => {
  // Arrange
  const names = [
    'Scout / civilian',
    'XCOM',
    'Soldier',
    'Navigator',
    'Leader',
    'Engineer',
    'Miscellaneous 1',
    'Medic',
    'Miscellaneous 2',
    'Unknown',
  ];
  const rank = names.indexOf(name) === 9 ? 255 : names.indexOf(name);
  const records = createRouteRecords();
  records[0].rank = rank;
  // Act
  const { nodes } = createRouteModel(records, dimensions);
  // Assert
  expect(nodes[0]).toMatchObject({ rank, rankName: name });
});

it('Routes_InvalidPositionsAndConnections_PreservesRecordIdsWithoutIndexingInvalidNodes', () => {
  // Arrange
  const records = createRouteRecords();
  records[1].x = 3;
  records[0].links[0].target = 1;
  records[2].links[0].target = 99;
  // Act
  const model = createRouteModel(records, dimensions, ['Source warning.']);
  // Assert
  expect(model.nodes[1]).toMatchObject({ id: 1, valid: false });
  expect(model.nodeTiles['1,0,0'].nodes.map((node) => node.id)).toEqual([0, 2]);
  expect(model.nodes[0].links[0]).toMatchObject({ kind: 'invalid', target: 1 });
  expect(model.nodes[2].links[0]).toMatchObject({
    kind: 'invalid',
    target: 99,
  });
  expect(model.routeDiagnostics).toHaveLength(4);
  expect(model.routeDiagnostics[0]).toBe('Source warning.');
});

it('Routes_LinkSentinels_DistinguishesNodeZeroDirectionalExitsAndUnused', () => {
  // Arrange
  const records = createRouteRecords();
  records[1].links[0].target = 255;
  // Act
  const { nodes } = createRouteModel(records, dimensions);
  // Assert
  expect(nodes[0].links).toEqual([
    { slot: 0, target: 0, kind: 'node' },
    { slot: 1, target: 251, kind: 'exit', direction: 'West' },
    { slot: 2, target: 252, kind: 'exit', direction: 'South' },
    { slot: 3, target: 253, kind: 'exit', direction: 'East' },
    { slot: 4, target: 254, kind: 'exit', direction: 'North' },
  ]);
  expect(nodes[1].links[0]).toEqual({ slot: 0, target: 255, kind: 'unused' });
});
