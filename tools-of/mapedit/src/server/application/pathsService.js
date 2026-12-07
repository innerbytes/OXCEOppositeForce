import path from 'node:path';

export function isInside(root, filename) {
  const relative = path.relative(root, filename);

  return (
    relative !== '' &&
    relative !== '..' &&
    !relative.startsWith(`..${path.sep}`) &&
    !path.isAbsolute(relative)
  );
}
