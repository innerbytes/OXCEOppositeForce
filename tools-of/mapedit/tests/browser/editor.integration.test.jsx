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
      game: { id: 'ufo', path: '/Applications/Games/XCOM/UFO' },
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
  const groundCounter = container.querySelector(
    '[title="Zero-based level (Z) / highest level"]',
  ).textContent;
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
  expect(groundCounter).toMatch(/Level\s*0\s*\/\s*1/);
  expect(
    container.querySelector('[title="Zero-based level (Z) / highest level"]')
      .textContent,
  ).toMatch(/Level\s*1\s*\/\s*1/);
  expect(selected).toEqual({ x: 1, y: 0, z: 1 });
  expect(
    page
      .getByText('Local files · read only', { exact: true })
      .element()
      .closest('[title]')
      .getAttribute('title'),
  ).toBe('/Applications/Games/XCOM/UFO');
  expect(highest).toBe(true);
  expect(store.getState().selection).toBeNull();
  expect(canvas.element().getAttribute('aria-label')).toContain(
    'level 1 (Z 1)',
  );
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
  const emptyText = page
    .getByRole('complementary', { name: 'Route node inspector' })
    .element().textContent;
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
  expect(groundText).toContain('3 - Low');
  expect(groundText).toContain('Flying units');
  expect(groundText).toContain('Small units');
  expect(groundText).toContain('4 - Leader');
  expect(groundText).toContain('255 - Unknown');
  expect(groundText).toContain('0x80');
  expect(groundText).toContain('Dangerous');
  expect(groundText).toContain('Type');
  expect(groundText).not.toContain('Movement');
  expect(groundText).not.toContain('Base-attack target');
  expect(groundText).toContain('Node 99 — invalid target');
  expect(groundText).toContain('North exit');
  expect(emptyText).toContain('Empty tile');
  expect(emptyText).toContain('Tile X 0 · Y 0 · Z 0');
  expect(returnedIds).toEqual(['Node 0', 'Node 1', 'Node 2']);
  expect(upperText).toContain('Tile X 1 · Y 0 · Z 1');
  expect(upperText).toContain('2 nodes');
  expect(upperText).not.toContain('Floor');
  expect(upperText).toContain('Node 3');
  expect(upperText).toContain('Node 4');
  expect(upperText).not.toContain('Spawn-capable');
  expect(focused).toBe(true);
  expect(
    page.getByRole('complementary', { name: 'Route node inspector' }).element()
      .textContent,
  ).toContain('No tile selected');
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
    page
      .getByRole('button', { name: /^(Show|Hide) inspector$/ })
      .element()
      .getAttribute('aria-expanded'),
  ).toBe('false');
});

it('Editor_InspectorToggle_OpensFromStartupHidesWithKeyboardAndRetainsEmptyTileCoordinates', async () => {
  // Arrange
  const store = await mountFragment(createDecodedFixture(), false);
  const toggle = page.getByRole('button', { name: /^(Show|Hide) inspector$/ });
  const collapsedPosition = toggle.element().getBoundingClientRect();
  // Act
  await act(async () => {
    await toggle.click();
  });
  const expandedPosition = toggle.element().getBoundingClientRect();
  const startupText = page
    .getByRole('complementary', { name: 'Route node inspector' })
    .element().textContent;
  await act(async () => {
    page.getByRole('button', { name: 'Hide inspector' }).element().focus();
    await userEvent.keyboard('{Enter}');
  });
  const focusedAfterHide = document.activeElement === toggle.element();
  const hidden = toggle.element().getAttribute('aria-expanded');
  await act(async () => {
    await store.getState().openFragment('TEST');
  });
  const canvas = page.getByRole('img', { name: /TEST isometric map/ });
  await clickTile(canvas, 1, 0, 0);
  await act(async () => {
    await userEvent.keyboard('{ArrowLeft}');
  });
  const inspector = page.getByRole('complementary', {
    name: 'Route node inspector',
  });
  const emptyText = inspector.element().textContent;
  await act(async () => {
    await userEvent.keyboard('{PageUp}');
  });
  // Assert
  expect(startupText).toContain('No tile selected');
  expect([collapsedPosition.x, collapsedPosition.y]).toEqual([
    expandedPosition.x,
    expandedPosition.y,
  ]);
  expect(collapsedPosition.top).toBeGreaterThan(
    page
      .getByRole('button', { name: 'Fit map', exact: true })
      .element()
      .getBoundingClientRect().bottom,
  );
  expect(focusedAfterHide).toBe(true);
  expect(hidden).toBe('false');
  expect(toggle.element().getAttribute('aria-expanded')).toBe('true');
  expect(emptyText).toContain('Empty tile');
  expect(emptyText).toContain('Tile X 0 · Y 0 · Z 0');
  expect(inspector.element().textContent).toContain('Tile X 0 · Y 0 · Z 1');
  expect(document.activeElement).toBe(canvas.element());
});

