# Server Architecture

## Important constraints

- **These backend rules must be followed in every server change.** The server is separate from the frontend layers and communicates with the frontend over REST.
- Keep business logic in Application. Web API handles request validation and HTTP input/output mapping; bootstrap performs initialization and wiring only.
- Prefer plain exported service functions and ordinary dependency arguments. Use controller factories for wiring and JSDoc where useful at layer boundaries.
- Keep this simple: no formal interfaces, repository layer, decorators, or dependency-injection framework.
- Isolate singleton state in tests with Vitest module resets and fresh dynamic imports; close HTTP servers before resetting modules and keep tests sharing a singleton sequential. Do not add production reset hooks or service factories for test isolation.

## Web API — `src/server/webapi/`

- Contains thin controller modules using Express Router. The API router mounts each controller prefix beneath `/api/v1`; controllers declare HTTP methods and relative paths for named handlers.
- Controllers validate request syntax, call supplied application services, and map results into HTTP responses.
- Shared middleware maps application error codes to HTTP statuses and JSON errors, forwarding errors when headers have already been sent.
- Keeps business decisions, filesystem access, and catalog processing in Application.

### Dependencies

- Application: runtime calls to the supplied service, without importing its implementation.
- Express and its request/response APIs.
- No frontend layers, bootstrap, or direct access to game files or catalog data.

## Application — `src/server/application/`

- Contains services and focused installation, catalog, and path service modules.
- Owns configuration, filesystem access, installation support, catalog rules, manifests, and asset access checks, including directory-boundary protection.
- Uses the catalog metadata in `src/server/data/`.
- Services return ordinary data or promises and throw errors carrying stable codes and relevant plain details. They never accept HTTP request/response objects or choose HTTP statuses.
- `gameDataService` is a singleton module, explicitly initialized by bootstrap before serving requests. Discover installation and build the catalog once at process startup; configuration changes require restarting the server.

### Dependencies

- Its own application modules, Node APIs, YAML, and server data.
- No frontend layers, Web API, Express, or bootstrap.

## Bootstrap — `src/server/*.js`

### `app.js`

- Initializes application services, supplies them to controllers, and mounts the API.
- Configures common middleware, centralized error handling, static serving, and fallback responses only.
- Returns the configured Express application without starting an HTTP listener.

### `index.js`

- Creates the application through `app.js` and starts the HTTP listener on loopback.
- Closes the server on `SIGINT` and `SIGTERM`.

### Dependencies

- Any backend layer, for initialization and wiring only.
- Express and Node APIs for common middleware and startup configuration.
- No frontend layers.
