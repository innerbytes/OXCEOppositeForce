import { Router } from 'express';
import { validateId } from './validation.js';

export function createAssetsController(service) {
  const router = Router();
  router.get('/:id', getAsset);

  return router;

  /**
   * GET /api/v1/assets/:id — streams an original binary asset from the installation.
   * Input: an opaque, server-issued asset ID from a fragment manifest, consisting of
   * letters, digits, underscores, or hyphens. No filesystem paths, query parameters,
   * or request body are consumed.
   * Output: normally 200 application/octet-stream with the original bytes and
   * Cache-Control: private, max-age=0, must-revalidate. Express also handles standard
   * conditional and range responses. The body is binary, not a JSON wrapper.
   * Errors use JSON { error: { code, message } } before transmission starts:
   * 400 INVALID_ASSET_ID, 404 ASSET_NOT_FOUND, 403 ASSET_FORBIDDEN,
   * 503 INSTALLATION_UNAVAILABLE, or REQUEST_FAILED (404 for a missing file,
   * 500 for an unexpected failure). Errors after headers are sent are delegated.
   *
   * @param {object} request - Express request containing the registered asset ID.
   * @param {object} request.params - Matched route parameters.
   * @param {string} request.params.id - Opaque asset ID from the fragment manifest.
   * @param {object} response - Express response receiving the binary stream.
   * @param {Function} next - Forwards file-transmission errors to shared middleware.
   * @returns {Promise<void>} Starts file transmission; completion is handled by Express.
   * @example
   * // GET /api/v1/assets/TUFQUy9VRk8xQS5NQVA
   * // 200 application/octet-stream
   * // Cache-Control: private, max-age=0, must-revalidate
   * // Body: original UFO1A.MAP binary bytes.
   * @example
   * // GET /api/v1/assets/not-registered
   * // 404 application/json
   * { "error": { "code": "ASSET_NOT_FOUND", "message": "Unknown game asset." } }
   */
  async function getAsset(request, response, next) {
    const id = validateId(request.params.id, 'asset');
    const { filename } = await service.getAsset(id);
    response.type('application/octet-stream');
    response.set('Cache-Control', 'private, max-age=0, must-revalidate');
    response.sendFile(filename, (error) => {
      if (error) {
        next(error);
      }
    });
  }
}
