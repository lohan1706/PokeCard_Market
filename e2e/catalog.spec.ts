import { expect, test } from '@playwright/test';

test.describe('catalog', () => {
  test('searches real sets, opens a card and lists sealed products', async ({ page }) => {
    await page.goto('/cards');
    await expect(page.getByRole('heading', { name: 'Cartes' })).toBeVisible();
    await expect(page.getByText(/\d+ cartes/)).toBeVisible();

    await page.getByRole('combobox', { name: 'Extension' }).click();
    await expect(page.getByRole('option').first()).toBeVisible();
    expect(await page.getByRole('option').count()).toBeGreaterThan(100);
    await expect(page.getByRole('option', { name: 'Vivid Voltage' })).toBeVisible();
    await page.getByRole('combobox', { name: 'Extension' }).fill('30 celebrations');
    await expect(page.getByRole('option', { name: '30th Celebration', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Rechercher' }).click();
    await expect(page).toHaveURL(/set=30th/);
    await expect(page.getByText(/\d+ cartes/)).toBeVisible();
    expect(await page.getByRole('heading', { level: 2 }).count()).toBeGreaterThan(0);
    await page.getByLabel('Langue').selectOption('fr');
    await expect(page.getByLabel('Langue')).toHaveValue('fr');
    await page.getByLabel('Prix').selectOption('desc');
    await expect(page.getByLabel('Prix')).toHaveValue('desc');
    await page.getByRole('combobox', { name: 'Extension' }).fill('30 ans');
    await expect(page.getByRole('option', { name: '30ᵉ Anniversaire', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Rechercher' }).click();
    await expect(page).toHaveURL(/set=30th/);
    await expect(page).toHaveURL(/language=fr/);
    await expect(page).toHaveURL(/direction=desc/);
    await expect(page.getByRole('heading', { name: 'Mew' }).first()).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Évoli' })).toHaveCount(0);
    await page.getByRole('textbox', { name: 'Nom' }).fill('Dracaufeu');
    await page.getByRole('button', { name: 'Rechercher' }).click();
    await expect(page).toHaveURL(/name=Dracaufeu/);
    await expect(page.getByRole('heading', { name: 'Dracaufeu' })).toBeVisible();
    await page.getByRole('textbox', { name: 'Nom' }).fill('');
    await expect(page.getByRole('textbox', { name: 'Nom' })).toHaveValue('');
    await page.getByRole('button', { name: 'Rechercher' }).click();
    await expect(page).not.toHaveURL(/name=Dracaufeu/);
    await expect(page.getByRole('heading', { name: 'Mew' }).first()).toBeVisible();
    await page.getByLabel('Prix').selectOption('asc');
    await expect(page).not.toHaveURL(/direction=desc/);
    await page.getByLabel('Langue').selectOption('');
    await expect(page).not.toHaveURL(/language=fr/);
    await page.getByLabel('Tri').selectOption('name');
    await expect(page).toHaveURL(/sort=name/);
    await page.getByRole('combobox', { name: 'Extension' }).fill('151');
    await expect(page.getByRole('option', { name: '151' })).toHaveCount(1);
    await page.getByRole('option', { name: '151' }).click();
    await expect(page).toHaveURL(/set=sv03.5/);
    await page.getByLabel('Langue').selectOption('fr');
    await expect(page).toHaveURL(/language=fr/);
    await expect(page.getByRole('heading', { name: 'Abo' })).toBeVisible();
    await expect(page.getByText('FR').first()).toBeVisible();
    await page.getByLabel('Langue').selectOption('en');
    await expect(page).toHaveURL(/set=sv03.5/);
    await expect(page).toHaveURL(/language=en/);
    await expect(page.getByRole('heading', { name: 'Abra' })).toBeVisible();
    await expect(page.getByText('EN').first()).toBeVisible();
    await page.getByLabel('Langue').selectOption('fr');
    await expect(page).toHaveURL(/language=fr/);
    await expect(page.getByText(/\d+ cartes/)).toBeVisible();
    await page.getByRole('textbox', { name: 'Nom' }).fill('Dracaufeu');
    await page.getByRole('combobox', { name: 'Extension' }).fill('Set de Base');
    await expect(page.getByRole('option', { name: 'Set de Base' })).toBeVisible();
    await page.getByRole('button', { name: 'Rechercher' }).click();
    await expect(page).toHaveURL(/set=base1/);
    await expect(page.getByRole('heading', { name: 'Dracaufeu' })).toBeVisible();
    await page.getByRole('link', { name: /Dracaufeu/ }).click();
    await expect(page).toHaveURL(/\/cards\/[0-9a-f-]{36}$/);
    await expect(page.getByRole('heading', { name: 'Dracaufeu' })).toBeVisible();
    await expect(page.getByLabel('Langue')).toBeVisible();
    await expect(page.getByText('349.06 €', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('PO · Poor').first()).toBeVisible();
    await expect(page.getByText('69.81 €').first()).toBeVisible();
    await expect(page.getByRole('img', { name: 'Courbe du prix' })).toBeVisible();

    await page.goto('/sealed');
    await expect(page.getByRole('heading', { name: 'Produits scellés' })).toBeVisible();
    await expect(
      page
        .getByRole('navigation', { name: 'Navigation principale' })
        .getByRole('link', { name: 'Cartes' }),
    ).toBeVisible();
    await expect(page.getByLabel('Langue')).toBeVisible();
    await page.getByRole('combobox', { name: 'Extension' }).fill('15');
    await expect(page.getByRole('option', { name: /151/ }).first()).toBeVisible();
    await page
      .getByRole('navigation', { name: 'Navigation principale' })
      .getByRole('link', { name: 'Cartes' })
      .click();
    await expect(page.getByRole('heading', { name: 'Cartes' })).toBeVisible();
    await page.goto('/sealed');
    await expect(page.getByText(/\d+ produits/)).toBeVisible();
    await expect(page.getByRole('img', { name: /Photo de/ }).first()).toBeVisible();
    await page.getByLabel('Prix').selectOption('desc');
    await expect(page.getByText(/\d+ produits/)).toBeVisible();
    const sealedPrices = await page
      .locator('[data-sealed-price]')
      .evaluateAll((nodes) => nodes.map((node) => Number(node.getAttribute('data-sealed-price'))));
    const firstSealed = sealedPrices[0] ?? Number.NaN;
    const secondSealed = sealedPrices[1] ?? Number.NaN;
    expect(firstSealed).toBeGreaterThanOrEqual(secondSealed);
    await page.getByLabel('Prix').selectOption('asc');
    await page.getByRole('textbox', { name: 'Nom' }).fill('30th Celebration Booster');
    await page.getByRole('button', { name: 'Rechercher' }).click();
    await page.getByRole('link', { name: '30th Celebration Booster', exact: true }).click();
    await expect(page.getByRole('heading', { name: '30th Celebration Booster' })).toBeVisible();
    await expect(page.getByText('7.80 €', { exact: true })).toBeVisible();
    await page.getByLabel('Langue').selectOption('ja');
    await expect(page.getByRole('heading', { name: '30th Celebration JP Booster' })).toBeVisible();
    await expect(page.getByText('4.98 €', { exact: true })).toBeVisible();
    await page.getByLabel('Langue').selectOption('zh');
    await expect(
      page.getByRole('heading', { name: '30th Celebration Simplified Chinese Booster' }),
    ).toBeVisible();
    await expect(page.getByText('3.48 €', { exact: true })).toBeVisible();
    await page.goto('/sealed');
    await expect(page.getByText(/\d+ produits/)).toBeVisible();
    await page.getByRole('combobox', { name: 'Extension' }).fill('Aquapolis');
    await page.getByRole('option', { name: 'Aquapolis' }).click();
    await expect(page.getByRole('button', { name: 'ETB' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Tous' }).click();
    await page.getByRole('combobox', { name: 'Extension' }).click();
    await page.getByRole('listbox').getByRole('button', { name: 'Toutes' }).click();
    await page.getByRole('button', { name: 'ETB' }).click();
    await expect(page.getByText(/\d+ produits/)).toBeVisible();
    await page.getByRole('combobox', { name: 'Extension' }).click();
    await expect(page.getByRole('option', { name: 'Aquapolis' })).toHaveCount(0);
    await page.getByRole('option', { name: '151' }).click();
    await page
      .getByRole('link', { name: /Elite Trainer Box|ETB/ })
      .first()
      .click();
    await expect(page.getByRole('img', { name: 'Courbe du prix' })).toBeVisible();

    await page.goto('/cards?name=zzzz-introuvable');
    await expect(page.getByText('Aucune carte ne correspond à cette recherche.')).toBeVisible();
  });

  test('shows a loading state and an error state', async ({ page }) => {
    await page.route('**/api/v1/cards**', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 700));
      await route.continue();
    });
    await page.goto('/cards?name=Pikachu');
    await expect(page.getByText('Chargement du catalogue')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Pikachu' }).first()).toBeVisible();
    await page.unroute('**/api/v1/cards**');

    await page.route('**/api/v1/cards**', (route) => route.fulfill({ status: 500, body: '{}' }));
    await page.getByRole('textbox', { name: 'Nom' }).fill('Orageon');
    await page.getByRole('button', { name: 'Rechercher' }).click();
    await expect(page.getByText('Le catalogue est indisponible.')).toBeVisible();
  });
});
