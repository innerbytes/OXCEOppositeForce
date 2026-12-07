import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export async function buildCatalog(installation) {
  if (installation.game.status !== 'ready') {
    return [];
  }

  const definitions = JSON.parse(
    await readFile(
      fileURLToPath(new URL('../data/ufo-catalog.json', import.meta.url)),
      'utf8',
    ),
  );
  const known = new Map(
    definitions.flatMap((entry) => entry.fragments.map((id) => [id, entry])),
  );
  const fragments = [];
  for (const [relative, asset] of installation.files) {
    if (!relative.startsWith('MAPS/') || !relative.endsWith('.MAP')) {
      continue;
    }

    const id = path.basename(relative, '.MAP');
    const definition = known.get(id);
    const fragment = {
      id,
      name: id,
      group: definition?.group || 'Other files',
      category: definition?.category || 'Uncatalogued',
      terrains: definition?.terrains || [],
      status: definition ? 'available' : 'uncatalogued',
      message: definition
        ? ''
        : 'No verified terrain-set mapping is available for this MAP file.',
    };
    try {
      const bytes = await readFile(asset.filename);
      const [height, width, levels] = bytes;
      if (
        !width ||
        !height ||
        !levels ||
        bytes.length !== 3 + width * height * levels * 4
      ) {
        throw new Error('The MAP header or file length is invalid.');
      }

      fragment.dimensions = { width, height, levels };
      if (definition) {
        const required = [
          'GEODATA/PALETTES.DAT',
          ...['BLANKS', ...definition.terrains].flatMap((name) =>
            ['MCD', 'PCK', 'TAB'].map(
              (extension) => `TERRAIN/${name}.${extension}`,
            ),
          ),
        ];
        const missing = required.filter(
          (name) => !installation.files.has(name),
        );
        if (missing.length) {
          fragment.status = 'missing-assets';
          fragment.message = `Missing resources: ${missing.join(', ')}.`;
        }
      }
    } catch (error) {
      fragment.status = 'malformed-map';
      fragment.message = error.message;
    }

    fragments.push(fragment);
  }

  return fragments.sort(
    (left, right) =>
      left.group.localeCompare(right.group) ||
      left.category.localeCompare(right.category) ||
      left.id.localeCompare(right.id, undefined, { numeric: true }),
  );
}
