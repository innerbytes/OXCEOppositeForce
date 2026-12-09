/** Decodes RMP records without interpreting node properties or file-level coordinates. */
export function decodeRmp(buffer) {
  const bytes = new Uint8Array(
    buffer.buffer ?? buffer,
    buffer.byteOffset ?? 0,
    buffer.byteLength,
  );
  if (bytes.length % 24) {
    throw new Error('Invalid RMP length: expected complete 24-byte records.');
  }

  return Array.from({ length: bytes.length / 24 }, (_, id) => {
    const record = bytes.subarray(id * 24, (id + 1) * 24);

    return {
      id,
      x: record[1],
      y: record[0],
      fileLevel: record[2],
      unused: record[3],
      links: Array.from({ length: 5 }, (_, slot) => ({
        target: record[4 + slot * 3],
        unused: [record[5 + slot * 3], record[6 + slot * 3]],
      })),
      type: record[19],
      rank: record[20],
      patrolPriority: record[21],
      reserved: record[22],
      spawnPriority: record[23],
    };
  });
}
