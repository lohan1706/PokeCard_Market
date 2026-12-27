import { expect, test } from '@playwright/test';

test('hides the best deals tab and its homepage preview', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'PokéCard Market' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Meilleures affaires' })).toHaveCount(0);
  await expect(
    page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('link', {
      name: 'Meilleures affaires',
    }),
  ).toHaveCount(0);

  await page.goto('/deals');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { name: 'PokéCard Market' })).toBeVisible();
});
