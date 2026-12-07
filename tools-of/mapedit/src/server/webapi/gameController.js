import { Router } from 'express';
import { validateId } from './validation.js';

export function createGameController(service) {
  const router = Router();
  router.get('/', getGame);
  router.get('/catalog', listFragments);
  router.get('/fragments/:id', getFragment);

  return router;

  /**
   * GET /api/v1/game — returns the configured installation's identity and status.
   * Input: no path parameters, query parameters, or request body.
   * Output: 200 JSON with id (string or null), name, status, message, and an
   * optional folder basename. Status is ready, configuration-error, or unsupported;
   * configuration and support problems are reported in this body with HTTP 200.
   * Unexpected failures use 500 JSON { error: { code, message } }.
   *
   * @param {object} _request - Express request; no input is consumed.
   * @param {object} response - Express response receiving the installation JSON.
   * @returns {Promise<void>} Writes the HTTP response rather than returning data.
   * @example
   * // GET /api/v1/game
   * // 200 application/json
   * {
   *   "id": "ufo",
   *   "name": "UFO: Enemy Unknown",
   *   "status": "ready",
   *   "message": "Original UFO game data",
   *   "folder": "UFO"
   * }
   */
  async function getGame(_request, response) {
    response.json(await service.getGame());
  }

  /**
   * GET /api/v1/game/catalog — lists discovered fragments and their preview availability.
   * Input: no path parameters, query parameters, or request body.
   * Output: 200 JSON { game, fragments }. Each fragment contains id, name, group,
   * category, ordered terrains, status, message, and dimensions when its MAP is valid.
   * Status is available, uncatalogued, missing-assets, or malformed-map; unavailable
   * fragments remain in the API catalog even when the UI hides them.
   * Errors use JSON { error: { code, message } }: 503 INSTALLATION_UNAVAILABLE
   * for an unconfigured or unsupported game; 500 REQUEST_FAILED for unexpected failures.
   *
   * @param {object} _request - Express request; no input is consumed.
   * @param {object} response - Express response receiving the catalog JSON.
   * @returns {Promise<void>} Writes the HTTP response rather than returning data.
   * @example
   * // GET /api/v1/game/catalog
   * // 200 application/json (example installation containing one fragment)
   * {
   *   "game": "ufo",
   *   "fragments": [{
   *     "id": "UFO1A",
   *     "name": "UFO1A",
   *     "group": "Ships",
   *     "category": "UFO",
   *     "terrains": ["UFO1"],
   *     "status": "available",
   *     "message": "",
   *     "dimensions": { "width": 10, "height": 10, "levels": 3 }
   *   }]
   * }
   */
  async function listFragments(_request, response) {
    response.json(await service.listFragments());
  }

  /**
   * GET /api/v1/game/fragments/:id — returns the assets needed to load one fragment.
   * Input: id is a nonempty string of uppercase letters, digits, or underscores;
   * no query parameters or request body are consumed.
   * Output: 200 JSON with id, name, map and palette asset IDs, and ordered terrainSets
   * containing name, mcd, pck, and tab asset IDs. BLANKS is the first terrain set.
   * Retrieve each asset's binary bytes separately through GET /api/v1/assets/:id.
   * Errors use JSON { error: { code, message } }: 400 INVALID_FRAGMENT_ID,
   * 404 FRAGMENT_NOT_FOUND, 409 FRAGMENT_UNAVAILABLE for uncatalogued fragments,
   * 422 FRAGMENT_UNAVAILABLE for missing resources or malformed maps,
   * 503 INSTALLATION_UNAVAILABLE, or 500 REQUEST_FAILED.
   *
   * @param {object} request - Express request containing the fragment ID.
   * @param {object} request.params - Matched route parameters.
   * @param {string} request.params.id - Fragment ID, for example UFO1A or UBASE_03.
   * @param {object} response - Express response receiving the asset manifest JSON.
   * @returns {Promise<void>} Writes the HTTP response rather than returning data.
   * @example
   * // GET /api/v1/game/fragments/UFO1A
   * // 200 application/json
   * {
   *   "id": "UFO1A",
   *   "name": "UFO1A",
   *   "map": "TUFQUy9VRk8xQS5NQVA",
   *   "terrainSets": [{
   *     "name": "BLANKS",
   *     "mcd": "VEVSUkFJTi9CTEFOS1MuTUNE",
   *     "pck": "VEVSUkFJTi9CTEFOS1MuUENL",
   *     "tab": "VEVSUkFJTi9CTEFOS1MuVEFC"
   *   }, {
   *     "name": "UFO1",
   *     "mcd": "VEVSUkFJTi9VRk8xLk1DRA",
   *     "pck": "VEVSUkFJTi9VRk8xLlBDSw",
   *     "tab": "VEVSUkFJTi9VRk8xLlRBQg"
   *   }],
   *   "palette": "R0VPREFUQS9QQUxFVFRFUy5EQVQ"
   * }
   * @example
   * // GET /api/v1/game/fragments/ufo1a
   * // 400 application/json
   * { "error": { "code": "INVALID_FRAGMENT_ID", "message": "Invalid fragment ID." } }
   */
  async function getFragment(request, response) {
    const id = validateId(request.params.id, 'fragment');
    response.json(await service.getFragment(id));
  }
}
