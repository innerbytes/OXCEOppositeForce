import { Router } from 'express';

export function createCatalogController(service) {
  const router = Router();
  router.get('/', listFragments);
  return router;

  /**
   * GET /api/v1/catalog — lists discovered fragments and their preview availability.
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
   * // GET /api/v1/catalog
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
}
