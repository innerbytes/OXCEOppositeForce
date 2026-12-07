import { Router } from 'express';
import { validateId } from './validation.js';

export function createFragmentsController(service) {
  const router = Router();
  router.get('/:id', getFragment);
  return router;

  /**
   * GET /api/v1/fragments/:id — returns the assets needed to load one fragment.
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
   * // GET /api/v1/fragments/UFO1A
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
   * // GET /api/v1/fragments/ufo1a
   * // 400 application/json
   * { "error": { "code": "INVALID_FRAGMENT_ID", "message": "Invalid fragment ID." } }
   */
  async function getFragment(request, response) {
    const id = validateId(request.params.id, 'fragment');
    response.json(await service.getFragment(id));
  }
}
