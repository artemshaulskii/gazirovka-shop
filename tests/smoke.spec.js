import { test, expect } from '@playwright/test';

test('лендинг открывается без ошибок в консоли', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
  });

  await page.goto('/');

  await expect(page.locator('canvas#webgl')).toBeAttached();
  await expect(page.locator('#hero')).toBeVisible();
  // секции, наполняемые из src/flavors.js
  await expect(page.locator('#flavorPanels .flavor-panel').first()).toBeAttached();
  await expect(page.locator('#flavorChips button, #flavorChips label').first()).toBeAttached();

  expect(errors).toEqual([]);
});

test('добавление в корзину увеличивает счётчик', async ({ page }) => {
  await page.goto('/');
  await page.locator('#addToCart').scrollIntoViewIfNeeded();
  await expect(page.locator('#cartCount')).toHaveText('0');
  await page.locator('#addToCart').click();
  await expect(page.locator('#cartCount')).not.toHaveText('0');
});
