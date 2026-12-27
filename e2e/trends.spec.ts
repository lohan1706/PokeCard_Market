import { expect, test } from '@playwright/test';

test('hides the trends tab', async ({ page }) => {
  await page.goto('/');
  await expect(
    page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('link', {
      name: 'Tendances',
    }),
  ).toHaveCount(0);

  await page.goto('/trends');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { name: 'PokéCard Market' })).toBeVisible();
});
