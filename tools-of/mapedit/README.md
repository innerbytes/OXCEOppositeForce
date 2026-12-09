# Opposite Force Map Editor

Desktop viewer for original UFO: Enemy Unknown / X-COM: UFO Defense map fragments. Browse animated terrain, change floors, and inspect route/spawn nodes. Viewing and inspection are read only.

## Setup

Requires Node.js 22.19+ (22.x), 24.11+ (24.x), or 26.x; pnpm 10; and your legally purchased UFO game data.

```sh
pnpm install
cp paths.example.yml paths.yml
```

Set `XCOM` in `paths.yml` to the game directory containing `MAPS`, `TERRAIN`, `GEODATA`, and `UFOGRAPH`, with original route files in `ROUTES`. `MapViewer` optionally points to the legacy C# MapView checkout for development reference. `paths.yml` is local and ignored by Git.

```sh
pnpm dev
```

Open the Local URL printed in the terminal (normally [localhost:5173](http://127.0.0.1:5173)). If that port is occupied, the dev server automatically tries the next port. The frontend and API share that URL, so multiple dev instances can run together. Set `MAPEDIT_DEV_PORT` to choose a starting port. Restart after changing `paths.yml`.

For the built viewer, run `pnpm build`, then `pnpm start` and open [localhost:3001](http://127.0.0.1:3001). Set `MAPEDIT_PORT` to change the built viewer's port.

## Controls

| Action          | Mouse / keyboard                                                             |
| --------------- | ---------------------------------------------------------------------------- |
| Browse catalog  | Search; arrow keys to navigate, Left/Right to collapse/expand, Enter to open |
| Select a tile   | Click / arrow keys in the focused viewport                                   |
| Change level    | Toolbar / Page Up and Page Down                                              |
| Pan             | Middle-drag / Space + left-drag / W A S D                                    |
| Zoom            | Wheel / + and − / toolbar                                                    |
| Fit map         | Home / Fit map                                                               |
| Clear selection | Escape                                                                       |

Level numbers start at 0 and match Z; the counter shows the current level / highest level (0/0 for one level, 0/1 for two). The view shows the active floor and everything below it. OXCE tile coordinates X, Y, Z are zero-based and local to the fragment, with Z = 0 at ground level. Focus the viewport to use its shortcuts.

Active-floor node markers are yellow for spawn-capable nodes and deep blue for patrol-only nodes. Use the checked legend checkbox to hide/show markers; hidden nodes remain inspectable by selecting their tile. Select a node tile to inspect all its nodes on the right. The inspector stays open on empty tiles; use the floating top-right chevron to hide (>) or show (<) it at any time. Every single node shows its ID; `*2`, `*3`, etc. indicate multiple nodes on the same tile. Selected spawn markers cycle white → yellow → red → yellow → white; patrol markers cycle white → light blue → deep blue → violet → white. Route warnings do not prevent terrain viewing. Custom mod spawn rules are not loaded.

Only one UFO installation is shown. Fragments without a verified terrain mapping are hidden from the catalog. TFTD and modded game installations are outside this version's supported data.

## Checks

```sh
pnpm lint
pnpm lint:fix
pnpm prettier
pnpm format:check
pnpm test
pnpm exec playwright install chromium
pnpm test:browser
pnpm test:e2e
pnpm validate:assets
```

`validate:assets` checks all mapped fragments against your configured game files. Game assets are loaded locally and must not be committed.
