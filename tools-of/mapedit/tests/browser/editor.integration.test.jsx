import { afterEach, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { act, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from '../../src/components/App.jsx';
import { createEditor } from '../../src/application/editor.js';
import { createEditorStore } from '../../src/state/editor.js';
import { createDecodedFixture } from '../fixtures/ufo.js';

let root;
let container;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
afterEach(async () => {
  await act(() => root?.unmount());
  container?.remove();
});

it('Editor_KeyboardCatalogAndViewport_LoadsSelectsChangesFloorsAndClears', async () => {
  // Arrange
  const decoded = createDecodedFixture();
  const repository = {
    listFragments: async () => ({
      game: { id: 'ufo' },
      fragments: [
        {
          id: 'TEST',
          name: 'TEST',
          group: 'Landscapes',
          category: 'Alien base',
          status: 'available',
        },
      ],
    }),
    loadFragment: async () => decoded,
  };
  const store = createEditorStore(createEditor(repository));
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () => {
    root.render(
      <StrictMode>
        <App store={store} />
      </StrictMode>,
    );
    await store.getState().loadCatalog();
  });
  // Act
  const fragment = page.getByRole('treeitem', { name: 'TEST', exact: true });
  await act(async () => {
    await fragment.click();
  });
  const canvas = page.getByRole('img', { name: /TEST isometric map/ });
  await expect.poll(() => store.getState().map?.id).toBe('TEST');
  await act(async () => {
    canvas.element().focus();
    await userEvent.keyboard('{ArrowRight}{PageUp}');
  });
  const selected = store.getState().selection;
  const highest = page
    .getByRole('button', { name: 'Level up', exact: true })
    .element().disabled;
  await act(async () => {
    await userEvent.keyboard('{Escape}');
  });
  // Assert
  expect(selected).toEqual({ x: 1, y: 0, z: 1 });
  expect(highest).toBe(true);
  expect(store.getState().selection).toBeNull();
  expect(canvas.element().getAttribute('aria-label')).toContain('level 2 of 2');
});

it('Editor_SearchAndUnavailableFragment_HidesUncataloguedAndReportsPreviewStatus', async () => {
  // Arrange
  const store = createEditorStore(
    createEditor({
      listFragments: async () => ({
        game: { id: 'ufo' },
        fragments: [
          {
            id: 'TEST',
            name: 'TEST',
            group: 'Landscapes',
            category: 'Alien base',
            status: 'missing-assets',
            message: 'Missing terrain assets.',
          },
          {
            id: 'UNKNOWN',
            name: 'UNKNOWN',
            group: 'Other files',
            category: 'Uncatalogued',
            status: 'uncatalogued',
            message: 'No terrain mapping.',
          },
        ],
      }),
      loadFragment: async () => {
        throw new Error('Missing terrain assets.');
      },
    }),
  );
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () => {
    root.render(<App store={store} />);
    await store.getState().loadCatalog();
  });
  // Act
  const sidebarText = container.querySelector('aside').textContent;
  await act(async () => {
    await page
      .getByRole('searchbox', { name: 'Search fragments' })
      .fill('UNKNOWN');
  });
  const searchText = container.textContent;
  await act(async () => {
    await page
      .getByRole('searchbox', { name: 'Search fragments' })
      .fill('TEST');
    await page.getByRole('treeitem', { name: 'TEST', exact: true }).click();
  });
  // Assert
  expect(sidebarText).not.toContain('Other files');
  expect(sidebarText).not.toContain('Uncatalogued');
  expect(sidebarText).toContain('Fragments1');
  expect(searchText).toContain('No fragments match “UNKNOWN”.');
  await expect
    .poll(() => page.getByRole('alert').element().textContent)
    .toBe('Missing terrain assets.');
  expect(store.getState().map).toBeNull();
});
