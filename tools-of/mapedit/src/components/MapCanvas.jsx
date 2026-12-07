import { useEffect, useRef, useState } from 'react';
import { useEditor } from './editorContext.js';
import { createMapRenderer } from './rendering/renderer.js';
import styles from './Editor.module.scss';

export function MapCanvas() {
  const map = useEditor((state) => state.map);
  const assets = useEditor((state) => state.assets);
  const activeLevel = useEditor((state) => state.activeLevel);
  const selection = useEditor((state) => state.selection);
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
    renderer.current?.update({ map, assets, activeLevel, selection });
  }, [map, assets, activeLevel, selection]);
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
        aria-label={`${map.name} isometric map, level ${activeLevel + 1} of ${map.levels}. Click to select a tile, or use arrow keys. Page Up and Page Down change levels. WASD pans, plus and minus zoom, Home fits, and Escape clears selection.`}
      >
        Your browser needs Canvas 2D support to display this map.
      </canvas>
      <div className={styles.viewportBadge} aria-hidden="true">
        <span className={styles.axis}>N</span>ISOMETRIC <span>·</span>{' '}
        {Math.round(zoom * 100)}%
      </div>
      <div className={styles.viewportHint} aria-hidden="true">
        SPACE + DRAG TO PAN <span>·</span> SCROLL TO ZOOM
      </div>
    </div>
  );
}
