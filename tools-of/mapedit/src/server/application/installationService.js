import { readFile, readdir, realpath, stat } from 'node:fs/promises';
import path from 'node:path';
import { parse } from 'yaml';
import { isInside } from './pathsService.js';

export async function discoverInstallation(configurationFile) {
  const result = {
    game: {
      id: null,
      name: 'No installation',
      status: 'configuration-error',
      message: '',
    },
    files: new Map(),
    assets: new Map(),
    root: null,
  };
  try {
    const configuration = parse(await readFile(configurationFile, 'utf8'));
    if (typeof configuration?.XCOM !== 'string' || !configuration.XCOM.trim()) {
      throw new Error('Set XCOM to your game directory in paths.yml.');
    }

    result.root = await realpath(
      path.resolve(path.dirname(configurationFile), configuration.XCOM),
    );
    const directories = await readdir(result.root, { withFileTypes: true });
    for (const folder of directories) {
      const directory = folder.name.toUpperCase();
      if (
        !['MAPS', 'ROUTES', 'TERRAIN', 'GEODATA', 'UFOGRAPH'].includes(
          directory,
        ) ||
        !folder.isDirectory()
      ) {
        continue;
      }

      for (const file of await readdir(path.join(result.root, folder.name), {
        withFileTypes: true,
      })) {
        if (!file.isFile()) {
          continue;
        }

        const relative = `${directory}/${file.name.toUpperCase()}`;
        if (
          !/\.(MAP|MCD|PCK|TAB)$/.test(relative) &&
          !/^ROUTES\/[^/]+\.RMP$/.test(relative) &&
          relative !== 'GEODATA/PALETTES.DAT'
        ) {
          continue;
        }

        const filename = path.join(result.root, folder.name, file.name);
        const resolved = await realpath(filename);
        if (!isInside(result.root, resolved)) {
          continue;
        }

        if (result.files.has(relative)) {
          throw new Error(`Ambiguous game filename: ${relative}.`);
        }

        const id = Buffer.from(relative).toString('base64url');
        const asset = { id, filename: resolved };
        result.files.set(relative, asset);
        result.assets.set(id, asset);
      }
    }

    const palette = result.files.get('GEODATA/PALETTES.DAT');
    if (
      !palette ||
      (await stat(palette.filename)).size !== 3870 ||
      !result.files.has('MAPS/UFO1A.MAP')
    ) {
      result.game = {
        id: null,
        name: 'Unsupported installation',
        status: 'unsupported',
        message:
          'This version supports the original UFO: Enemy Unknown / X-COM: UFO Defense data. TFTD and other games are not supported yet.',
      };

      return result;
    }

    result.game = {
      id: 'ufo',
      name: 'UFO: Enemy Unknown',
      status: 'ready',
      message: 'Original UFO game data',
      folder: path.basename(result.root),
      path: result.root,
    };
  } catch (error) {
    result.game.message =
      error.code === 'ENOENT'
        ? 'Cannot find paths.yml or the configured game directory. Copy paths.example.yml to paths.yml, set XCOM, and restart the server.'
        : `Unable to configure game data: ${error.message}`;
  }

  return result;
}
