import { fileURLToPath } from 'node:url';

import { expect, test } from '@playwright/test';

/**
 * Offline Stage 1210: the local client's frame. The starter book is on the shelf; a second book
 * added from its `.ltwbook` file opens with every picture; the table's state goes out as a file;
 * after one open the app and both books open again with no network.
 */
const crown = fileURLToPath(
  new URL('../../apps/table/packs-out/marrow-crown.ltwbook', import.meta.url),
);

test('the shelf, a book added from a file, its pictures and the state file', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.shelf-book')).toHaveCount(1);
  await expect(page.getByRole('link', { name: 'Книга мастера' })).toBeVisible();

  await page.locator('input[data-add]').setInputFiles(crown);
  await expect(page.getByRole('status')).toHaveText(/«Корона из чужих костей» добавлена/);
  await expect(page.locator('.shelf-book')).toHaveCount(2);

  await page.goto('/#dm-marrow-crown');
  await expect(page.locator('.dm .spread')).toBeVisible();
  await expect(page.locator('.tray .die-art img')).toHaveCount(7);
  const broken = await page
    .locator('.dm img')
    .evaluateAll(
      (images) =>
        images.filter(
          (image) =>
            (image as HTMLImageElement).complete && (image as HTMLImageElement).naturalWidth === 0,
        ).length,
    );
  expect(broken).toBe(0);

  await page.goto('/');
  const [saved] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Сохранить состояние в файл' }).click(),
  ]);
  expect(saved.suggestedFilename()).toMatch(/^стол-\d{4}-\d{2}-\d{2}\.json$/);
});

test('a file that is not a book is refused with a reason', async ({ page }) => {
  await page.goto('/');
  await page.locator('input[data-add]').setInputFiles({
    name: 'notes.ltwbook',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from('PK not a book'),
  });
  await expect(page.getByRole('status')).toHaveText('Это не файл книги (.ltwbook).');
  await expect(page.locator('.shelf-book')).toHaveCount(1);
});

test('after one open the app and an added book open with no network', async ({
  page,
  context,
  browserName,
}) => {
  // Playwright's WebKit runs no service worker; Safari does. The cache is checked in Chromium.
  test.skip(browserName !== 'chromium', 'service workers run in Chromium under Playwright');
  await page.goto('/');
  await page.locator('input[data-add]').setInputFiles(crown);
  await expect(page.locator('.shelf-book')).toHaveCount(2);
  await expect
    .poll(() =>
      page.evaluate(async () => Boolean((await navigator.serviceWorker.getRegistration())?.active)),
    )
    .toBe(true);
  await expect.poll(() => page.evaluate(async () => (await caches.keys()).length)).toBe(1);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('.shelf-book')).toHaveCount(2);
  await page.goto('/#dm-lighthouse');
  await expect(page.locator('.dm .spread')).toBeVisible();
  await page.goto('/#player-marrow-crown-nika-torn');
  await expect(page.locator('.skills img')).toHaveCount(18);
});