it('Editor_NodeVisibilityCheckbox_HidesOnlyMarkersAndKeepsInspectionAcrossFragmentLoads', async () => {
  // Arrange
  const store = await mountFragment(createDecodedFixture());
  const canvas = page.getByRole('img', { name: /TEST isometric map/ });
  const checkbox = page.getByRole('checkbox', {
    name: 'Show nodes',
    exact: true,
  });
  const defaultChecked = checkbox.element().checked;
  await clickTile(canvas, 1, 0, 0);
  const model = store.getState().map;
  const selection = store.getState().selection;
  // Act
  await act(async () => {
    checkbox.element().focus();
    await userEvent.keyboard(' ');
  });
  const hidden = store.getState().showNodes;
  const inspectorText = page
    .getByRole('complementary', { name: 'Route node inspector' })
    .element().textContent;
  const unchangedSelection = store.getState().selection;
  const unchangedModel = store.getState().map;
  await act(async () => {
    await store.getState().openFragment('TEST');
  });
  const hiddenAfterLoad = checkbox.element().checked;
  await clickTile(canvas, 1, 0, 0);
  const inspectedWhileHidden = container.querySelectorAll(
    'section[aria-label^="Node "]',
  ).length;
  await act(async () => {
    await checkbox.click();
  });
  // Assert
  expect(defaultChecked).toBe(true);
  expect(hidden).toBe(false);
  expect(unchangedSelection).toBe(selection);
  expect(unchangedModel).toBe(model);
  expect(inspectorText).toContain('3 nodes');
  expect(hiddenAfterLoad).toBe(false);
  expect(inspectedWhileHidden).toBe(3);
  expect(checkbox.element().checked).toBe(true);
  expect(store.getState().showNodes).toBe(true);
});

it('Editor_ConnectionLinks_NavigatesAcrossFloorsFocusesSharedNodesAndWorksWithMarkersHidden', async () => {
  // Arrange
  const decoded = createDecodedFixture();
  decoded.routes[0].links[0].target = 3;
  decoded.routes[0].links[1].target = 1;
  decoded.routes[1].links[0].target = 99;
  decoded.routes[2].links[0].target = 255;
  decoded.routes[3].links[0].target = 4;
  const store = await mountFragment(decoded);
  const canvas = page.getByRole('img', { name: /TEST isometric map/ });
  await clickTile(canvas, 1, 0, 0);
  await act(async () => {
    await Promise.all(
      container
        .getAnimations({ subtree: true })
        .map((animation) => animation.finished),
    );
    store.getState().setShowNodes(false);
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
  });
  const model = store.getState().map;
  const zoom = canvas.element().getContext('2d').getTransform().a;
  const link = (source, target) =>
    page
      .getByRole('region', { name: `Node ${source}`, exact: true })
      .getByRole('button', { name: `Go to node ${target}`, exact: true });
  // Act
  await act(async () => {
    await link(0, 3).click();
  });
  const upperSelection = store.getState().selection;
  const focusOnThree = document.activeElement?.getAttribute('data-node-id');
  const upperCount = container.querySelectorAll('[data-node-id]').length;
  await act(async () => {
    link(3, 4).element().focus();
    await userEvent.keyboard('{Enter}');
  });
  const focusOnFour = document.activeElement?.getAttribute('data-node-id');
  const upperNodes = page
    .getByRole('complementary', { name: 'Route node inspector' })
    .element();
  const focusedBounds = document.activeElement.getBoundingClientRect();
  const panelBounds = upperNodes.getBoundingClientRect();
  await act(async () => {
    link(4, 0).element().focus();
    await userEvent.keyboard(' ');
  });
  const focusOnZero = document.activeElement?.getAttribute('data-node-id');
  await act(async () => {
    await userEvent.click(
      container.querySelector('[data-node-id="1"] summary'),
    );
    await userEvent.click(
      container.querySelector('[data-node-id="2"] summary'),
    );
  });
  const destinationWasCollapsed = !container.querySelector(
    '[data-node-id="1"] details',
  ).open;
  await act(async () => {
    await link(0, 1).click();
  });
  const focusOnOne = document.activeElement?.getAttribute('data-node-id');
  const firstSequence = store.getState().nodeNavigation.sequence;
  await act(async () => {
    await link(0, 1).click();
  });
  await act(async () => {
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
  });
  // Assert
  expect(upperSelection).toEqual({ x: 1, y: 0, z: 1 });
  expect(upperCount).toBe(2);
  expect(destinationWasCollapsed).toBe(true);
  expect(container.querySelector('[data-node-id="1"] details').open).toBe(true);
  expect(container.querySelector('[data-node-id="2"] details').open).toBe(
    false,
  );
  expect([focusOnThree, focusOnFour, focusOnZero, focusOnOne]).toEqual([
    '3',
    '4',
    '0',
    '1',
  ]);
  expect(focusedBounds.top).toBeGreaterThanOrEqual(panelBounds.top - 1);
  expect(focusedBounds.top).toBeLessThan(panelBounds.bottom);
  expect(store.getState().nodeNavigation.sequence).toBe(firstSequence + 1);
  expect(store.getState().selection).toEqual({ x: 1, y: 0, z: 0 });
  expect(store.getState().map).toBe(model);
  expect(store.getState().showNodes).toBe(false);
  expect(canvas.element().getContext('2d').getTransform().a).toBe(zoom);
  expect(container.querySelectorAll('[data-node-id]')).toHaveLength(3);
  expect(container.textContent).toContain('Node 99 — invalid target');
  expect(
    container.querySelector('button[aria-label="Go to node 99"]'),
  ).toBeNull();
  expect(container.querySelector('button[aria-label*="exit"]')).toBeNull();
});

async function mountFragment(decoded, openFragment = true) {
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
    if (openFragment) {
      await store.getState().openFragment(decoded.id);
    }
  });

  return store;
}

async function clickTile(canvas, x, y, z) {
  await act(async () => {
    await Promise.all(
      container
        .getAnimations({ subtree: true })
        .map((animation) => animation.finished),
    );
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
