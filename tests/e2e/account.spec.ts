import { expect, test } from '@playwright/test';
import {
  assertNoSecretsInBrowserStorage,
  createSyntheticUser,
  fillRegistrationForm,
  saveCleanEvidenceScreenshot,
} from './fixtures/testHelpers';
import { extractActionLinkPath, waitForMailpitMessage } from './fixtures/mailpit';

test.describe('Espace compte USER (/account & /compte) — Mode MOCK @mock', () => {
  test('Activation volontaire du profil étudiant sans bascule auto puis navigation vers /etudiant/tableau-de-bord', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/connexion');

    const claireCard = page
      .locator('div')
      .filter({ hasText: /Claire Mbarga/i })
      .filter({ has: page.getByRole('button', { name: /^Ouvrir$/ }) })
      .last();
    await claireCard.getByRole('button', { name: /^Ouvrir$/ }).click();
    await expect(page).toHaveURL(/\/account$/);
    await expect(page.getByTestId('user-account-workspace-page')).toBeVisible();

    // Alias /compte fonctionne également
    await page.goto('/compte');
    await expect(page.getByTestId('user-account-workspace-page')).toBeVisible();

    // Activer le profil étudiant (opt-in explicite)
    const confirmCheckbox = page.locator('input[type="checkbox"]').first();
    await confirmCheckbox.check();
    await page
      .getByRole('button', { name: /Activer mon profil étudiant/i })
      .click();

    // Vérifie l'absence de bascule automatique
    await expect(page).toHaveURL(/\/compte$/);
    const goStudentBtn = page.getByRole('button', {
      name: /Accéder à mon espace étudiant/i,
    });
    await expect(goStudentBtn).toBeVisible();
    await saveCleanEvidenceScreenshot(page, 'mock-account-after-activation-1440.png');

    await goStudentBtn.click();
    await expect(page).toHaveURL(/\/etudiant\/tableau-de-bord$/);

    // USER reste visible dans le sélecteur d'espace
    await page.getByRole('button', { name: /Menu de mon profil/i }).click();
    const switcher = page.getByTestId('avatar-workspace-switcher-list');
    await expect(switcher).toBeVisible();
    await expect(switcher).toContainText(/Mon compte/i);
    await expect(switcher).toContainText(/Espace Étudiant/i);
    await assertNoSecretsInBrowserStorage(page);
  });
});

