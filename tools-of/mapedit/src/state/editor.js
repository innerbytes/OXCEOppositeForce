import { createStore } from 'zustand/vanilla';

const emptyNodes = Object.freeze([]);

/** Derives inspection from tile selection without introducing another selection state. */
export function selectInspectedNodes({ map, selection }) {
  return selection
    ? (map?.nodeTiles?.[`${selection.x},${selection.y},${selection.z}`]
        ?.nodes ?? emptyNodes)
    : emptyNodes;
}

/** Owns the current domain model and coordinates UI state around the injected application API. */
export function createEditorStore(editor) {
  let latestLoad = 0;
  let pendingCatalog;
  let navigationSequence = 0;

  return createStore((set, get) => ({
    game: null,
    fragments: [],
    catalogStatus: 'idle',
    catalogError: null,
    map: null,
    assets: null,
    activeFragmentId: null,
    loading: false,
    error: null,
    activeLevel: 0,
    selection: null,
    inspectorOpen: false,
    showNodes: true,
    cameraCommand: null,
    nodeNavigation: null,
    loadCatalog() {
      if (pendingCatalog) {
        return pendingCatalog;
      }

      set({ catalogStatus: 'loading', catalogError: null });
      pendingCatalog = editor
        .listFragments()
        .then(({ game, fragments }) =>
          set({ game, fragments, catalogStatus: 'ready' }),
        )
        .catch((error) =>
          set({ catalogStatus: 'error', catalogError: error.message }),
        )
        .finally(() => {
          pendingCatalog = null;
        });

      return pendingCatalog;
    },
    async openFragment(id) {
      const request = ++latestLoad;
      set({
        activeFragmentId: id,
        loading: true,
        error: null,
        map: null,
        assets: null,
        selection: null,
        activeLevel: 0,
        nodeNavigation: null,
      });
      try {
        const { map, assets } = await editor.loadFragment(id);
        if (request === latestLoad) {
          set({ map, assets, loading: false });
        }
      } catch (error) {
        if (request === latestLoad) {
          set({ error: error.message, loading: false });
        }
      }
    },
    changeLevel(delta) {
      const { map, activeLevel, selection } = get();
      if (!map) {
        return;
      }

      const level = Math.min(map.levels - 1, Math.max(0, activeLevel + delta));
      set({
        activeLevel: level,
        ...getSelectionUpdate(
          get(),
          selection ? editor.selectTile(map, { ...selection, z: level }) : null,
        ),
      });
    },
    selectTile(coordinates) {
      const { map, activeLevel } = get();
      set(
        getSelectionUpdate(
          get(),
          coordinates
            ? editor.selectTile(map, { ...coordinates, z: activeLevel })
            : null,
        ),
      );
    },
    moveSelection(dx, dy) {
      const { map, selection, activeLevel } = get();
      if (!map) {
        return;
      }

      const x = Math.max(
        0,
        Math.min(
          map.width - 1,
          (selection?.x ?? Math.floor(map.width / 2)) + dx,
        ),
      );
      const y = Math.max(
        0,
        Math.min(
          map.height - 1,
          (selection?.y ?? Math.floor(map.height / 2)) + dy,
        ),
      );
      set(
        getSelectionUpdate(
          get(),
          editor.selectTile(map, { x, y, z: activeLevel }),
        ),
      );
    },
    setInspectorOpen(open) {
      set({ inspectorOpen: open });
    },
    selectNode(id) {
      const selection = editor.selectNode(get().map, id);
      if (!selection) {
        return;
      }

      set({
        selection,
        activeLevel: selection.z,
        inspectorOpen: true,
        nodeNavigation: { id, ...selection, sequence: ++navigationSequence },
      });
    },
    setShowNodes(showNodes) {
      set({ showNodes });
    },
    commandCamera(type) {
      set((state) => ({
        cameraCommand: {
          type,
          sequence: (state.cameraCommand?.sequence ?? 0) + 1,
        },
      }));
    },
  }));
}

function getSelectionUpdate(state, selection) {
  return {
    selection,
    nodeNavigation: null,
    inspectorOpen:
      state.inspectorOpen ||
      selectInspectedNodes({ map: state.map, selection }).length > 0,
  };
}
