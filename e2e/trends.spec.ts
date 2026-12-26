import { expect, test } from '@playwright/test';

test('shows market trends from the last two price readings', async ({ page }) => {
  await page.goto('/trends');
  await expect(page.getByRole('heading', { name: 'Tendances' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Cartes' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Produits scellés' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Hausses' }).first()).toBeVisible();
  const source = page.getByRole('link', { name: 'Voir les offres sur Cardmarket' }).first();
  if (await source.count()) {
    await expect(source).toHaveAttribute('href', /cardmarket\.com.*language=/);
  }
});
