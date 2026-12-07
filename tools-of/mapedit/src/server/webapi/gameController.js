import { Router } from 'express';

export function createGameController(service) {
  const router = Router();
  router.get('/', getGame);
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
}
