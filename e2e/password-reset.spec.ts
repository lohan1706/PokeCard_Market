import { expect, test } from '@playwright/test';

test('resets a forgotten password and logs in with the new one', async ({ page }) => {
  const email = `e2e.reset.${Date.now()}@auth.test`;
  await page.goto('/register');
  await page.getByLabel('Nom affiché').fill('Reset E2E');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Mot de passe').fill('Motdepasse1');
  await page.getByRole('button', { name: 'Créer le compte' }).click();
  await expect(page.getByRole('heading', { name: 'Connexion' })).toBeVisible();

  await page.goto('/forgot-password');
  await page.getByLabel('E-mail').fill(email);
  await page.getByRole('button', { name: 'Créer le lien' }).click();
  await page.getByRole('link', { name: 'Ouvrir le lien de réinitialisation' }).click();
  await page.getByLabel('Nouveau mot de passe').fill('Motdepasse2');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByRole('heading', { name: 'Connexion' })).toBeVisible();

  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Mot de passe').fill('Motdepasse2');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.getByRole('heading', { name: 'Tableau de bord' })).toBeVisible();
});
