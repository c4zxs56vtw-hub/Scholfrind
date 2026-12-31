import { expect, test } from '@playwright/test';
import {
  assertNoSecretsInBrowserStorage,
  createSyntheticUser,
  fillRegistrationForm,
  saveCleanEvidenceScreenshot,
} from './fixtures/testHelpers';

test.describe('Espaces de travail, sélecteurs & navigation — Mode MOCK @mock', () => {
  test('Accueil + barre de recherche animée + 5 tableaux de bord + sélecteur 5 espaces', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });

    // Accueil public
    await page.goto('/');
    await expect(
      page.getByRole('heading', { name: /Trouvons la bourse qui te correspond/i })
    ).toBeVisible();
    await expect(page.getByRole('textbox').first()).toBeVisible();
    await saveCleanEvidenceScreenshot(page, 'mock-home-1440.png');

    // Vérification des 5 espaces de travail
    for (const route of [
      '/account',
      '/etudiant/tableau-de-bord',
      '/organisme/tableau-de-bord',
      '/curateur/tableau-de-bord',
      '/admin/tableau-de-bord',
    ]) {
      await page.goto(route);
      await expect(page.locator('main')).toBeVisible();
      const textLen = await page.evaluate(() => document.body.innerText.trim().length);
      expect(textLen).toBeGreaterThan(40);
    }
  });

  test('Sélecteur multi-organismes (usr-org-1) et navigation inférieure mobile (390px)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/connexion');

    const orgCard = page
      .locator('div')
      .filter({ hasText: /Dr\. Hélène Mvondo/i })
      .filter({ has: page.getByRole('button', { name: /^Ouvrir$/ }) })
      .last();
    await orgCard.getByRole('button', { name: /^Ouvrir$/ }).click();
    await expect(page).toHaveURL(/\/organisme\/tableau-de-bord$/);

    await page.getByRole('button', { name: /Menu de mon profil/i }).click();
    const switcher = page.getByTestId('avatar-workspace-switcher-list');
    await expect(switcher).toBeVisible();
    await expect(switcher).toContainText(/Fondation Excellence Afrique/i);
    await expect(switcher).toContainText(/Institut Helvétique/i);
    await expect(switcher).toContainText(/Espace Étudiant/i);
    await saveCleanEvidenceScreenshot(page, 'mock-multi-org-switcher-1440.png');

    // Mobile 390px : barre de navigation inférieure visible
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(
      page.getByRole('navigation', { name: /Navigation rapide mobile/i })
    ).toBeVisible();
  });
});

test.describe('Contrôle d’accès & zéro faux succès — Mode REAL @real', () => {
  test.setTimeout(120_000);
  test('Accès interdit (403) aux espaces non autorisés & mutation LOT 2 bloquée sans faux succès', async ({
    page,
  }) => {
    const user = createSyntheticUser('RealGuard');
    await fillRegistrationForm(page, user, 'STUDENT');
    const regPromise = page.waitForResponse(
      (r) =>
        r.url().includes('/api/v1/auth/register/student') &&
        r.request().method() === 'POST'
    );
    await page.locator('form button[type="submit"]').click();
    expect((await regPromise).status()).toBe(201);

    await page.getByTestId('verification-continue-workspace-btn').click();
    await expect(page).toHaveURL(/\/etudiant\/tableau-de-bord$/);

    // Tentatives d'accès direct aux espaces non autorisés -> écran 403
    for (const forbiddenUrl of [
      '/admin/tableau-de-bord',
      '/organisme/tableau-de-bord',
      '/curateur/tableau-de-bord',
    ]) {
      await page.goto(forbiddenUrl);
      await expect(page.getByTestId('protected-route-forbidden')).toBeVisible();
    }

    // Retour espace étudiant -> tentative sauvegarde profil (non-LOT 1) -> message explicite LOT 2
    await page.goto('/etudiant/profil?mode=edit');
    const submitBtn = page.getByRole('button', {
      name: /Enregistrer|Sauvegarder/i,
    });
    if ((await submitBtn.count()) > 0 && (await submitBtn.first().isVisible())) {
      await submitBtn.first().click();
      await expect(
        page.getByRole('status').filter({ hasText: /LOT 1|LOT 2|non connectée/i })
      ).toBeVisible();
    }

    await assertNoSecretsInBrowserStorage(page);
  });
});
