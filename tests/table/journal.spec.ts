import { expect, test } from '@playwright/test';

/**
 * Offline Stage 1380 (ADR 0082): the evening's log written by the book itself, «в прошлый раз» when
 * the book opens on a new evening, and the pace line on a scene.
 */
test('a book opened on a new evening tells what happened last time and opens where it stopped', async ({
  page,
}) => {
  const day = Date.now() - 26 * 3_600_000;
  const lines = [
    { at: day, kind: 'scene', text: 'Вечер первый', leaf: 'chapter:1', chapter: 1 },
    { at: day + 600_000, kind: 'fight', text: 'Бой «Смотрители причала» окончен: раундов 3' },
    {
      at: day + 1_800_000,
      kind: 'scene',
      text: 'Вечер первый · вторая сцена',
      leaf: 'scene:1:1',
      chapter: 1,
    },
  ];
  await page.addInitScript((seed) => {
    if (sessionStorage.getItem('seeded')) return;
    localStorage.setItem('ltw-table:journal:lighthouse', JSON.stringify(seed));
    sessionStorage.setItem('seeded', '1');
  }, lines);
  await page.goto('/#dm-lighthouse');
  await expect(page.locator('.toast')).toContainText('Прошлый вечер за столом');
  await page.locator('.toast').getByRole('button', { name: 'В прошлый раз' }).click();
  const slip = page.getByRole('dialog', { name: 'Журнал вечеров' });
  const last = slip.locator('.last-time');
  await expect(last).toContainText('Остановились: Вечер первый · вторая сцена');
  await expect(last).toContainText('Бой «Смотрители причала» окончен');
  await last.getByRole('button', { name: 'Открыть, где остановились' }).click();
  await expect(slip).toHaveCount(0);
  await expect(page.locator('.page.left .page-body')).toContainText('Сцена 2 из');

  // Going on from the middle of a chapter is on time, not «ahead».
  await expect(page.locator('.pace')).toContainText('в графике');
});

test('the log writes the story’s spreads and the TV, and the pace begins again on a press', async ({
  page,
}) => {
  await page.goto('/#dm-lighthouse');
  await page.locator('.bookmark[data-part="story"]').click();
  await page.locator('[data-act="next"]').click();
  await expect(page.locator('.pace')).toBeVisible();
  await page.locator('.page.right .cast').first().click();
  await page.getByRole('button', { name: 'Журнал вечеров' }).click();
  const evening = page
    .getByRole('dialog', { name: 'Журнал вечеров' })
    .locator('.journal-evening')
    .first();
  await expect(evening.locator('li[data-kind="scene"]')).toHaveCount(2);
  await expect(evening.locator('li[data-kind="tv"]').first()).toContainText('На ТВ:');
  await page.keyboard.press('Escape');

  await page.locator('[data-act="next"]').click();
  await page.getByRole('button', { name: 'С этой минуты' }).click();
  await expect(page.locator('.pace')).toContainText('в графике');
});
