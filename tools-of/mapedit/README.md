# Opposite Force Map Editor

Map viewer and metadata editor for original UFO: Enemy Unknown / X-COM: UFO Defense. Data is loaded from your local game installation, configured in `paths.yml`. The current version is read only and does not save maps or metadata.

## Run

Requires Node.js 22.19+, pnpm 10, and your legally purchased UFO game data.

```sh
pnpm install
cp paths.example.yml paths.yml
```

Set `XCOM` in `paths.yml` to your UFO installation directory. This configuration is local and ignored by Git. Restart the server after changing it.

```sh
pnpm dev
```

Open the Local URL printed in the terminal, normally [localhost:5173](http://127.0.0.1:5173). Occupied ports are skipped automatically; use `MAPEDIT_DEV_PORT` to choose a starting port.

To run a production build:

```sh
pnpm build
pnpm start
```

Open [localhost:3001](http://127.0.0.1:3001), or set `MAPEDIT_PORT` to use another port.

## Test

```sh
pnpm exec playwright install chromium
pnpm check
pnpm validate:assets
```

`pnpm check` runs lint, formatting checks, the build, and all tests. `pnpm validate:assets` checks the configured game installation.

Run individual test suites with `pnpm test`, `pnpm test:browser`, or `pnpm test:e2e`. Apply formatting and lint fixes with `pnpm prettier` and `pnpm lint:fix`.
