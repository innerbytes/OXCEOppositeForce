import { expect, it, vi } from 'vitest';
import { createEditorStore, selectInspectedNodes } from './editor.js';

it('Store_OverlappingLoads_PublishesOnlyLatestResultAndError', async () => {
  // Arrange
  const requests = [];
  const editor = {
    loadFragment: vi.fn(
      () =>
        new Promise((resolve, reject) => requests.push({ resolve, reject })),
    ),
  };
  const store = createEditorStore(editor);
  // Act
  const old = store.getState().openFragment('A');
  const current = store.getState().openFragment('B');
  const model = { id: 'B', levels: 2 };
  requests[1].resolve({ map: model, assets: {} });
  await current;
  requests[0].reject(new Error('Old failure'));
  await old;
  // Assert
  expect(store.getState()).toMatchObject({
    activeFragmentId: 'B',
    map: model,
    loading: false,
    error: null,
  });
});

it('Store_NodeInspection_FollowsMouseKeyboardFloorAndFragmentSelectionWithoutCopyingNodes', async () => {
  // Arrange
  const ground = Object.freeze([{ id: 0 }, { id: 1 }, { id: 2 }]);
  const upper = Object.freeze([{ id: 3 }, { id: 4 }]);
  const map = {
    id: 'A',
    width: 3,
    height: 1,
    levels: 2,
    nodeTiles: { '1,0,0': { nodes: ground }, '1,0,1': { nodes: upper } },
  };
  const store = createEditorStore({
    loadFragment: async () => ({ map, assets: {} }),
    selectTile: (_map, coordinates) => ({ ...coordinates }),
  });
  await store.getState().openFragment('A');
  // Act
  store.getState().selectTile({ x: 1, y: 0 });
  const clicked = selectInspectedNodes(store.getState());
  store.getState().moveSelection(1, 0);
  const empty = selectInspectedNodes(store.getState());
  const openOnEmpty = store.getState().inspectorOpen;
  store.getState().moveSelection(-1, 0);
  const keyboard = selectInspectedNodes(store.getState());
  store.getState().changeLevel(1);
  const floor = selectInspectedNodes(store.getState());
  store.getState().selectTile(null);
  const cleared = selectInspectedNodes(store.getState());
  store.getState().selectTile({ x: 1, y: 0 });
  await store.getState().openFragment('B');
  // Assert
  expect(clicked).toBe(ground);
  expect(keyboard).toBe(clicked);
  expect(floor).toBe(upper);
  expect(empty).toEqual([]);
  expect(openOnEmpty).toBe(true);
  expect(cleared).toEqual([]);
  expect(selectInspectedNodes(store.getState())).toBe(cleared);
  expect(store.getState().inspectorOpen).toBe(true);
});

it('Store_InspectorVisibility_CanOpenBeforeLoadingAndRemainsOpenWithoutSelection', () => {
  // Arrange
  const store = createEditorStore({});
  const initial = store.getState().inspectorOpen;
  // Act
  store.getState().setInspectorOpen(true);
  store.getState().selectTile(null);
  const cleared = store.getState().inspectorOpen;
  store.getState().setInspectorOpen(false);
  // Assert
  expect(initial).toBe(false);
  expect(cleared).toBe(true);
  expect(store.getState().inspectorOpen).toBe(false);
});

it('Store_FloorAndFragmentChanges_PreservesCoordinatesThenClearsSelection', async () => {
  // Arrange
  const models = {
    A: { id: 'A', width: 3, height: 2, levels: 2 },
    B: { id: 'B', width: 2, height: 2, levels: 1 },
  };
  const editor = {
    loadFragment: async (id) => ({ map: models[id], assets: {} }),
    selectTile: (_map, coordinates) => ({ ...coordinates }),
  };
  const store = createEditorStore(editor);
  await store.getState().openFragment('A');
  // Act
  store.getState().selectTile({ x: 1, y: 1 });
  store.getState().changeLevel(10);
  const selection = store.getState().selection;
  await store.getState().openFragment('B');
  // Assert
  expect(selection).toEqual({ x: 1, y: 1, z: 1 });
  expect(store.getState()).toMatchObject({
    map: models.B,
    activeLevel: 0,
    selection: null,
  });
  expect(models.A).toEqual({ id: 'A', width: 3, height: 2, levels: 2 });
});

it('Store_CatalogFailure_ReportsErrorAndAllowsRetry', async () => {
  // Arrange
  const listFragments = vi
    .fn()
    .mockRejectedValueOnce(new Error('Missing paths.yml'))
    .mockResolvedValueOnce({ game: { id: 'ufo' }, fragments: [] });
  const store = createEditorStore({ listFragments });
  // Act
  await store.getState().loadCatalog();
  const failed = store.getState().catalogError;
  await store.getState().loadCatalog();
  // Assert
  expect(failed).toBe('Missing paths.yml');
  expect(store.getState()).toMatchObject({
    catalogStatus: 'ready',
    catalogError: null,
  });
});
