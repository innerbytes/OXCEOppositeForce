import { useState } from 'react';
import { EditorContext, useEditor } from './editorContext.js';
import { Catalog } from './Catalog.jsx';
import { MapCanvas } from './MapCanvas.jsx';
import { Icon } from './Icon.jsx';
import { NodeInspector } from './NodeInspector.jsx';
import styles from './Editor.module.scss';

export function App({ store }) {
  return (
    <EditorContext value={store}>
      <EditorShell />
    </EditorContext>
  );
}

function EditorShell() {
  const game = useEditor((state) => state.game);
  const map = useEditor((state) => state.map);
  const level = useEditor((state) => state.activeLevel);
  const selection = useEditor((state) => state.selection);
  const loading = useEditor((state) => state.loading);
  const error = useEditor((state) => state.error);
  const catalogError = useEditor((state) => state.catalogError);
  const activeId = useEditor((state) => state.activeFragmentId);
  const changeLevel = useEditor((state) => state.changeLevel);
  const commandCamera = useEditor((state) => state.commandCamera);
  const openFragment = useEditor((state) => state.openFragment);
  const loadCatalog = useEditor((state) => state.loadCatalog);
  const inspectorOpen = useEditor((state) => state.inspectorOpen);
  const setInspectorOpen = useEditor((state) => state.setInspectorOpen);
  const [showHelp, setShowHelp] = useState(false);

  return (
    <div className={styles.app}>
      <header className={styles.header}>
        <div className={styles.brand}>
          <span className={styles.brandMark}>
            <Icon name="map" size={24} />
          </span>
          <div>
            <strong>OPPOSITE FORCE</strong>
            <span>MAP EDITOR</span>
          </div>
        </div>
        <div className={styles.gameBadge}>
          <span className={styles.gameDot} />
          {game ? 'UFO: ENEMY UNKNOWN' : 'UFO MAP VIEWER'}
          <span className={styles.divider} />
          ORIGINAL DATA
        </div>
        <button
          className={`${styles.button} ${showHelp ? styles.pressed : ''}`}
          aria-label="Keyboard shortcuts"
          aria-pressed={showHelp}
          onClick={() => setShowHelp(!showHelp)}
        >
          <Icon name="keyboard" />
          Shortcuts
        </button>
      </header>
      <div className={styles.workspace}>
        <Catalog />
        <main className={styles.main}>
          <div className={styles.toolbar}>
            <div className={styles.fragmentTitle}>
              <Icon name="map" size={21} />
              <div>
                <span className={styles.eyebrow}>MAP FRAGMENT</span>
                <h1>{map?.name || activeId || 'No fragment selected'}</h1>
              </div>
              {map && (
                <span className={styles.dimensions}>
                  {map.width} × {map.height} <span>tiles</span>
                </span>
              )}
            </div>
            <div className={styles.tools}>
              <div className={styles.levelControl}>
                <button
                  className={styles.iconButton}
                  aria-label="Level down"
                  title="Level down (Page Down)"
                  disabled={!map || level === 0}
                  onClick={() => changeLevel(-1)}
                >
                  <Icon name="down" />
                </button>
                <span title="Zero-based level (Z) / highest level">
                  Level <strong>{map ? level : '—'}</strong>
                  <span className={styles.levelTotal}>
                    {' '}
                    / {map ? map.levels - 1 : '—'}
                  </span>
                </span>
                <button
                  className={styles.iconButton}
                  aria-label="Level up"
                  title="Level up (Page Up)"
                  disabled={!map || level === map.levels - 1}
                  onClick={() => changeLevel(1)}
                >
                  <Icon name="up" />
                </button>
              </div>
              <span className={styles.toolDivider} />
              <button
                className={styles.iconButton}
                aria-label="Zoom out"
                title="Zoom out (−)"
                disabled={!map}
                onClick={() => commandCamera('zoom-out')}
              >
                <Icon name="minus" />
              </button>
              <button
                className={styles.iconButton}
                aria-label="Zoom in"
                title="Zoom in (+)"
                disabled={!map}
                onClick={() => commandCamera('zoom-in')}
              >
                <Icon name="plus" />
              </button>
              <button
                className={styles.button}
                disabled={!map}
                title="Fit map (Home)"
                onClick={() => commandCamera('fit')}
              >
                <Icon name="fit" size={16} />
                Fit map
              </button>
            </div>
          </div>
          <div className={styles.fragmentBody}>
            <div className={styles.viewport} aria-busy={loading}>
              {map && <MapCanvas key={map.id} />}
              {!map && (
                <div className={styles.emptyState}>
                  {loading ? (
                    <>
                      <div className={styles.spinner} />
                      <span className={styles.eyebrow}>
                        READING ORIGINAL GAME DATA
                      </span>
                      <h2>Opening {activeId}</h2>
                      <p>Preparing terrain and sprites…</p>
                    </>
                  ) : error || catalogError ? (
                    <>
                      <div className={styles.emptyIcon}>
                        <Icon name="folder" size={34} />
                      </div>
                      <h2>
                        {catalogError
                          ? 'Game data unavailable'
                          : 'Preview unavailable'}
                      </h2>
                      <p role="alert">{error || catalogError}</p>
                      <button
                        className={styles.button}
                        onClick={() =>
                          catalogError ? loadCatalog() : openFragment(activeId)
                        }
                      >
                        Try again
                      </button>
                    </>
                  ) : (
                    <>
                      <div className={styles.emptyIcon}>
                        <Icon name="map" size={46} />
                      </div>
                      <span className={styles.eyebrow}>
                        THE ORIGINAL BATTLEFIELD
                      </span>
                      <h2>Every tile tells a story.</h2>
                      <p>
                        Open a fragment from the catalog to explore its terrain,
                        <br />
                        move between levels, and inspect individual tiles.
                      </p>
                      <span className={styles.emptyNote}>
                        <Icon name="crosshair" size={15} />
                        Original sprites. Original palette. Pixel for pixel.
                      </span>
                    </>
                  )}
                </div>
              )}
              {showHelp && (
                <section
                  className={styles.helpPanel}
                  aria-label="Keyboard shortcuts"
                >
                  <div className={styles.helpTitle}>
                    <h2>Viewport controls</h2>
                    <button
                      className={styles.iconButton}
                      aria-label="Close shortcuts"
                      onClick={() => setShowHelp(false)}
                    >
                      <Icon name="close" />
                    </button>
                  </div>
                  <dl>
                    <dt>Select tile</dt>
                    <dd>Click / arrow keys</dd>
                    <dt>Change level</dt>
                    <dd>Page Up / Page Down</dd>
                    <dt>Pan</dt>
                    <dd>W A S D / middle-drag</dd>
                    <dt>Pan with mouse</dt>
                    <dd>Space + left-drag</dd>
                    <dt>Zoom</dt>
                    <dd>Scroll / + / −</dd>
                    <dt>Fit map</dt>
                    <dd>Home</dd>
                    <dt>Clear selection</dt>
                    <dd>Escape</dd>
                    <dt>Browse catalog</dt>
                    <dd>Arrow keys / Enter</dd>
                  </dl>
                  <p>Focus the viewport to use its shortcuts.</p>
                </section>
              )}
            </div>
            <NodeInspector />
            <button
              className={`${styles.inspectorToggle} ${inspectorOpen ? '' : styles.inspectorClosed}`}
              aria-label={inspectorOpen ? 'Hide inspector' : 'Show inspector'}
              title={inspectorOpen ? 'Hide inspector' : 'Show inspector'}
              aria-expanded={inspectorOpen}
              aria-controls="node-inspector"
              onClick={() => setInspectorOpen(!inspectorOpen)}
            >
              <Icon name="chevron" size={17} />
            </button>
          </div>
        </main>
      </div>
      <footer className={styles.footer}>
        <span>
          <span className={styles.readOnlyDot} />
          READ ONLY
          <span className={styles.footerDivider} />
          {map
            ? `${map.width * map.height * map.levels} tiles · ${map.levels} levels`
            : 'Vanilla UFO terrain'}
        </span>
        <span
          role="status"
          aria-live="polite"
          className={styles.selectionStatus}
        >
          {selection ? (
            <>
              <Icon name="crosshair" size={14} />
              SELECTED <strong>X {selection.x}</strong>
              <strong>Y {selection.y}</strong>
              <strong>Z {selection.z}</strong>
            </>
          ) : (
            'No tile selected'
          )}
        </span>
        <span className={styles.footerRight}>
          OPPOSITE FORCE <span> / </span> TERRAIN VIEWER
        </span>
      </footer>
    </div>
  );
}
