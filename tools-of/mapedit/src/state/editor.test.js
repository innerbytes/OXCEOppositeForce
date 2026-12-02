import { expect, it, vi } from 'vitest';
import { createEditorStore } from './editor.js';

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
