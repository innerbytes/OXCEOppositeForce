# Opposite Force Map Editor

Desktop viewer for original UFO: Enemy Unknown / X-COM: UFO Defense map fragments. Browse terrain, play its original animations, change floors, and select tiles. This iteration is read only; route/spawn metadata and editing are not displayed.

## Setup

Requires Node.js 22.13+ (22.x), Node.js 24+, or a newer supported even-numbered release; pnpm 10; and your legally purchased UFO game data.

```sh
pnpm install
cp paths.example.yml paths.yml
```

Set `XCOM` in `paths.yml` to the game directory containing `MAPS`, `TERRAIN`, `GEODATA`, and `UFOGRAPH`. `MapViewer` optionally points to the legacy C# MapView checkout for development reference. `paths.yml` is local and ignored by Git.

```sh
pnpm dev
```

Open [localhost:5173](http://127.0.0.1:5173). Restart after changing `paths.yml`. The local API uses port 3001; `pnpm dev` starts both processes.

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

Levels show the active floor and everything below it. Coordinates are zero-based, with Z = 0 at ground level. Focus the viewport to use its shortcuts.

Only one UFO installation is shown. Every installed MAP file appears; files without a verified terrain mapping are under **Uncatalogued** and cannot be previewed. TFTD and modded game installations are outside this version's supported data.

## Checks

```sh
pnpm lint
pnpm prettier
pnpm format:check
pnpm test
pnpm exec playwright install chromium
pnpm test:browser
pnpm test:e2e
pnpm validate:assets
```

`validate:assets` checks all mapped fragments against your configured game files. Game assets are loaded locally and must not be committed.
