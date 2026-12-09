const rankNames = [
  'Scout / civilian',
  'XCOM',
  'Soldier',
  'Navigator',
  'Leader',
  'Engineer',
  'Miscellaneous 1',
  'Medic',
  'Miscellaneous 2',
];
const exits = { 251: 'West', 252: 'South', 253: 'East', 254: 'North' };

/** Interprets OXCE route properties, retaining record IDs even when positions are invalid. */
export function createRouteModel(records, dimensions, diagnostics = []) {
  const warnings = [...diagnostics];
  const nodes = records.map((record) => {
    const z = dimensions.levels - 1 - record.fileLevel;
    const valid =
      record.x >= 0 &&
      record.x < dimensions.width &&
      record.y >= 0 &&
      record.y < dimensions.height &&
      z >= 0 &&
      z < dimensions.levels;
    if (!valid) {
      warnings.push(
        `Node ${record.id} is outside the map bounds and is not displayed.`,
      );
    }

    return {
      id: record.id,
      x: record.x,
      y: record.y,
      z,
      valid,
      type: record.type,
      rank: record.rank,
      rankName: rankNames[record.rank] ?? 'Unknown',
      patrolPriority: record.patrolPriority,
      spawnPriority: record.spawnPriority,
      hasSpawn: record.spawnPriority > 0,
      reserved: record.reserved,
      baseAttackTarget: record.reserved === 5,
      flags: Object.freeze({
        flyingOnly: Boolean(record.type & 1),
        smallOnly: Boolean(record.type & 2),
        dangerous: Boolean(record.type & 4),
        unknown: record.type & ~7,
      }),
    };
  });
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const nodeTiles = {};
  for (const [index, node] of nodes.entries()) {
    node.links = Object.freeze(
      records[index].links.map((link, slot) => {
        const { target } = link;
        if (target === 255) {
          return Object.freeze({ slot, target, kind: 'unused' });
        }

        if (exits[target]) {
          return Object.freeze({
            slot,
            target,
            kind: 'exit',
            direction: exits[target],
          });
        }

        const destination = byId.get(target);
        const kind = destination?.valid ? 'node' : 'invalid';
        if (node.valid && kind === 'invalid') {
          warnings.push(
            `Node ${node.id}, connection ${slot + 1}: node ${target} ${destination ? 'is outside the map bounds' : 'does not exist'}.`,
          );
        }

        return Object.freeze({ slot, target, kind });
      }),
    );
    Object.freeze(node);
    if (!node.valid) {
      continue;
    }

    const key = `${node.x},${node.y},${node.z}`;
    const group = (nodeTiles[key] ??= { nodes: [], hasSpawn: false });
    group.nodes.push(node);
    group.hasSpawn ||= node.hasSpawn;
  }

  for (const group of Object.values(nodeTiles)) {
    Object.freeze(group.nodes);
    Object.freeze(group);
  }

  return {
    nodes: Object.freeze(nodes),
    nodeTiles: Object.freeze(nodeTiles),
    routeDiagnostics: Object.freeze(warnings),
  };
}
