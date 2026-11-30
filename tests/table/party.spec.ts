import { expect, test } from '@playwright/test';

/**
 * Offline Stage 1300: the book carries every party size its campaign is written for. The DM picks
 * how many play on the front page; the heroes and the fights follow, and the choice stays.
 */
test('the DM picks the party size and the book follows', async ({ page }) => {
  await page.goto('/#dm-lighthouse');
  const sizes = page.getByRole('group', { name: 'Сколько игроков за столом' });
  await expect(sizes.getByRole('button')).toHaveText(['3', '4']);
  await expect(sizes.getByRole('button', { name: '4' })).toHaveAttribute('aria-pressed', 'true');
  // Every hero's page: the heroes' spreads, turned until the part ends.
  const heroNames = async () => {
    await page.locator('.bookmark[data-part="heroes"]').click();
    const names: string[] = [];
    for (let i = 0; i < 6; i += 1) {
      names.push(...(await page.locator('.hero-page h3').allTextContents()));
      const head = await page.locator('.dm-running:not(.is-narrow)').textContent();
      if (!head?.includes('Герои')) break;
      await page.keyboard.press('ArrowRight');
    }
    return [...new Set(names)];
  };
  expect(await heroNames()).toContain('Мика Переплёт');

  const front = () => page.getByRole('button', { name: 'Начало', exact: true }).click();
  await front();
  await sizes.getByRole('button', { name: '3' }).click();
  await expect(sizes.getByRole('button', { name: '3' })).toHaveAttribute('aria-pressed', 'true');
  expect(await heroNames()).not.toContain('Мика Переплёт');

  await page.reload();
  await front();
  await expect(
    page
      .getByRole('group', { name: 'Сколько игроков за столом' })
      .getByRole('button', { name: '3' }),
  ).toHaveAttribute('aria-pressed', 'true');
});
