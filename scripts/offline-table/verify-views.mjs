/* global document -- Playwright evaluates browser callbacks in the page. */
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { expect } from '@playwright/test';

export async function snapshot(page, name, fullPage = false) {
  const arg = process.argv.indexOf('--previews');
  if (arg < 0) return;
  const directory = process.argv[arg + 1];
  await mkdir(directory, { recursive: true });
  await page.screenshot({ path: join(directory, name + '.png'), fullPage });
}

export async function checkPages(dm) {
  const titles = new Set();
  for (let i = 0; i < 36; i++) {
    titles.add(await dm.locator('h1').textContent());
    await expect(dm.locator('.read-aloud')).not.toBeEmpty();
    await dm.getByRole('button', { name: 'За ширмой', exact: true }).click();
    await expect(dm.locator('#page-body')).toContainText('Как вести сцену');
    await dm.getByRole('button', { name: 'Материалы', exact: true }).click();
    await expect(dm.locator('.person').first()).toBeVisible();
    assert.ok(
      await dm
        .locator('.person img')
        .first()
        .evaluate(async (img) => {
          await img.decode();
          return img.naturalWidth > 0;
        }),
    );
    await expect(dm.locator('#page-body')).not.toContainText('undefined');
    if (i !== 35) await dm.getByRole('button', { name: 'Следующая сцена' }).click();
  }
  assert.equal(titles.size, 36);
  await expect(dm.getByText('Варианты финала кампании')).toBeVisible();
  await dm.getByRole('button', { name: 'Оглавление' }).click();
  await dm.locator('[data-scene-link]').first().click();
}

export async function checkFrames(dm, tv) {
  await dm.getByRole('button', { name: 'Телевизор', exact: true }).click();
  const dialog = dm.getByRole('dialog');
  for (const [kind, selector] of [
    ['map', '.frame-map'],
    ['battle', '.battle-view'],
    ['portrait', '.frame-portrait'],
    ['event', '.frame-event'],
  ]) {
    await dialog.locator(`[data-kind="${kind}"]`).click();
    await expect(dialog.locator(selector)).toBeVisible();
    if (kind === 'event') await dialog.locator('select').selectOption({ index: 1 });
    await dialog.getByRole('button', { name: 'Показать на ТВ' }).click();
    await expect(tv.locator(selector)).toBeVisible();
    if (kind === 'battle') {
      await expect(tv.locator('.battle-token.active img')).toHaveAttribute('alt', 'Финн Меднолист');
      await dialog.getByRole('button', { name: 'Следующий ход' }).click();
      await expect(tv.locator('.battle-token.active img')).toHaveAttribute(
        'alt',
        'Тэс Быстрый Стежок',
      );
      assert.ok(
        await tv.locator('#frame').evaluate((f) => !f.innerText.includes('Только если игроки')),
      );
    }
    if (kind === 'portrait')
      await expect(tv.locator('#frame')).toContainText('Капитан Руна Чайная');
    if (kind === 'event') await expect(tv.locator('#frame')).toContainText('Дорогие друзья');
  }
  await dialog.getByRole('button', { name: 'Скрыть показ' }).click();
  await expect(tv.locator('.frame-idle')).toBeVisible();
  await dialog.getByRole('button', { name: 'Закрыть', exact: true }).click();
  await dm.getByRole('button', { name: 'Показать сцену на ТВ' }).click();
  await expect(tv.locator('.frame-place')).toBeVisible();
  await tv.bringToFront();
  await tv.getByRole('button', { name: 'Во весь экран' }).focus();
  await tv.getByRole('button', { name: 'Во весь экран' }).click();
  await expect
    .poll(() =>
      tv.evaluate(() => Boolean(document.fullscreenElement || document.webkitFullscreenElement)),
    )
    .toBe(true);
  await tv.evaluate(() =>
    document.fullscreenElement ? document.exitFullscreen() : document.webkitExitFullscreen(),
  );
}

export async function checkMotion(dm, tv) {
  for (const page of [dm, tv]) await page.emulateMedia({ reducedMotion: 'no-preference' });
  await dm.getByRole('button', { name: 'Кубики', exact: true }).click();
  await dm.getByLabel('2d6', { exact: true }).check();
  await dm.getByLabel('Модификатор').fill('-2');
  await dm.getByLabel('Всем на ТВ').check();
  await dm.getByRole('button', { name: 'Бросить', exact: true }).click();
  await expect(tv.locator('.dice-stage[data-state="rolling"]').first()).toBeVisible();
  await expect(tv.locator('.frame-place img')).toBeVisible();
  await expect(tv.locator('#throw')).toHaveCSS('background-image', /gradient/);
  await snapshot(tv, 'tv-roll');
  await expect(dm.locator('[data-roll-result]')).toHaveAttribute('data-total', /\d+/, {
    timeout: 15000,
  });
  const faces = (page) =>
    page.locator('.dice-stage').evaluateAll((ss) => ss.map((s) => Number(s.dataset.face)));
  const dmFaces = await faces(dm);
  assert.equal(dmFaces.length, 2);
  assert.ok(dmFaces.every((face) => face >= 1 && face <= 6));
  await expect(tv.locator('[data-roll-result]')).toHaveAttribute(
    'data-total',
    String(dmFaces[0] + dmFaces[1] - 2),
    { timeout: 15000 },
  );
  assert.deepEqual(await faces(tv), dmFaces);
  await dm.getByRole('button', { name: 'Закрыть результат' }).click();
  await expect(tv.locator('#throw')).toBeHidden({ timeout: 12000 });
  await expect(tv.locator('.frame-place')).toBeVisible();
  for (const page of [dm, tv]) await page.emulateMedia({ reducedMotion: 'reduce' });
}
