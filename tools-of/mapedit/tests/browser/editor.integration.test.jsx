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

it('Editor_NodeTileSelection_InspectsAllNodesWithMouseKeyboardAndFloorChanges', async () => {
  // Arrange
  const decoded = createDecodedFixture();
  decoded.routes[2].rank = 255;
  decoded.routes[2].type = 132;
  decoded.routes[2].links[0].target = 99;
  const store = await mountFragment(decoded);
  const canvas = page.getByRole('img', { name: /TEST isometric map/ });
  // Act
  await clickTile(canvas, 1, 0, 0);
  const groundNodes = container.querySelectorAll(
    'section[aria-label^="Node "]',
  );
  const groundText = page
    .getByRole('complementary', { name: 'Route node inspector' })
    .element().textContent;
  const selectedByMouse = store.getState().selection;
  await act(async () => {
    await userEvent.keyboard('{ArrowLeft}');
  });
  const emptyInspector = container.querySelector(
    '[aria-label="Route node inspector"]',
  );
  await act(async () => {
    await userEvent.keyboard('{ArrowRight}');
  });
  const returnedIds = [
    ...container.querySelectorAll('section[aria-label^="Node "]'),
  ].map((node) => node.getAttribute('aria-label'));
  await act(async () => {
    await userEvent.keyboard('{PageUp}');
  });
  const upperText = page
    .getByRole('complementary', { name: 'Route node inspector' })
    .element().textContent;
  const focused = document.activeElement === canvas.element();
  await act(async () => {
    await userEvent.keyboard('{Escape}');
  });
  // Assert
  expect(selectedByMouse).toEqual({ x: 1, y: 0, z: 0 });
  expect(groundNodes).toHaveLength(3);
  expect(groundText).toContain('Spawn-capable');
  expect(groundText).toContain('Flying required');
  expect(groundText).toContain('Small units only');
  expect(groundText).toContain('Leader (4)');
  expect(groundText).toContain('Unknown (255)');
  expect(groundText).toContain('0x80');
  expect(groundText).toContain('excluded from patrol');
  expect(groundText).toContain('Node 99 — invalid target');
  expect(groundText).toContain('North exit');
  expect(emptyInspector).toBeNull();
  expect(returnedIds).toEqual(['Node 0', 'Node 1', 'Node 2']);
  expect(upperText).toContain('Level 2 (Z 1) · 2 nodes');
  expect(upperText).toContain('Node 3');
  expect(upperText).toContain('Node 4');
  expect(upperText).not.toContain('Spawn-capable');
  expect(focused).toBe(true);
  expect(
    container.querySelector('[aria-label="Route node inspector"]'),
  ).toBeNull();
});

it('Editor_RouteDiagnostics_ShowsWarningsWithoutBlockingCanvasOrSelection', async () => {
  // Arrange
  const decoded = createDecodedFixture();
  decoded.routes = [];
  decoded.routeDiagnostics = ['Route nodes unavailable: invalid RMP length.'];
  const store = await mountFragment(decoded);
  const canvas = page.getByRole('img', { name: /TEST isometric map/ });
  // Act
  await page.getByText('1 route warning', { exact: true }).click();
  await act(async () => {
    canvas.element().focus();
    await userEvent.keyboard('{ArrowRight}');
  });
  // Assert
  expect(container.textContent).toContain(
    'Route nodes unavailable: invalid RMP length.',
  );
  expect(store.getState().selection).toEqual({ x: 1, y: 0, z: 0 });
  expect(
    container.querySelector('[aria-label="Route node inspector"]'),
  ).toBeNull();
});

async function mountFragment(decoded) {
  const store = createEditorStore(
    createEditor({ loadFragment: async () => decoded }),
  );
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () => {
    root.render(
      <StrictMode>
        <App store={store} />
      </StrictMode>,
    );
    await store.getState().openFragment(decoded.id);
  });

  return store;
}

async function clickTile(canvas, x, y, z) {
  await act(async () => {
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
  });
  const element = canvas.element();
  const point = new DOMPoint(
    (x - y) * 16 + 16,
    (x + y) * 8 - z * 24 + 32,
  ).matrixTransform(element.getContext('2d').getTransform());
  const ratio = element.width / element.getBoundingClientRect().width;
  await act(async () => {
    await userEvent.click(element, {
      position: { x: point.x / ratio, y: point.y / ratio },
    });
  });
}
