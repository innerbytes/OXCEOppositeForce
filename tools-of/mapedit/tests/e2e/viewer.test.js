import { afterAll, beforeAll, expect, it } from 'vitest';
import { chromium } from 'playwright';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { once } from 'node:events';
import { createServerApp } from '../../src/server/app.js';
import { createBinaryFixture } from '../fixtures/ufo.js';

let temporary;
let server;
let browser;
let url;
beforeAll(async () => {
  temporary = await mkdtemp(path.join(tmpdir(), 'mapedit-e2e-'));
  const { files } = createBinaryFixture();
  files.get('ROUTES/UFO1A.RMP')[4] = 3;
  files.set('MAPS/MAP3.MAP', files.get('MAPS/UFO1A.MAP'));
  for (const [relative, bytes] of files) {
    const destination = path.join(temporary, 'game', relative);
    await mkdir(path.dirname(destination), { recursive: true });
    await writeFile(destination, bytes);
  }

  const configurationFile = path.join(temporary, 'paths.yml');
  await writeFile(
    configurationFile,
    `XCOM: ${JSON.stringify(path.join(temporary, 'game'))}\n`,
  );
  const app = await createServerApp({ configurationFile });
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  url = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch();
});
afterAll(async () => {
  await browser?.close();
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }

  if (temporary) {
    await rm(temporary, { recursive: true, force: true });
  }
});

it('Viewer_BuiltApplication_LoadsRealApiRendersAndSupportsKeyboard', async () => {
  // Arrange
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(url);
  // Act
  await page.getByRole('searchbox', { name: 'Search fragments' }).fill('UFO1A');
  const fragment = page.getByRole('treeitem', { name: 'UFO1A', exact: true });
  await fragment.focus();
  await page.keyboard.press('Enter');
  const canvas = page.getByRole('img', { name: /UFO1A isometric map/ });
  await canvas.waitFor();
  await canvas.focus();
  await page.keyboard.press('ArrowRight');
  await page
    .getByRole('complementary', { name: 'Route node inspector' })
    .waitFor();
  const groundNodes = await page
    .locator('section[aria-label^="Node "]')
    .count();
  await page.keyboard.press('PageUp');
  await page.waitForFunction(() =>
    document.querySelector('[role="status"]').textContent.includes('Z 1'),
  );
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
  await page.getByRole('button', { name: 'Fit map', exact: true }).click();
  await page.waitForFunction(() => {
    const canvas = document.querySelector('canvas');
    const pixels = canvas
      .getContext('2d')
      .getImageData(0, 0, canvas.width, canvas.height).data;

    return pixels.some((value, index) => index % 4 === 3 && value > 0);
  });
  // Assert
  expect(await page.title()).toContain('Opposite Force');
  expect(await canvas.getAttribute('aria-label')).toContain('level 1 (Z 1)');
  expect(
    await page
      .getByRole('button', { name: 'Level up', exact: true })
      .isDisabled(),
  ).toBe(true);
  expect(await page.getByRole('status').textContent()).toContain('X 1');
  expect(groundNodes).toBe(3);
  expect(await page.locator('section[aria-label^="Node "]').count()).toBe(2);
  expect(
    await page
      .getByRole('complementary', { name: 'Route node inspector' })
      .textContent(),
  ).toContain('0 - None');
  expect(errors).toEqual([]);
  for (const width of [1440, 1024, 850]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  }

  await page.close();
});

it('Viewer_NodeConnections_NavigatesThroughRealRouteDataAndReturnsWithKeyboard', async () => {
  // Arrange
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  await page.goto(url);
  await page.getByRole('searchbox', { name: 'Search fragments' }).fill('UFO1A');
  await page.getByRole('treeitem', { name: 'UFO1A', exact: true }).click();
  const canvas = page.getByRole('img', { name: /UFO1A isometric map/ });
  await canvas.focus();
  await page.keyboard.press('ArrowRight');
  const inspector = page.getByRole('complementary', {
    name: 'Route node inspector',
  });
  // Act
  await inspector
    .locator('[data-node-id="0"]')
    .getByRole('button', { name: 'Go to node 3', exact: true })
    .click();
  await page.waitForFunction(
    () => document.activeElement?.getAttribute('data-node-id') === '3',
  );
  const upperText = await inspector.innerText();
  const upperNodes = await inspector.locator('[data-node-id]').count();
  const back = inspector
    .locator('[data-node-id="3"]')
    .getByRole('button', { name: 'Go to node 0', exact: true });
  await back.focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction(
    () => document.activeElement?.getAttribute('data-node-id') === '0',
  );
  // Assert
  expect(upperText).toContain('Tile X 1 · Y 0 · Z 1');
  expect(upperNodes).toBe(2);
  expect(await inspector.innerText()).toContain('4 - Leader');
  expect(await inspector.innerText()).toContain('0x03');
  expect(await inspector.locator('[data-node-id]').count()).toBe(3);
  expect(await page.getByRole('status').textContent()).toContain('Z 0');
  await page.close();
});

it('Viewer_UnmappedFile_RemainsHiddenFromCatalogAndSearch', async () => {
  // Arrange
  const page = await browser.newPage();
  await page.goto(url);
  // Act
  await page.getByRole('searchbox', { name: 'Search fragments' }).fill('MAP3');
  await page.getByText('No fragments match “MAP3”.').waitFor();
  // Assert
  expect(
    await page.getByRole('treeitem', { name: 'MAP3', exact: true }).count(),
  ).toBe(0);
  expect(
    await page
      .getByRole('treeitem', { name: 'Other files', exact: true })
      .count(),
  ).toBe(0);
  expect(await page.getByRole('alert').count()).toBe(0);
  expect(await page.locator('canvas').count()).toBe(0);
  await page.close();
});
