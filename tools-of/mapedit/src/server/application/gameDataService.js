import { realpath } from 'node:fs/promises';
import { discoverInstallation } from './installationService.js';
import { buildCatalog } from './catalogService.js';
import { isInside } from './pathsService.js';

/** Loads the process's installation snapshot during bootstrap, before serving requests. */
export async function initialize({ configurationFile }) {
  const discovered = await discoverInstallation(configurationFile);
  const fragments =
    discovered.game.status === 'ready' ? await buildCatalog(discovered) : [];
  installation = discovered;
  catalog = fragments;
}

export function getGame() {
  return installation.game;
}

export function listFragments() {
  requireInstallation();
  return { game: installation.game.id, fragments: catalog };
}

/** Returns a plain manifest; failures carry code and, when relevant, fragmentStatus. */
export function getFragment(id) {
  requireInstallation();
  const fragment = catalog.find((item) => item.id === id);
  if (!fragment)
    throw createError(
      'FRAGMENT_NOT_FOUND',
      'This fragment is not in the configured installation.',
    );
  if (fragment.status !== 'available')
    throw createError('FRAGMENT_UNAVAILABLE', fragment.message, {
      fragmentStatus: fragment.status,
    });
  const asset = (relative) => installation.files.get(relative.toUpperCase()).id;
  return {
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
  };
}

/** Resolves a registered asset to { filename }; HTTP transmission belongs to Web API. */
export async function getAsset(id) {
  requireInstallation();
  const asset = installation.assets.get(id);
  if (!asset) throw createError('ASSET_NOT_FOUND', 'Unknown game asset.');
  const filename = await realpath(asset.filename);
  if (!isInside(installation.root, filename))
    throw createError(
      'ASSET_FORBIDDEN',
      'The asset is outside the configured game directory.',
    );
  return { filename };
}

function requireInstallation() {
  if (installation.game.status !== 'ready')
    throw createError('INSTALLATION_UNAVAILABLE', installation.game.message);
}

function createError(code, message, details = {}) {
  return Object.assign(new Error(message), { code, ...details });
}

let installation;
let catalog;
