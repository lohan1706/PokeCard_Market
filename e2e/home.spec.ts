import { expect, test } from '@playwright/test';

test('the infrastructure home page renders', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'PokéCard Market' })).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Navigation principale' });
  await expect(nav).toBeVisible();
  await nav.getByRole('link', { name: 'Cartes' }).click();
  await expect(page.getByRole('heading', { name: 'Cartes' })).toBeVisible();
  await nav.getByRole('link', { name: 'Produits scellés' }).click();
  await expect(page.getByRole('heading', { name: 'Produits scellés' })).toBeVisible();
  await nav.getByRole('link', { name: 'Cartes' }).click();
  await expect(page.getByRole('heading', { name: 'Cartes' })).toBeVisible();
});
