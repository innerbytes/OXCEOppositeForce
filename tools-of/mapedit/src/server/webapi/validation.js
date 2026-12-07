const idRules = {
  fragment: { pattern: /^[A-Z0-9_]+$/, code: 'INVALID_FRAGMENT_ID' },
  asset: { pattern: /^[A-Za-z0-9_-]+$/, code: 'INVALID_ASSET_ID' },
};

export function validateId(id, kind) {
  const { pattern, code } = idRules[kind];
  if (typeof id !== 'string' || !pattern.test(id)) {
    throw Object.assign(new Error(`Invalid ${kind} ID.`), { code });
  }

  return id;
}
