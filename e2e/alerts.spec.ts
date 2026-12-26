import { expect, test } from '@playwright/test';

test('creates a price alert and shows the notification', async ({ page }) => {
  await page.goto('/alerts');
  await expect(page).toHaveURL(/\/login\?next=%2Falerts/);

  const email = `e2e.alert.${Date.now()}@auth.test`;
  await page.goto('/register');
  await page.getByLabel('Nom affiché').fill('Alerte E2E');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Mot de passe').fill('Motdepasse1');
  await page.getByRole('button', { name: 'Créer le compte' }).click();
  await expect(page.getByRole('heading', { name: 'Connexion' })).toBeVisible();
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Mot de passe').fill('Motdepasse1');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.getByRole('heading', { name: 'Tableau de bord' })).toBeVisible();

  await page.goto('/cards?name=Dracaufeu&set=base1&language=fr');
  await page.getByRole('link', { name: /Dracaufeu/ }).click();
  await page.getByLabel('Seuil (€)').first().fill('9999');
  await page.getByRole('button', { name: 'Créer l’alerte' }).first().click();
  await expect(page.getByText('Alerte enregistrée.').first()).toBeVisible();

  await page.goto('/alerts');
  await expect(page.getByRole('heading', { name: 'Alertes' })).toBeVisible();
  await expect(page.getByText('Dracaufeu').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Marquer comme lue' })).toBeVisible();

  await page.goto('/sealed');
  await page.getByRole('textbox', { name: 'Nom' }).fill('30th Celebration Booster');
  await page.getByRole('button', { name: 'Rechercher' }).click();
  await page.getByRole('link', { name: '30th Celebration Booster', exact: true }).click();
  await page.getByLabel('Seuil (€)').fill('99999');
  await page.getByRole('button', { name: 'Créer l’alerte' }).click();
  await expect(page.getByText('Alerte enregistrée.')).toBeVisible();
  await page.goto('/alerts');
  await expect(page.getByText('30th Celebration Booster').first()).toBeVisible();
});
