let installation;
let catalog;

/** Uses the installation and catalog snapshots prepared by bootstrap. */
export function initialize(snapshot, fragments) {
  installation = snapshot;
  catalog = fragments;
}

export function getGame() {
  return installation.game;
}

export function listFragments() {
  requireInstallation();

  return catalog;
}

/** Returns a plain manifest; failures carry code and, when relevant, fragmentStatus. */
export function getFragment(id) {
  requireInstallation();
  const fragment = catalog.find((item) => item.id === id);
  if (!fragment) {
    throw createError(
      'FRAGMENT_NOT_FOUND',
      'This fragment is not in the configured installation.',
    );
  }

  if (fragment.status !== 'available') {
    throw createError('FRAGMENT_UNAVAILABLE', fragment.message, {
      fragmentStatus: fragment.status,
    });
  }

  const asset = (relative) => installation.files.get(relative.toUpperCase()).id;

  return {
    id: fragment.id,
    name: fragment.name,
    map: asset(`MAPS/${fragment.id}.MAP`),
    routes: installation.files.get(`ROUTES/${fragment.id}.RMP`)?.id ?? null,
    terrainSets: ['BLANKS', ...fragment.terrains].map((name) => ({
      name,
      mcd: asset(`TERRAIN/${name}.MCD`),
      pck: asset(`TERRAIN/${name}.PCK`),
      tab: asset(`TERRAIN/${name}.TAB`),
    })),
    palette: asset('GEODATA/PALETTES.DAT'),
  };
}

function requireInstallation() {
  if (installation.game.status !== 'ready') {
    throw createError('INSTALLATION_UNAVAILABLE', installation.game.message);
  }
}

function createError(code, message, details = {}) {
  return Object.assign(new Error(message), { code, ...details });
}
