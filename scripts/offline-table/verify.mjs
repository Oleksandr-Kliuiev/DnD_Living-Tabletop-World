/* global document, innerWidth, window -- Playwright evaluates browser callbacks in the page. */
import assert from 'node:assert/strict';
import { access } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium, expect, webkit } from '@playwright/test';
import { checkFrames, checkMotion, checkPages, snapshot } from './verify-views.mjs';

const masterFile = process.argv.indexOf('--book-file');
const entry =
  masterFile < 0
    ? new URL('../../apps/web/build/index.html', import.meta.url)
    : pathToFileURL(process.argv[masterFile + 1]);
const separate = process.argv.indexOf('--player-file');
const playerEntry =
  separate < 0 ? new URL('player.html', entry) : pathToFileURL(process.argv[separate + 1]);
await access(fileURLToPath(playerEntry));
const browser = await (process.argv.includes('--webkit') ? webkit : chromium).launch();
try {
  const context = await browser.newContext({
    offline: true,
    reducedMotion: 'reduce',
    viewport: { width: 1440, height: 980 },
  });
  const attempts = [];
  const errors = [];
  const loads = new Map();
  context.on('request', (r) => {
    if (/^(https?|wss?):/.test(r.url())) attempts.push(r.url());
    if (r.resourceType() === 'script' && r.url().startsWith('file:')) {
      const p = r.frame().page();
      if (!loads.has(p)) loads.set(p, []);
      loads.get(p).push(new URL(r.url()).pathname);
    }
  });
  context.on('page', (page) => {
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('websocket', (socket) => attempts.push(socket.url()));
  });
  const dm = await context.newPage();
  await dm.goto(entry.href);
  await expect(dm.getByRole('heading', { name: 'Ваш стол на празднике' })).toBeVisible();
  await snapshot(dm, 'master');
  await checkPages(dm);
  const openedTV = dm.waitForEvent('popup');
  await dm.getByRole('button', { name: 'Показать сцену на ТВ' }).click();
  const tv = await openedTV;
  assert.ok(tv, 'The DM opens a second window for the TV');
  await expect(tv.locator('#frame')).toContainText('Фонарная Гавань');
  await checkFrames(dm, tv);
  await dm.getByRole('button', { name: 'Следующая сцена' }).click();
  await expect(dm.locator('h1')).toHaveText('Три одинаковых звона');
  await expect(tv.locator('#frame')).toContainText('Фонарная Гавань');
  await dm.getByRole('button', { name: 'Поставить закладку' }).click();
  await dm.reload();
  await expect(dm.locator('h1')).toHaveText('Три одинаковых звона');
  await dm.getByRole('button', { name: 'Оглавление' }).click();
  await expect(dm.locator('[data-scene-link]')).toHaveCount(36);
  await dm.locator('[data-scene-link]').last().click();
  await expect(dm.getByRole('button', { name: 'Следующая сцена' })).toBeDisabled();
  await dm.getByRole('button', { name: 'Телевизор', exact: true }).click();
  await dm.locator('[data-kind="event"]').click();
  await expect(dm.locator('#cast-preview')).toContainText('Возвращение домой');
  await expect(tv.locator('#frame')).toContainText('Фонарная Гавань');
  await dm.locator('[data-project]').click();
  await expect(tv.locator('.frame-illustration img')).toHaveAttribute('src', 'art/event-dawn.webp');
  await tv.locator('.frame-illustration img').evaluate((img) => img.decode());
  await dm.getByRole('button', { name: 'Закрыть', exact: true }).click();
  await dm.getByRole('button', { name: 'К закладке' }).click();
  await expect(dm.locator('h1')).toHaveText('Три одинаковых звона');
  for (const [page, id] of [
    [dm, 'dm'],
    [tv, 'tv'],
  ]) {
    await expect(page.locator('body')).toBeVisible();
    if (id === 'tv') assert.ok(!(await page.content()).includes('За ширмой'));
  }
  const popup = dm.waitForEvent('popup');
  await dm.getByRole('button', { name: 'Лист игрока' }).click();
  const player = await popup;
  await expect(player.locator('h1')).toHaveText('Ася Вереск');
  await snapshot(player, 'player-desktop');
  await player.getByRole('button', { name: 'Мудрость', exact: false }).click();
  await expect(player.locator('[data-roll-result]')).toHaveAttribute('data-total', /-?\d+/);
  await expect(player.locator('.dice-stage')).toHaveAttribute(
    'data-renderer',
    /^(webgl|canvas3d)$/,
  );
  await expect(tv.locator('#throw')).toBeHidden();
  await player.getByRole('button', { name: 'Закрыть результат' }).click();
  await dm.getByRole('button', { name: 'Показать сцену на ТВ' }).click();
  const activeTV = context
    .pages()
    .find((p) => new URL(p.url()).pathname.endsWith('/tv.html') && !p.isClosed());
  await expect(activeTV.locator('#frame')).toContainText('Фонарная Гавань');
  await checkMotion(dm, activeTV);
  await player.getByRole('button', { name: 'Кубики', exact: true }).click();
  await player.getByLabel('Всем на ТВ').check();
  await player.getByRole('button', { name: 'Бросить', exact: true }).click();
  await expect(player.locator('[data-roll-result]')).toHaveAttribute('data-total', /\d+/);
  const result = await player.locator('[data-roll-result]').getAttribute('data-total');
  await expect(activeTV.locator('[data-roll-result]')).toHaveAttribute('data-total', result);
  await expect(activeTV.locator('#throw')).toBeHidden({ timeout: 12000 });
  await expect(activeTV.locator('#frame')).toContainText('Фонарная Гавань');
  await player.setViewportSize({ width: 390, height: 844 });
  await player.getByRole('button', { name: 'Закрыть результат' }).click();
  assert.ok(await player.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const standalone = await context.newPage();
  await standalone.goto(playerEntry.href);
  await expect(standalone.locator('h1')).toBeVisible();
  await standalone.getByRole('button', { name: 'Кубики', exact: true }).click();
  await standalone.getByLabel('Всем на ТВ').check();
  const ownWindow = standalone.waitForEvent('popup');
  await standalone.getByRole('button', { name: 'Бросить', exact: true }).click();
  const soloTV = await ownWindow;
  await expect(standalone.locator('[data-roll-result]')).toHaveAttribute('data-total', /\d+/);
  const soloResult = await standalone.locator('[data-roll-result]').getAttribute('data-total');
  await expect(soloTV.locator('[data-roll-result]')).toHaveAttribute('data-total', soloResult);
  await expect(activeTV.locator('#throw')).toBeHidden();
  for (const p of [player, standalone, activeTV, soloTV]) {
    assert.ok(await p.evaluate(() => !window.DMBook && !window.Lighthouse?.people));
    assert.ok(
      !loads
        .get(p)
        .some((path) =>
          /(?:dm-book|cast\.generated|materials\.generated|scene-cues)\.js$/.test(path),
        ),
    );
  }
  await snapshot(player, 'player-phone', true);
  await snapshot(activeTV, 'tv');
  await player.getByRole('button', { name: 'Сменить героя' }).click();
  await player.getByRole('button', { name: /Финн Меднолист/ }).click();
  await expect(player.locator('h1')).toHaveText('Финн Меднолист');
  await player.getByRole('button', { name: 'Уменьшить здоровье' }).click();
  await player.reload();
  await expect(player.locator('#hero-hp')).toHaveText('30 / 31');
  await dm.setViewportSize({ width: 390, height: 844 });
  await expect(dm.locator('#spread')).toBeVisible();
  assert.ok(await dm.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(attempts, []);
  assert.deepEqual(errors, []);
  console.log('Offline book, player, public display and dice passed.');
} finally {
  await browser.close();
}