test.describe('Espace compte USER & activation volontaire — Mode REAL @real', () => {
  test.setTimeout(120_000);
  test('Activation volontaire (newlyActivated=true), double activation idempotente (newlyActivated=false) & bascule explicite USER -> STUDENT -> USER', async ({
    page,
    request,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const user = createSyntheticUser('RealAct');

    // 1. Inscription représentant USER
    const regPromise = page.waitForResponse(
      (r) =>
        r.url().endsWith('/api/v1/auth/register') &&
        r.request().method() === 'POST'
    );
    await fillRegistrationForm(page, user, 'REPRESENTATIVE');
    await page.locator('form button[type="submit"]').click();
    expect((await regPromise).status()).toBe(201);

    // 2. Vérification email via Mailpit (obligatoire avant activation étudiant)
    const verifyMail = await waitForMailpitMessage(request, user.email, {
      subjectPattern: /confirm|vérif|email/i,
    });
    const verifyLinkPath = extractActionLinkPath(verifyMail, 'verify-email');
    await page.goto(verifyLinkPath);
    const verifyResPromise = page.waitForResponse(
      (r) =>
        r.url().includes('/api/v1/auth/verify-email') &&
        r.request().method() === 'POST'
    );
    await page
      .getByRole('button', { name: /confirmer mon adresse email/i })
      .click();
    expect((await verifyResPromise).status()).toBe(200);

    // 3. Connexion -> /account (email vérifié)
    await page.goto('/connexion');
    await page.locator('#login-email').fill(user.email);
    await page.locator('#login-password').fill(user.password);
    await page.locator('form button[type="submit"]').click();
    await expect(page).toHaveURL(/\/account$/);

    // 4. Activation volontaire du profil étudiant (1re fois -> newlyActivated: true, reste sur USER)
    const activateResPromise = page.waitForResponse(
      (r) =>
        r.url().includes('/api/v1/students/me/profile/activate') &&
        r.request().method() === 'POST'
    );
    await page.locator('input[type="checkbox"]').first().check();
    await page
      .getByRole('button', { name: /Activer mon profil étudiant/i })
      .click();

    const activateRes = await activateResPromise;
    expect(activateRes.status()).toBe(200);
    const actBody = (await activateRes.json()) as {
      studentProfileId: string;
      newlyActivated: boolean;
      user: { activeWorkspace: string; grantedRoles: string[] };
    };
    expect(actBody.newlyActivated).toBe(true);
    expect(actBody.studentProfileId).toBeTruthy();
    expect(actBody.user.activeWorkspace).toBe('USER');
    expect(actBody.user.grantedRoles).toContain('USER');
    expect(actBody.user.grantedRoles).toContain('STUDENT');

    // Aucune bascule automatique !
    await expect(page).toHaveURL(/\/account$/);
    await saveCleanEvidenceScreenshot(page, 'real-account-activated-1440.png');

    // 5. Double activation idempotente (2e appel -> newlyActivated: false, même studentProfileId)
    const idempotentRes = await page.evaluate(async () => {
      // Récupérer un jeton neuf via POST /auth/refresh (cookie HttpOnly + header X-XSRF-TOKEN)
      const xsrf = document.cookie
        .split('; ')
        .find((c) => c.startsWith('XSRF-TOKEN='))
        ?.split('=')
        .slice(1)
        .join('=');
      const refreshRes = await fetch('/api/v1/auth/refresh', {
        method: 'POST',
        credentials: 'include',
        headers: xsrf ? { 'X-XSRF-TOKEN': decodeURIComponent(xsrf) } : {},
      });
      if (!refreshRes.ok) {
        return { ok: false, status: refreshRes.status };
      }
      const refreshBody = (await refreshRes.json()) as { accessToken: string };
      const xsrfAfter = document.cookie
        .split('; ')
        .find((c) => c.startsWith('XSRF-TOKEN='))
        ?.split('=')
        .slice(1)
        .join('=');
      const secondRes = await fetch('/api/v1/students/me/profile/activate', {
        method: 'POST',
        credentials: 'include',
        headers: {
          Authorization: `Bearer ${refreshBody.accessToken}`,
          ...(xsrfAfter ? { 'X-XSRF-TOKEN': decodeURIComponent(xsrfAfter) } : {}),
        },
      });
      return {
        ok: secondRes.ok,
        status: secondRes.status,
        body: await secondRes.json(),
      };
    });
    expect(idempotentRes.status).toBe(200);
    expect(idempotentRes.body.newlyActivated).toBe(false);
    expect(idempotentRes.body.studentProfileId).toBe(actBody.studentProfileId);
    expect(idempotentRes.body.user.activeWorkspace).toBe('USER');

    // Recharger pour synchroniser le cookie csrf après le refresh manuel
    await page.reload();
    await expect(page).toHaveURL(/\/account$/);

    // 6. Bascule explicite USER -> STUDENT via POST /api/v1/auth/workspace/switch
    const switchPromise = page.waitForResponse(
      (r) =>
        r.url().includes('/api/v1/auth/workspace/switch') &&
        r.request().method() === 'POST'
    );
    await page.getByRole('button', { name: /Menu de mon profil/i }).click();
    await page
      .getByTestId('avatar-workspace-switcher-list')
      .getByRole('menuitem', { name: /Espace Étudiant/i })
      .click();
    expect((await switchPromise).status()).toBe(200);
    await expect(page).toHaveURL(/\/etudiant\/tableau-de-bord$/);

    // 7. Retour possible vers Mon compte (USER)
    const switchBackPromise = page.waitForResponse(
      (r) =>
        r.url().includes('/api/v1/auth/workspace/switch') &&
        r.request().method() === 'POST'
    );
    await page.getByRole('button', { name: /Menu de mon profil/i }).click();
    await page
      .getByTestId('avatar-workspace-switcher-list')
      .getByRole('menuitem', { name: /Mon compte/i })
      .click();
    expect((await switchBackPromise).status()).toBe(200);
    await expect(page).toHaveURL(/\/account$/);
    await assertNoSecretsInBrowserStorage(page);
  });
});
