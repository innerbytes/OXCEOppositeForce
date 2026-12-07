# Server Architecture

## Important constraints

- **These backend rules must be followed in every server change.** The server is separate from the frontend layers and communicates with the frontend over REST.
- Keep business logic in Application. Web API handles request validation and HTTP input/output mapping; bootstrap performs initialization and wiring only.
- Prefer plain exported service functions and ordinary module imports. Controllers export routing objects directly. Use JSDoc where useful at layer boundaries.
- Keep this simple: no formal interfaces, repository layer, decorators, or dependency-injection framework.
- Isolate singleton state in tests with Vitest module resets and fresh dynamic imports; close HTTP servers before resetting modules and keep tests sharing a singleton sequential. Do not add production reset hooks or service factories for test isolation.

## Web API — `src/server/webapi/`

- Contains declarative controller modules using express-zod-api. Each controller default-exports a routing object owning a root path; bootstrap composes and attaches these objects to Express.
- Endpoints declare HTTP methods and compose input/output schemas from reusable types. Handlers receive validated input, call imported application services, and return plain data or promises without using Express request/response APIs.
- Endpoint definitions are created when their module is imported; services are called only when requests arrive, after bootstrap initializes them. Unit tests mock service module functions without adding production initialization or reset hooks.
- Reusable schemas live in `webapi/schemas/`, one module per named schema, exported through wrapper objects with `create(z, ...)` methods. They receive Zod as an argument and depend only on other schema modules; endpoint-level composition stays in controllers.
- Shared endpoint factories and result handlers own JSON and binary transmission. Internal file descriptors are validated separately from transmitted binary content.
- Each endpoint maps its expected application failures to explicit HTTP errors with public codes and messages. Business-code checks and HTTP mapping stay inside the corresponding endpoint; unexpected failures are wrapped as HTTP 500 errors. Use the shared throwing helper to retain the original cause and keep HTTP 500 details private.
- Shared middleware formats explicit HTTP errors and handles generic schema and transport failures without recognizing business codes or conditions. It forwards errors when headers have already been sent. Invalid output and unexpected failures are server errors; internal details stay in server logs.
- Endpoint JSDoc describes purpose and user-facing input/output only. Schemas describe field structure; examples and internal HTTP implementation details are unnecessary.
- Keeps business decisions and data access in Application.

### Dependencies

- Application: imports and calls to its service modules.
- express-zod-api and Zod for declarative routing and schema validation.
- Express and its request/response APIs in shared transport handling only.
- No frontend layers, bootstrap, or direct access to application data sources.

## Application — `src/server/application/`

- Contains service modules that own business workflows, business validation, and data access.
- Services return ordinary data or promises and throw errors carrying stable codes and relevant plain details. They never accept HTTP request/response objects or choose HTTP statuses.
- Services are plain modules; singleton state is explicitly initialized by bootstrap before serving requests.

### Dependencies

- Its own application modules, Node APIs, supporting libraries, and server data.
- No frontend layers, Web API, HTTP frameworks, or bootstrap.

## Bootstrap — `src/server/*.js`

### `app.js`

- Initializes application services before serving requests and mounts the exported controller routing objects.
- Keeps router composition and framework attachment in a private helper that performs wiring only.
- Configures common middleware, centralized error handling, static serving, and fallback responses only.
- Returns the configured Express application without starting an HTTP listener.

### `index.js`

- Creates the application through `app.js` and starts the HTTP listener on loopback.
- Closes the server on `SIGINT` and `SIGTERM`.

### Dependencies

- Any backend layer, for initialization and wiring only.
- Express and Node APIs for common middleware and startup configuration.
- No frontend layers.
