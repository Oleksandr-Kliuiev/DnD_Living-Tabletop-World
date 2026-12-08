import { expect, test } from '@playwright/test';

import { missingBookFiles, onDemandBook, waitForOfflineWorker } from './offline-book.ts';

// Playwright installs this binding on every document in the test page.
declare function holdLastBookFile(): Promise<void>;

for (const reload of [false, true]) {
  test(`the opened book finishes saving on the shelf${reload ? ' after a reload' : ''}`, async ({
    page,
    request,
  }) => {
    const book = await onDemandBook(page, request);
    const filesUrl = `/packs/${book.id}/files.json`;
    const files = (await (await request.get(filesUrl)).json()) as string[];
    const last = files.at(-1);
    if (!last || !files.includes('book.json')) throw new Error('missing book files');
    const gate = Promise.withResolvers<undefined>();
    const started = Promise.withResolvers<undefined>();
    await page.exposeFunction('holdLastBookFile', () => {
      started.resolve(undefined);
      return gate.promise;
    });
    // Pause the page's last cache write. Its worker continues to serve the real application offline.
    await page.addInitScript((lastFile) => {
      // eslint-disable-next-line @typescript-eslint/unbound-method -- the wrapper forwards the original Cache receiver.
      const add = Cache.prototype.addAll;
      Cache.prototype.addAll = async function (inputs: Iterable<RequestInfo>) {
        const batch = [...inputs];
        if (
          batch.some(
            (input) =>
              new URL(input instanceof Request ? input.url : input, location.href).pathname ===
              lastFile,
          )
        ) {
          await holdLastBookFile();
        }
        return add.call(this, batch);
      };
    }, `/packs/${book.id}/${last}`);
    try {
      await page.goto('/');
      const tile = page.locator(`.shelf-book[data-book="${book.id}"]`);
      await expect(tile.locator('[data-keep]')).toBeVisible();
      await waitForOfflineWorker(page);
      await tile.getByRole('link', { name: 'Книга мастера' }).click();
      await page.getByRole('link', { name: 'К выбору книги' }).waitFor();
      await started.promise;
      await expect
        .poll(() =>
          page.evaluate(
            async (id) =>
              Boolean(await (await caches.open('ltw-table-books')).match(`packs/${id}/book.json`)),
            book.id,
          ),
        )
        .toBe(true);
      await page.getByRole('link', { name: 'К выбору книги' }).click();
      await expect(tile).toBeVisible();
      if (reload) {
        await page.reload({ waitUntil: 'domcontentloaded' });
        await expect(tile).toBeVisible();
      }
      await expect(tile.locator('.is-kept')).toHaveCount(0);
      gate.resolve(undefined);
      await expect(tile.locator('.is-kept')).toHaveText('Сохранена для игры без сети', {
        timeout: 45_000,
      });
      const version = await page.evaluate(
        async (id) =>
          (await (await caches.open('ltw-table-books')).match(`packs/${id}/.kept-version`))?.text(),
        book.id,
      );
      expect(version).toBe(book.version);
      expect(await missingBookFiles(page, book.id, files)).toEqual([]);
      await page.context().setOffline(true);
      await page.reload();
      await tile.getByRole('link', { name: 'Книга мастера' }).click();
      await expect(page.locator('.dm .spread')).toBeVisible();
    } finally {
      gate.resolve(undefined);
    }
  });
}
