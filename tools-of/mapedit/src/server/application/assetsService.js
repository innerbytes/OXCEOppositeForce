import { realpath } from 'node:fs/promises';
import { isInside } from './pathsService.js';

let installation;

/** Uses the installation snapshot discovered by bootstrap for binary asset access. */
export function initialize(snapshot) {
  installation = snapshot;
}

/** Resolves a registered asset to { filename }; HTTP transmission belongs to Web API. */
export async function getAsset(id) {
  requireInstallation();
  const asset = installation.assets.get(id);
  if (!asset) {
    throw createError('ASSET_NOT_FOUND', 'Unknown game asset.');
  }

  const filename = await realpath(asset.filename);
  if (!isInside(installation.root, filename)) {
    throw createError(
      'ASSET_FORBIDDEN',
      'The asset is outside the configured game directory.',
    );
  }

  return { filename };
}

function requireInstallation() {
  if (installation.game.status !== 'ready') {
    throw createError('INSTALLATION_UNAVAILABLE', installation.game.message);
  }
}

function createError(code, message) {
  return Object.assign(new Error(message), { code });
}
