import { expect, test } from '@playwright/test';

test('adds a card and a sealed product, then shows the collection value', async ({ page }) => {
  await page.goto('/collection');
  await expect(page).toHaveURL(/\/login\?next=%2Fcollection/);

  await page.getByLabel('E-mail').fill('lea.martin@demo.pokecard.local');
  await page.getByLabel('Mot de passe').fill('DemoCollector!2026');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.getByRole('heading', { name: 'Collection' })).toBeVisible();

  await page.goto('/cards?name=Dracaufeu&set=base1');
  await page.getByRole('link', { name: /Dracaufeu/ }).click();
  await page.getByRole('button', { name: 'Ajouter à la collection' }).first().click();
  await expect(page.getByText('Ajouté à la collection.').first()).toBeVisible();

  await page.goto('/sealed');
  await page.getByRole('textbox', { name: 'Nom' }).fill('30th Celebration Booster');
  await page.getByRole('button', { name: 'Rechercher' }).click();
  await page.getByRole('link', { name: '30th Celebration Booster', exact: true }).click();
  await page.getByRole('button', { name: 'Ajouter à la collection' }).click();
  await expect(page.getByText('Ajouté à la collection.')).toBeVisible();

  await page
    .getByRole('navigation', { name: 'Navigation principale' })
    .getByRole('link', { name: 'Collection' })
    .click();
  await expect(page.getByRole('heading', { name: 'Collection' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Dracaufeu' })).toBeVisible();
  await expect(page.getByRole('link', { name: '30th Celebration Booster' })).toBeVisible();
  await expect(page.getByText(/^\d+\.\d{2} €$/).first()).toBeVisible();
  const source = page.getByRole('link', { name: 'Voir les offres sur Cardmarket' }).first();
  await expect(source).toHaveAttribute('href', /language=2/);
  const auction = page.getByRole('link', { name: 'Voir les enchères eBay' }).first();
  await expect(auction).toHaveAttribute('href', /ebay\.fr\/sch\/i\.html/);
  await expect(auction).toHaveAttribute('href', /LH_Auction=1/);
  await expect(auction).toHaveAttribute('href', /Near\+Mint|neuf/);
  await page.getByLabel('Prix vérifié').first().fill('18.50');
  await page.getByRole('button', { name: 'Enregistrer' }).first().click();
  await expect(page.getByText('Prix vérifié').first()).toBeVisible();
  await expect(page.getByText('Vérifié le')).toBeVisible();
  await page.getByLabel('Prix vérifié').first().fill('');
  await page.getByRole('button', { name: 'Enregistrer' }).first().click();
  await expect(page.getByText('Prix de référence').first()).toBeVisible();
});
