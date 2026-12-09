import { useEffect, useRef, useState } from 'react';
import { useEditor } from './editorContext.js';
import { createMapRenderer } from './rendering/renderer.js';
import { CoordinateLegend } from './CoordinateLegend.jsx';
import styles from './Editor.module.scss';

export function MapCanvas() {
  const map = useEditor((state) => state.map);
  const assets = useEditor((state) => state.assets);
  const activeLevel = useEditor((state) => state.activeLevel);
  const selection = useEditor((state) => state.selection);
  const nodeNavigation = useEditor((state) => state.nodeNavigation);
  const showNodes = useEditor((state) => state.showNodes);
  const setShowNodes = useEditor((state) => state.setShowNodes);
  const cameraCommand = useEditor((state) => state.cameraCommand);
  const selectTile = useEditor((state) => state.selectTile);
  const moveSelection = useEditor((state) => state.moveSelection);
  const changeLevel = useEditor((state) => state.changeLevel);
  const canvas = useRef(null);
  const renderer = useRef(null);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    const instance = createMapRenderer(canvas.current, {
      onSelect: selectTile,
      onMoveSelection: moveSelection,
      onLevelChange: changeLevel,
      onZoom: setZoom,
    });
    renderer.current = instance;

    return () => {
      instance.dispose();
      renderer.current = null;
    };
  }, [selectTile, moveSelection, changeLevel]);

  useEffect(() => {
    renderer.current?.update({
      map,
      assets,
      activeLevel,
      selection,
      showNodes,
      nodeNavigation,
    });
  }, [map, assets, activeLevel, selection, showNodes, nodeNavigation]);
  useEffect(() => {
    if (cameraCommand) {
      renderer.current?.command(cameraCommand.type);
    }
  }, [cameraCommand]);

  return (
    <div className={styles.canvasWrap}>
      <canvas
        ref={canvas}
        className={styles.canvas}
        tabIndex={0}
        role="img"
        aria-label={`${map.name} isometric map, level ${activeLevel} (Z ${activeLevel}), ${map.levels} levels total. Click to select a tile, or use arrow keys. Selecting a node tile opens the read-only inspector. Page Up and Page Down change levels. WASD pans, plus and minus zoom, Home fits, and Escape clears selection.`}
      >
        Your browser needs Canvas 2D support to display this map.
      </canvas>
      <div className={styles.viewportBadge} aria-hidden="true">
        ISOMETRIC <span>·</span> {Math.round(zoom * 100)}%
      </div>
      <div className={styles.viewportHint} aria-hidden="true">
        SPACE + DRAG TO PAN <span>·</span> SCROLL TO ZOOM
      </div>
      <div className={styles.nodeLegend} aria-label="Node marker legend">
        <label className={styles.nodeVisibility} title="Show nodes in viewport">
          <input
            type="checkbox"
            checked={showNodes}
            onChange={(event) => setShowNodes(event.target.checked)}
          />
          <span className={styles.srOnly}>Show nodes</span>
        </label>
        <span>
          <i className={styles.spawnMarker} />
          Spawn
        </span>
        <span>
          <i className={styles.patrolMarker} />
          Patrol only
        </span>
        <span>*N = nodes on tile</span>
      </div>
      <CoordinateLegend />
      {map.routeDiagnostics?.length > 0 && (
        <details className={styles.routeWarnings}>
          <summary>
            {map.routeDiagnostics.length} route{' '}
            {map.routeDiagnostics.length === 1 ? 'warning' : 'warnings'}
          </summary>
          <ul>
            {map.routeDiagnostics.map((message, index) => (
              <li key={index}>{message}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
