import { expect, test } from '@playwright/test';

test('shows the best deals tab and the homepage preview', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Meilleures affaires' })).toBeVisible();
  await page.getByRole('link', { name: 'Voir toutes les baisses' }).click();
  await expect(page.getByRole('heading', { name: 'Meilleures affaires' })).toBeVisible();
  await expect(
    page.getByText('La liste ne dépend pas de votre collection.', { exact: false }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Cartes' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Produits scellés' })).toBeVisible();
  const source = page.getByRole('link', { name: 'Voir les offres sur Cardmarket' }).first();
  if (await source.count()) {
    await expect(source).toHaveAttribute('href', /cardmarket\.com.*language=/);
  }

  await page.goto('/');
  await page
    .getByRole('navigation', { name: 'Navigation principale' })
    .getByRole('link', { name: 'Meilleures affaires' })
    .click();
  await expect(page).toHaveURL(/\/deals$/);
});
