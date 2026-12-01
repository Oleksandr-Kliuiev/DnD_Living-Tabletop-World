import { expect, test } from '@playwright/test';

/**
 * Players' rolls on the TV (ADR 0077): the DM's book puts its room into a hero's QR code; a phone
 * (another browser, no shared storage) opens the code, rolls, and the throw lands on the TV with the
 * hero's name. With «На ТВ» off the roll stays on the phone.
 */
test('a player’s roll from the phone lands on the TV with the hero’s name', async ({
  page,
  context,
  browser,
}) => {
  const tv = await context.newPage();
  await tv.setViewportSize({ width: 1280, height: 720 });
  await tv.goto('/#tv-lighthouse');
  await expect(tv.locator('.tv .tv-stage > *')).toBeVisible();

  await page.goto('/#dm-lighthouse');
  await page.locator('.bookmark[data-part="heroes"]').click();
  const link = (await page.locator('.hero-page svg.qr').first().getAttribute('data-link')) ?? '';
  expect(link).toMatch(/~[A-Za-z0-9_-]{22}$/);
  const name = (await page.locator('.hero-page h3').first().textContent()) ?? '';

  const phoneContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const phone = await phoneContext.newPage();
  await phone.goto(`/${link.slice(link.indexOf('#'))}`);
  await expect(phone.locator('.hero-name-plate h1')).toHaveText(name);
  const toTv = phone.getByRole('button', { name: 'На ТВ' });
  await expect(toTv).toHaveAttribute('aria-pressed', 'true');

  await phone.getByRole('button', { name: /^Атлетика/ }).click();
  const total = phone.locator('.throw.is-done [data-roll-result]');
  await expect(total).toHaveText(/^-?\d+$/, { timeout: 20_000 });
  const value = await total.textContent();

  const onTv = tv.locator('.throw');
  await expect(onTv.locator('.throw-caption')).toContainText(name, { timeout: 10_000 });
  await expect(onTv.locator('.throw-caption h2')).toHaveText('Атлетика');
  await expect(onTv.locator('[data-roll-result]')).toHaveText(value ?? '', { timeout: 20_000 });
  await expect(phone.locator('.tv-heard')).toBeHidden();

  // A secret roll: «На ТВ» off, the TV stays quiet.
  await expect(tv.locator('.throw')).toHaveCount(0, { timeout: 15_000 });
  await phone.getByRole('button', { name: 'Закрыть результат' }).click();
  await toTv.click();
  await expect(toTv).toHaveAttribute('aria-pressed', 'false');
  await phone.getByRole('button', { name: /^Скрытность/ }).click();
  await expect(phone.locator('.throw.is-done [data-roll-result]')).toHaveText(/^-?\d+$/, {
    timeout: 20_000,
  });
  await tv.waitForTimeout(1500);
  await expect(tv.locator('.throw')).toHaveCount(0);
  await phoneContext.close();
});

test('with the book closed the phone says to say the number aloud', async ({ browser, page }) => {
  await page.goto('/#dm-lighthouse');
  await page.locator('.bookmark[data-part="heroes"]').click();
  const link = (await page.locator('.hero-page svg.qr').first().getAttribute('data-link')) ?? '';
  await page.close();
  const phoneContext = await browser.newContext();
  const phone = await phoneContext.newPage();
  await phone.goto(`/${link.slice(link.indexOf('#'))}`);
  await phone.getByRole('button', { name: /^Атлетика/ }).click();
  await expect(phone.locator('.tv-heard')).toHaveText(/закрыта: называйте результаты вслух/, {
    timeout: 10_000,
  });
  await phoneContext.close();
});
