import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { createEditorStore } from '../state/editor.js';
import { EditorContext } from './editorContext.js';
import { NodeInspector } from './NodeInspector.jsx';

let root;
let container;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

afterEach(async () => {
  await act(() => root?.unmount());
  container?.remove();
});

it.each([
  [0, 'None', 'Very Low'],
  [1, 'Low', 'Low'],
  [3, 'Low', 'Low'],
  [4, 'Med', 'Med'],
  [7, 'Med', 'Med'],
  [8, 'High', 'High'],
  [10, 'High', 'High'],
  [11, 'Extended', 'Extended'],
  [255, 'Extended', 'Extended'],
])(
  'NodeInspector_Priority%s_DisplaysNumericValuesAndSemanticBands',
  async (value, spawn, patrol) => {
    // Arrange
    const node = createNode({ spawnPriority: value, patrolPriority: value });
    // Act
    await renderInspector(node);
    // Assert
    expect(readField('Spawn Priority')).toBe(`${value} - ${spawn}`);
    expect(readField('Patrol Priority')).toBe(`${value} - ${patrol}`);
    expect(readField('Node Rank')).toBe('2 - Soldier');
    expect(container.querySelectorAll('dt')).toHaveLength(6);
  },
);

it.each([
  [0, false, 'None'],
  [5, true, 'Target'],
  [1, false, 'Not a target'],
  [255, false, 'Not a target'],
])(
  'NodeInspector_BaseAttack%s_UsesTheOxceTargetMeaning',
  async (reserved, baseAttackTarget, name) => {
    // Arrange
    const node = createNode({ reserved, baseAttackTarget });
    // Act
    await renderInspector(node);
    // Assert
    expect(readField('Base Attack')).toBe(`${reserved} - ${name}`);
    expect(container.textContent).not.toContain('Base-attack target');
  },
);

it('NodeInspector_Type_ShowsUppercaseHexAndTagsIncludingDangerousAndUnknownBits', async () => {
  // Arrange
  const node = createNode({
    type: 143,
    rank: 255,
    rankName: 'Unknown',
    flags: { flyingOnly: true, smallOnly: true, dangerous: true, unknown: 136 },
  });
  // Act
  await renderInspector(node);
  // Assert
  expect(readField('Node Rank')).toBe('255 - Unknown');
  expect(container.querySelector('code').textContent).toBe('0x8F');
  expect(
    [...container.querySelectorAll('[aria-label="Type tags"] li')].map(
      (tag) => tag.textContent,
    ),
  ).toEqual([
    'Flying units',
    'Small units',
    'Dangerous',
    'Unknown 0x08',
    'Unknown 0x80',
  ]);
  expect(container.querySelector('[data-flag="0x04"]').title).toContain(
    'stored RMP value',
  );
});

it('NodeInspector_UnrestrictedType_ShowsAnEmptyFieldWithoutInventedFlags', async () => {
  // Arrange
  const node = createNode();
  // Act
  await renderInspector(node);
  // Assert
  expect(container.querySelector('code').textContent).toBe('0x00');
  expect(
    [...container.querySelectorAll('[aria-label="Type tags"] li')].map(
      (tag) => tag.textContent,
    ),
  ).toEqual([]);
  expect(container.textContent).toContain('No flags');
  expect(
    container
      .querySelector('[aria-label="Type tags"]')
      .parentElement.getBoundingClientRect().height,
  ).toBe(35);
});

it('NodeInspector_AllTypeBits_WrapsAndGrowsBeyondOneRowWithExactlyOneTagPerFlag', async () => {
  // Arrange
  const node = createNode({
    type: 255,
    flags: { flyingOnly: true, smallOnly: true, dangerous: true, unknown: 248 },
  });
  // Act
  await renderInspector(node);
  const list = container.querySelector('[aria-label="Type tags"]');
  const tags = [...list.querySelectorAll('li')];
  const field = list.parentElement.getBoundingClientRect();
  // Assert
  expect(tags.map((tag) => tag.dataset.flag)).toEqual([
    '0x01',
    '0x02',
    '0x04',
    '0x08',
    '0x10',
    '0x20',
    '0x40',
    '0x80',
  ]);
  expect(
    new Set(tags.map((tag) => tag.getBoundingClientRect().top)).size,
  ).toBeGreaterThan(1);
  expect(field.height).toBeGreaterThan(35);
  expect(
    tags.every((tag) => tag.getBoundingClientRect().right <= field.right),
  ).toBe(true);
});

