import { expect, test } from '@playwright/test';

/**
 * Offline Stage 1250: a fight at the table. Started from the book, it rolls initiative for all and
 * goes to the TV — the map, the figures, whose turn, never a hit point; the DM keeps foes' hit
 * points and turns; the fight survives a reload; ending it puts the place back on the TV.
 */
test('a fight from start to end, on the book and on the TV', async ({ page, context }) => {
  const tv = await context.newPage();
  await tv.setViewportSize({ width: 1280, height: 720 });
  await tv.goto('/#tv-lighthouse');

  await page.goto('/#dm-lighthouse');
  await page.locator('.bookmark[data-part="fights"]').click();
  const panel = page.locator('.fight-panel');
  await expect(panel).toBeVisible();
  await panel.getByRole('button', { name: 'Начать бой' }).click();

  const order = panel.locator('.order li');
  const figures = await order.count();
  expect(figures).toBeGreaterThan(2);
  const onTv = tv.locator('.tv .tv-stage > :not(.is-leaving) .board [data-token]');
  await expect(onTv).toHaveCount(figures);
  await expect(tv.locator('.tv')).not.toContainText(/\d+\s*\/\s*\d+/);

  // A foe hurt by 5, the turn passed on.
  const foe = order.filter({ has: page.locator('[data-delta="-5"]') }).first();
  const before = Number(await foe.locator('.hp b').textContent());
  await foe.locator('[data-delta="-5"]').click();
  await expect(
    panel
      .locator('.order li')
      .filter({ hasText: (await foe.locator('.order-who span').textContent()) ?? '' })
      .first()
      .locator('.hp b'),
  ).toHaveText(String(Math.max(0, before - 5)));
  await panel.getByRole('button', { name: 'Следующий ход' }).click();
  await expect(panel.locator('.order li.is-turn')).not.toHaveCount(0);

  // A reload keeps the fight.
  await page.reload();
  await expect(page.locator('.fight-panel .order li')).toHaveCount(figures);

  await page.locator('.fight-panel').getByRole('button', { name: 'Закончить' }).click();
  await expect(
    page.locator('.fight-panel').getByRole('button', { name: 'Начать бой' }),
  ).toBeVisible();
  await expect(onTv).toHaveCount(0);
});
