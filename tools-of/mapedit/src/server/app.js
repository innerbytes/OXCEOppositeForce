import express from 'express';
import { readFile, readdir, realpath, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

/** Creates the local read-only API. Configuration errors are reported through /game. */
export async function createServerApp({
  configurationFile = path.resolve('paths.yml'),
  distDirectory = path.resolve('dist'),
} = {}) {
  const app = express();
  const installation = await discoverInstallation(configurationFile);
  const catalog =
    installation.game.status === 'ready'
      ? await buildCatalog(installation)
      : [];

  app.disable('x-powered-by');
  app.get('/api/v1/game', (_request, response) =>
    response.json(installation.game),
  );
  app.get('/api/v1/catalog', (_request, response) => {
    requireInstallation(installation);
    response.json({ game: installation.game.id, fragments: catalog });
  });
  app.get('/api/v1/fragments/:id', (request, response) => {
    requireInstallation(installation);
    const fragment = catalog.find((item) => item.id === request.params.id);
    if (!fragment)
      throw createError(
        404,
        'FRAGMENT_NOT_FOUND',
        'This fragment is not in the configured installation.',
      );
    if (fragment.status !== 'available')
      throw createError(
        fragment.status === 'uncatalogued' ? 409 : 422,
        'FRAGMENT_UNAVAILABLE',
        fragment.message,
      );
    const asset = (relative) =>
      installation.files.get(relative.toUpperCase()).id;
    response.json({
      id: fragment.id,
      name: fragment.name,
      map: asset(`MAPS/${fragment.id}.MAP`),
      terrainSets: ['BLANKS', ...fragment.terrains].map((name) => ({
        name,
        mcd: asset(`TERRAIN/${name}.MCD`),
        pck: asset(`TERRAIN/${name}.PCK`),
        tab: asset(`TERRAIN/${name}.TAB`),
      })),
      palette: asset('GEODATA/PALETTES.DAT'),
      cursor: {
        pck: asset('UFOGRAPH/CURSOR.PCK'),
        tab: asset('UFOGRAPH/CURSOR.TAB'),
      },
    });
  });
  app.get('/api/v1/assets/:id', async (request, response) => {
    requireInstallation(installation);
    const asset = installation.assets.get(request.params.id);
    if (!asset)
      throw createError(404, 'ASSET_NOT_FOUND', 'Unknown game asset.');
    const resolved = await realpath(asset.filename);
    if (!isInside(installation.root, resolved))
      throw createError(
        403,
        'ASSET_FORBIDDEN',
        'The asset is outside the configured game directory.',
      );
    response.type('application/octet-stream');
    response.set('Cache-Control', 'private, max-age=0, must-revalidate');
    response.sendFile(resolved);
  });
  app.use('/api', (_request, _response, next) =>
    next(createError(404, 'ENDPOINT_NOT_FOUND', 'Unknown API endpoint.')),
  );
  app.use(express.static(distDirectory, { dotfiles: 'deny' }));
  app.use((_request, response) =>
    response.status(404).json({
      error: {
        code: 'NOT_FOUND',
        message: 'Page not found. Run pnpm build before pnpm start.',
      },
    }),
  );
  app.use((error, _request, response, _next) => {
    const status = error.status || (error.code === 'ENOENT' ? 404 : 500);
    if (status === 500) console.error(error);
    response.status(status).json({
      error: {
        code: error.apiCode || 'REQUEST_FAILED',
        message:
          status === 500
            ? 'Unable to read game data. Check the server output.'
            : error.message,
      },
    });
  });
  return app;
}

async function discoverInstallation(configurationFile) {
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
    if (typeof configuration?.XCOM !== 'string' || !configuration.XCOM.trim())
      throw new Error('Set XCOM to your game directory in paths.yml.');
    result.root = await realpath(
      path.resolve(path.dirname(configurationFile), configuration.XCOM),
    );
    const directories = await readdir(result.root, { withFileTypes: true });
    for (const folder of directories) {
      const directory = folder.name.toUpperCase();
      if (
        !['MAPS', 'TERRAIN', 'GEODATA', 'UFOGRAPH'].includes(directory) ||
        !folder.isDirectory()
      )
        continue;
      for (const file of await readdir(path.join(result.root, folder.name), {
        withFileTypes: true,
      })) {
        if (!file.isFile()) continue;
        const relative = `${directory}/${file.name.toUpperCase()}`;
        if (
          !/\.(MAP|MCD|PCK|TAB)$/.test(relative) &&
          relative !== 'GEODATA/PALETTES.DAT'
        )
          continue;
        const filename = path.join(result.root, folder.name, file.name);
        const resolved = await realpath(filename);
        if (!isInside(result.root, resolved)) continue;
        if (result.files.has(relative))
          throw new Error(`Ambiguous game filename: ${relative}.`);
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
    };
  } catch (error) {
    result.game.message =
      error.code === 'ENOENT'
        ? 'Cannot find paths.yml or the configured game directory. Copy paths.example.yml to paths.yml, set XCOM, and restart the server.'
        : `Unable to configure game data: ${error.message}`;
  }
  return result;
}

async function buildCatalog(installation) {
  const definitions = JSON.parse(
    await readFile(
      fileURLToPath(new URL('./data/ufo-catalog.json', import.meta.url)),
      'utf8',
    ),
  );
  const known = new Map(
    definitions.flatMap((entry) => entry.fragments.map((id) => [id, entry])),
  );
  const fragments = [];
  for (const [relative, asset] of installation.files) {
    if (!relative.startsWith('MAPS/') || !relative.endsWith('.MAP')) continue;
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
      )
        throw new Error('The MAP header or file length is invalid.');
      fragment.dimensions = { width, height, levels };
      if (definition) {
        const required = [
          'GEODATA/PALETTES.DAT',
          'UFOGRAPH/CURSOR.PCK',
          'UFOGRAPH/CURSOR.TAB',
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

function requireInstallation(installation) {
  if (installation.game.status !== 'ready')
    throw createError(
      503,
      'INSTALLATION_UNAVAILABLE',
      installation.game.message,
    );
}

function createError(status, code, message) {
  return Object.assign(new Error(message), { status, apiCode: code });
}

function isInside(root, filename) {
  const relative = path.relative(root, filename);
  return (
    relative !== '' &&
    relative !== '..' &&
    !relative.startsWith(`..${path.sep}`) &&
    !path.isAbsolute(relative)
  );
}
