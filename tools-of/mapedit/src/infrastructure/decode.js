const grayscale = [
  [140, 152, 148],
  [132, 136, 140],
  [116, 124, 132],
  [108, 116, 124],
  [92, 104, 108],
  [84, 92, 100],
  [76, 80, 92],
  [56, 68, 84],
  [48, 56, 68],
  [40, 48, 56],
  [32, 36, 48],
  [24, 28, 32],
  [16, 20, 24],
  [8, 12, 16],
  [3, 4, 8],
  [3, 3, 6],
];

/** Decodes an original MAP into ground-first cells; each cell has four terrain IDs. */
export function decodeMap(buffer) {
  const bytes = asBytes(buffer);
  const [height, width, levels] = bytes;
  if (
    !width ||
    !height ||
    !levels ||
    bytes.length !== 3 + width * height * levels * 4
  ) {
    throw new Error('Invalid MAP dimensions or length.');
  }

  const tiles = new Uint8Array(bytes.length - 3);
  const layerSize = width * height * 4;
  for (let z = 0; z < levels; z++) {
    tiles.set(
      bytes.subarray(
        3 + (levels - 1 - z) * layerSize,
        3 + (levels - z) * layerSize,
      ),
      z * layerSize,
    );
  }

  return { width, height, levels, tiles };
}

/** Decodes fixed 62-byte MCD records without interpreting domain references. */
export function decodeMcd(buffer) {
  const bytes = asBytes(buffer);
  if (!bytes.length || bytes.length % 62) {
    throw new Error('Invalid MCD record length.');
  }

  const records = [];
  for (let offset = 0; offset < bytes.length; offset += 62) {
    records.push({
      frames: Array.from(bytes.subarray(offset, offset + 8)),
      ufoDoor: bytes[offset + 30] !== 0,
      bigWall: bytes[offset + 33],
      terrainLevel:
        bytes[offset + 48] > 127
          ? bytes[offset + 48] - 256
          : bytes[offset + 48],
      yOffset: bytes[offset + 49],
      partType: bytes[offset + 53],
    });
  }

  return records;
}

/** Returns indexed 32×40 sprites from PCK/TAB (16-bit or 32-bit byte offsets). */
export function decodePck(pckBuffer, tabBuffer) {
  const pck = asBytes(pckBuffer);
  const tab = asBytes(tabBuffer);
  if (tab.length < 2 || tab.length % 2) {
    throw new Error('Invalid TAB length.');
  }

  const view = new DataView(tab.buffer, tab.byteOffset, tab.byteLength);
  const entrySize = tab.length >= 4 && view.getUint32(0, true) === 0 ? 4 : 2;
  if (tab.length % entrySize) {
    throw new Error('Invalid TAB offsets.');
  }

  const offsets = Array.from({ length: tab.length / entrySize }, (_, index) =>
    entrySize === 4
      ? view.getUint32(index * 4, true)
      : view.getUint16(index * 2, true),
  );

  return offsets.map((start, frame) => {
    const end = offsets[frame + 1] ?? pck.length;
    if (start >= pck.length || end < start || end > pck.length) {
      throw new Error(`Invalid PCK offset for frame ${frame}.`);
    }

    const pixels = new Uint8Array(32 * 40);
    if (pck[start] === 255) {
      return pixels;
    }

    let destination = pck[start] * 32;
    let terminated = false;
    for (let source = start + 1; source < end; source++) {
      const value = pck[source];
      if (value === 255) {
        terminated = true;
        break;
      }

      if (value === 254) {
        if (++source >= end) {
          throw new Error(`Truncated PCK run in frame ${frame}.`);
        }

        destination += pck[source];
      } else {
        if (destination >= pixels.length) {
          throw new Error(`PCK frame ${frame} exceeds 32×40 pixels.`);
        }

        pixels[destination++] = value;
      }
    }

    if (!terminated) {
      throw new Error(`Missing PCK terminator in frame ${frame}.`);
    }

    return pixels;
  });
}

/** Reads UFO's fifth palette and the in-game Battlescape grayscale correction. */
export function decodeUfoPalette(buffer) {
  const bytes = asBytes(buffer);
  const start = 4 * (768 + 6);
  if (bytes.length < start + 768) {
    throw new Error('Missing UFO Battlescape palette.');
  }

  const colors = new Uint8Array(256 * 4);
  for (let index = 0; index < 256; index++) {
    colors[index * 4] = bytes[start + index * 3] * 4;
    colors[index * 4 + 1] = bytes[start + index * 3 + 1] * 4;
    colors[index * 4 + 2] = bytes[start + index * 3 + 2] * 4;
    colors[index * 4 + 3] = index === 0 ? 0 : 255;
  }

  grayscale.forEach((color, index) =>
    colors.set([...color, 255], (240 + index) * 4),
  );

  return colors;
}

function asBytes(buffer) {
  return buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
}