it('NodeInspector_DirectionalExits_UsesNonClickableCompassBadgesWithAccessibleNames', async () => {
  // Arrange
  const directions = ['West', 'South', 'North', 'East'];
  const node = createNode({
    links: directions.map((direction, slot) => ({
      slot,
      kind: 'exit',
      direction,
    })),
  });
  // Act
  await renderInspector(node);
  const badges = [...container.querySelectorAll('svg[role="img"]')];
  // Assert
  expect(badges.map((badge) => badge.getAttribute('aria-label'))).toEqual([
    'West exit',
    'South exit',
    'North exit',
    'East exit',
  ]);
  expect(
    badges.map((badge) => badge.querySelector('text').textContent),
  ).toEqual(['W', 'S', 'N', 'E']);
  expect(container.querySelectorAll('button')).toHaveLength(0);
});

it('NodeInspector_CollapseControl_LeavesOnlyHeaderAndExpandsWithKeyboard', async () => {
  // Arrange
  const store = await renderInspector(createNode({ id: 5 }));
  const section = container.querySelector('[data-node-id="5"]');
  const details = section.querySelector('details');
  const summary = section.querySelector('summary');
  const expandedHeight = section.getBoundingClientRect().height;
  const initiallyOpen = details.open;
  // Act
  await act(async () => {
    await userEvent.click(summary);
  });
  const closed = details.open;
  const collapsedAria = summary.getAttribute('aria-expanded');
  const collapsedHeight = section.getBoundingClientRect().height;
  await act(() => store.getState().setInspectorOpen(false));
  await act(() => store.getState().setInspectorOpen(true));
  const stillClosed = details.open;
  await act(async () => {
    summary.focus();
    await userEvent.keyboard(' ');
  });
  // Assert
  expect(initiallyOpen).toBe(true);
  expect(closed).toBe(false);
  expect(collapsedAria).toBe('false');
  expect(stillClosed).toBe(false);
  expect(collapsedHeight).toBeLessThan(expandedHeight / 2);
  expect(details.open).toBe(true);
  expect(summary.getAttribute('aria-expanded')).toBe('true');
  expect(section.getBoundingClientRect().height).toBe(expandedHeight);
});

function createNode(overrides = {}) {
  return {
    id: 0,
    x: 0,
    y: 0,
    z: 0,
    hasSpawn: false,
    spawnPriority: 0,
    rank: 2,
    rankName: 'Soldier',
    patrolPriority: 0,
    reserved: 0,
    baseAttackTarget: false,
    type: 0,
    flags: {
      flyingOnly: false,
      smallOnly: false,
      dangerous: false,
      unknown: 0,
    },
    links: [],
    ...overrides,
  };
}

async function renderInspector(node) {
  const map = {
    id: 'TEST',
    width: 1,
    height: 1,
    levels: 1,
    nodeTiles: { '0,0,0': { nodes: [node] } },
  };
  const store = createEditorStore({
    loadFragment: async () => ({ map, assets: {} }),
    selectTile: (_map, coordinates) => coordinates,
  });
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () => {
    root.render(
      <EditorContext value={store}>
        <NodeInspector />
      </EditorContext>,
    );
    await store.getState().openFragment('TEST');
    store.getState().selectTile({ x: 0, y: 0 });
  });

  return store;
}

function readField(name) {
  return [...container.querySelectorAll('dt')].find(
    (term) => term.textContent === name,
  )?.nextElementSibling.textContent;
}
