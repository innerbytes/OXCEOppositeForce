export function createBinaryFixture() {
  const floor = new Uint8Array(1280);
  for (let y = 24; y < 40; y++) {
    for (let x = 0; x < 32; x++) {
      if (Math.abs(x - 15.5) / 16 + Math.abs(y - 31.5) / 8 <= 1) {
        floor[y * 32 + x] = 1;
      }
    }
  }

  const object = new Uint8Array(1280);
  for (let y = 10; y < 30; y++) {
    for (let x = 10; x < 22; x++) {
      object[y * 32 + x] = 2;
    }
  }

  const alternate = object.map((pixel) => (pixel ? 3 : 0));
  const blankSet = encodeSprites([new Uint8Array(1280), floor]);
  const terrainSet = encodeSprites([floor, object, alternate]);
  const blankMcd = new Uint8Array(124);
  blankMcd.fill(1, 62, 70);
  const terrainMcd = new Uint8Array(124);
  terrainMcd.set([1, 2, 1, 2, 1, 2, 1, 2], 62);
  const palette = new Uint8Array(3870);
  palette.set([20, 30, 40, 50, 25, 10, 63, 10, 10], 4 * 774 + 3);
  const map = new Uint8Array([
    1, 2, 2, 2, 0, 0, 3, 2, 0, 0, 0, 2, 0, 0, 0, 2, 0, 0, 0,
  ]);
  const files = new Map([
    ['MAPS/UFO1A.MAP', map],
    ['ROUTES/UFO1A.RMP', encodeRoutes(createRouteRecords())],
    ['TERRAIN/BLANKS.MCD', blankMcd],
    ['TERRAIN/BLANKS.PCK', blankSet.pck],
    ['TERRAIN/BLANKS.TAB', blankSet.tab],
    ['TERRAIN/UFO1.MCD', terrainMcd],
    ['TERRAIN/UFO1.PCK', terrainSet.pck],
    ['TERRAIN/UFO1.TAB', terrainSet.tab],
    ['GEODATA/PALETTES.DAT', palette],
  ]);

  return { files };
}

export function createDecodedFixture() {
  const pixels = new Uint8Array(1280);
  const record = {
    frames: Array(8).fill(0),
    yOffset: 0,
    terrainLevel: 0,
    ufoDoor: false,
    bigWall: 0,
  };

  return {
    id: 'TEST',
    name: 'TEST',
    map: {
      width: 2,
      height: 1,
      levels: 2,
      tiles: new Uint8Array([2, 0, 0, 0, 3, 0, 0, 0, 2, 0, 0, 3, 2, 0, 0, 0]),
    },
    terrainSets: [
      {
        name: 'BLANKS',
        records: [{ ...record }, { ...record }],
        sprites: [pixels],
      },
      {
        name: 'TEST',
        records: [{ ...record }, { ...record, yOffset: 4 }],
        sprites: [pixels],
      },
    ],
    palette: new Uint8Array(1024),
    routes: createRouteRecords(),
  };
}

export function createRouteRecords() {
  return Array.from({ length: 5 }, (_, id) => ({
    id,
    x: 1,
    y: 0,
    fileLevel: id < 3 ? 1 : 0,
    unused: 0,
    links: [0, 251, 252, 253, 254].map((target) => ({
      target,
      unused: [0, 0],
    })),
    type: id === 0 ? 3 : 0,
    rank: id === 0 ? 4 : 0,
    patrolPriority: 7,
    reserved: id === 0 ? 5 : 0,
    spawnPriority: id === 0 ? 3 : id === 2 ? 1 : 0,
  }));
}

export function encodeRoutes(records) {
  const bytes = new Uint8Array(records.length * 24);
  records.forEach((record, id) => {
    const offset = id * 24;
    bytes.set(
      [record.y, record.x, record.fileLevel, record.unused ?? 0],
      offset,
    );
    record.links.forEach((link, slot) =>
      bytes.set([link.target, ...link.unused], offset + 4 + slot * 3),
    );
    bytes.set(
      [
        record.type,
        record.rank,
        record.patrolPriority,
        record.reserved,
        record.spawnPriority,
      ],
      offset + 19,
    );
  });

  return bytes;
}

function encodeSprites(sprites) {
  const pck = new Uint8Array(sprites.length * 1282);
  const tab = new Uint8Array(sprites.length * 2);
  const view = new DataView(tab.buffer);
  sprites.forEach((pixels, index) => {
    const offset = index * 1282;
    view.setUint16(index * 2, offset, true);
    pck[offset] = 0;
    pck.set(pixels, offset + 1);
    pck[offset + 1281] = 255;
  });

  return { pck, tab };
}
