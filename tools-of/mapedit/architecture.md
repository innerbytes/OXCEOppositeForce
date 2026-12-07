# Architecture

```mermaid
flowchart LR
    React["React components<br/>UI + wrapped Canvas"]
    Zustand["Zustand<br/>Session state + actions"]
    Application["Application layer<br/>Business services + workflows"]
    Domain["Domain<br/>Domain data + declarative rules"]
    Infrastructure["Infrastructure<br/>Repository + HTTP client"]

    React <-->|"Invoke actions / read state"| Zustand
    Zustand <-->|"Call operations / receive results"| Application
    Application <-->|"Evaluate domain rules / receive results"| Domain
    Application <-->|"Repository operations / results"| Infrastructure
```

## Important constraints

- **These constraints must be followed in every implementation and change.**
- **Avoid business logic drift:** keep domain invariants in Domain, complete workflows in Application, and UI status/action coordination in Zustand.
- **Zustand owns the current domain model:** treat published data as read-only, because in-place mutations can go undetected and leave React or Canvas displaying stale data; Application/Domain operations must return updated models, which the store publishes by replacing the affected references.
- **Use duck-typed contracts instead of formal contract definitions.** Use JSDoc only where important at layer boundaries to clarify inputs, results, and errors.
- **Prevent Canvas leaks and duplicate work:** make setup and cleanup repeatable, stopping animation loops, removing listeners, and releasing subscriptions and graphics resources on disposal.

## Layer conventions

- Arrows represent runtime calls and results. Application services call domain functions and a supplied repository using ordinary JavaScript methods.
- Bootstrap creates and connects these parts, injects dependencies, and mounts React.
- Dependency lists specify allowed cross-layer module imports; runtime-only connections are identified explicitly.
- Use plain JavaScript and duck typing, with convention over configuration. Keep repository calls simple; formal interfaces, contract modules, and production-scale patterns are unnecessary here.

## React components — `src/components/`

- Contains screen composition, reusable UI components, and the React Canvas wrapper with its JavaScript rendering modules.
- `src/components/rendering/` contains Canvas rendering modules and graphics preparation, including palette-to-pixel conversion, projection, and sprite preparation.
- Reads Zustand state and invokes store actions for user interactions.
- The Canvas wrapper owns renderer setup, updates, and cleanup. Graphics resources and framerate-independent animation stay in the renderer.
- Keeps temporary presentation state local to components.

### Dependencies

- Zustand: state selectors and public actions.

## Zustand — `src/state/`

- Contains shared editor-session state, selectors, and actions: opened map reference, active level, selection, and loading/error status.
- Actions call the application API and publish results; business logic remains in application services and domain rules.
- Treats domain data as read-only and keeps animation frames and graphics resources outside the store.

### Dependencies

- Application: its supplied public API and returned data.

## Application — `src/application/`

- Contains the main business logic as services coordinating editor workflows, domain rules, and persistence.
- Coordinates listing, loading, and future saving through a repository supplied as a simple function argument.
- Calls conventional repository methods; keep this connection simple without formal interfaces, extra abstraction layers, or configuration frameworks.
- Returns results and failures to callers; remains independent of React, Zustand, graphics, and concrete storage mechanisms.

### Dependencies

- Domain: domain data, declarative rules, and domain-specific functions.
- Infrastructure: runtime calls to the supplied repository, without importing a concrete implementation.

## Domain — `src/domain/`

- Contains domain data structures, declarative rules, and domain-specific business logic such as map structure and tile validation.
- Prefer data-driven definitions and small functions operating on plain data.
- Leaves workflow orchestration, persistence, and editor-session state to other layers.

### Dependencies

- None outside its own domain modules.

## Infrastructure — `src/infrastructure/`

- Contains the repository, HTTP client, REST calls, and conversion of transport data into plain application data.
- Owns binary file and transport decoding into plain data; Application and Domain interpret and validate domain meaning.
- Exposes conventional JavaScript methods that application services call; another runtime can supply a file or database implementation with the same method names and behavior.
- Keep implementations simple and focused on current needs; avoid formal interfaces, base classes, registration systems, and production-scale abstractions.
- Keeps transport details outside the application and domain.

### Dependencies

- No other frontend layers; infrastructure does not import application or domain modules.
- Server: REST communication only, without importing server modules.

## Bootstrap — `src/main.js`

- Sits outside the layers and creates the HTTP client, repository, application, and store, then mounts React.
- Passes the repository to application services and the application API to the store; React components manage their renderer lifecycle.
- Contains initialization and wiring only.

### Dependencies

- Any frontend layer, for initialization and wiring only.

## Server — `src/server/`

- Contains the backend API and storage access under its own architecture, outside these frontend rules.
- Communicates with the frontend over REST and starts through its own entry point.
- Follow the backend layers and rules in `src/server/architecture.md`.

### Dependencies

- No frontend layers; internal backend dependencies follow its own architecture.
