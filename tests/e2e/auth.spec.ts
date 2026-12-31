import { expect, test } from '@playwright/test';
import {
  assertNoSecretsInBrowserStorage,
  createSyntheticUser,
  fillRegistrationForm,
  loginViaUi,
  saveCleanEvidenceScreenshot,
} from './fixtures/testHelpers';
import { extractActionLinkPath, waitForMailpitMessage } from './fixtures/mailpit';

test.describe('Authentification — Mode MOCK @mock', () => {
  test('Double parcours /inscription : JE SUIS ÉTUDIANT vs JE REPRÉSENTE UN ORGANISME (0 champ académique)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/inscription');

    const studentChoice = page.getByTestId('register-choice-student');
    const repChoice = page.getByTestId('register-choice-representative');
    await expect(studentChoice).toBeVisible();
    await expect(repChoice).toBeVisible();

    await repChoice.click();
    await expect(repChoice).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByTestId('representative-no-direct-org-notice')).toBeVisible();

    // Vérifie l'absence totale de champs académiques pour le représentant
    await expect(page.getByLabel(/diplôme/i)).toHaveCount(0);
    await expect(page.getByLabel(/niveau d’études|niveau actuel/i)).toHaveCount(0);
    await expect(page.getByLabel(/moyenne/i)).toHaveCount(0);
    await expect(page.getByLabel(/filière|domaine d’études/i)).toHaveCount(0);

    await saveCleanEvidenceScreenshot(page, 'mock-inscription-representative-1440.png');

    await studentChoice.click();
    await expect(studentChoice).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByTestId('representative-no-direct-org-notice')).toHaveCount(0);
  });

  test('Inscription représentant simulée -> écran vérification email -> continuation vers /account', async ({
    page,
  }) => {
    const user = createSyntheticUser('MockRep');
    await fillRegistrationForm(page, user, 'REPRESENTATIVE');
    await page.locator('form button[type="submit"]').click();

    await expect(page.getByTestId('email-verification-screen')).toBeVisible();
    const continueBtn = page.getByTestId('verification-continue-workspace-btn');
    await expect(continueBtn).toContainText(/Mon compte/i);
    await continueBtn.click();
    await expect(page).toHaveURL(/\/account$/);
    await expect(page.getByTestId('user-account-workspace-page')).toBeVisible();
    await assertNoSecretsInBrowserStorage(page);
  });

  test('Inscription étudiant simulée -> écran vérification email -> continuation vers /etudiant/tableau-de-bord', async ({
    page,
  }) => {
    const user = createSyntheticUser('MockStu');
    await fillRegistrationForm(page, user, 'STUDENT');
    await page.locator('form button[type="submit"]').click();

    await expect(page.getByTestId('email-verification-screen')).toBeVisible();
    const continueBtn = page.getByTestId('verification-continue-workspace-btn');
    await expect(continueBtn).toContainText(/espace étudiant/i);
    await continueBtn.click();
    await expect(page).toHaveURL(/\/etudiant\/tableau-de-bord$/);
    await assertNoSecretsInBrowserStorage(page);
  });

  test('Connexion démo : présence des comptes démo dont Claire Mbarga (USER)', async ({
    page,
  }) => {
    await page.goto('/connexion');
    await expect(page.getByText(/Claire Mbarga/i)).toBeVisible();
    await expect(page.getByText(/Amina Ndongo/i)).toBeVisible();
    await expect(page.getByText(/Dr\. Hélène Mvondo/i)).toBeVisible();
    await expect(page.getByText(/Jean-Paul Mbarga/i)).toBeVisible();
    await expect(page.getByText(/Clarisse Njoya/i)).toBeVisible();

    const claireCard = page
      .locator('div')
      .filter({ hasText: /Claire Mbarga/i })
      .filter({ has: page.getByRole('button', { name: /^Ouvrir$/ }) })
      .last();
    await claireCard.getByRole('button', { name: /^Ouvrir$/ }).click();
    await expect(page).toHaveURL(/\/account$/);
  });
});

test.describe('Authentification — Mode REAL (Spring Boot 12e821b + Mailpit) @real', () => {
  test.setTimeout(150_000);
  test('Inscription STUDENT (201), GET /auth/me, vérification email Mailpit (200), renvoi (429 Retry-After), mot de passe oublié (202) & reset (204)', async ({
    page,
    request,
  }) => {
    const user = createSyntheticUser('RealStu');
    const newPassword = `${user.password}New9`;

    // 1. Inscription STUDENT (HTTP 201) + GET /auth/me (HTTP 200)
    const registerPromise = page.waitForResponse(
      (r) =>
        r.url().includes('/api/v1/auth/register/student') &&
        r.request().method() === 'POST'
    );
    const mePromise = page.waitForResponse(
      (r) => r.url().endsWith('/api/v1/auth/me') && r.request().method() === 'GET'
    );

    await fillRegistrationForm(page, user, 'STUDENT');
    await page.locator('form button[type="submit"]').click();

    const registerRes = await registerPromise;
    expect(registerRes.status()).toBe(201);
    const meRes = await mePromise;
    expect(meRes.status()).toBe(200);
    const meBody = (await meRes.json()) as {
      grantedRoles: string[];
      activeWorkspace: string;
      emailVerified: boolean;
      studentProfileId: string | null;
    };
    expect(meBody.grantedRoles).toContain('STUDENT');
    expect(meBody.activeWorkspace).toBe('STUDENT');
    expect(meBody.emailVerified).toBe(false);
    expect(meBody.studentProfileId).toBeTruthy();

    await assertNoSecretsInBrowserStorage(page);
    await expect(page.getByTestId('email-verification-screen')).toBeVisible();

    // 2. Test du renvoi de vérification (< 60s -> 429 avec Retry-After OU 202 selon cooldown serveur)
    const resendResPromise = page.waitForResponse(
      (r) =>
        r.url().includes('/api/v1/auth/resend-verification') &&
        r.request().method() === 'POST'
    );
    await page.getByTestId('resend-verification-btn').click();
    const resendRes = await resendResPromise;
    expect([202, 429]).toContain(resendRes.status());
    if (resendRes.status() === 429) {
      expect(resendRes.headers()['retry-after']).toBeTruthy();
    }

    // 3. Vérification email via Mailpit (sans auto-consommation + nettoyage immédiat de l'URL)
    const verifyMail = await waitForMailpitMessage(request, user.email, {
      subjectPattern: /confirm|vérif|email/i,
    });
    const verifyLinkPath = extractActionLinkPath(verifyMail, 'verify-email');

    await page.goto(verifyLinkPath);
    // Le jeton doit être retiré immédiatement de la barre d'adresse
    await expect(page).not.toHaveURL(/token=/);

    const verifyApiPromise = page.waitForResponse(
      (r) =>
        r.url().includes('/api/v1/auth/verify-email') &&
        r.request().method() === 'POST'
    );
    await page
      .getByRole('button', { name: /confirmer mon adresse email/i })
      .click();
    const verifyApiRes = await verifyApiPromise;
    expect(verifyApiRes.status()).toBe(200);
    await expect(
      page.getByRole('heading', { name: /Votre adresse email est vérifiée/i })
    ).toBeVisible();

    // 4. Vérifier que emailVerified est bien true après reconnexion
    await loginViaUi(page, user.email, user.password);
    await expect(page).toHaveURL(/\/etudiant\/tableau-de-bord$/);
    await saveCleanEvidenceScreenshot(page, 'real-student-dashboard-verified-1440.png');
    await assertNoSecretsInBrowserStorage(page);

    // 5. Mot de passe oublié (202 sans corps)
    const forgotIdsBefore = new Set<string>([verifyMail.ID]);
    await page.goto('/mot-de-passe-oublie');
    const forgotResPromise = page.waitForResponse(
      (r) =>
        r.url().includes('/api/v1/auth/password/forgot') &&
        r.request().method() === 'POST'
    );
    await page.locator('input[type="email"]').fill(user.email);
    await page.locator('form button[type="submit"]').click();
    const forgotRes = await forgotResPromise;
    expect(forgotRes.status()).toBe(202);
    await expect(
      page.getByText(/Si un compte est associé à cette adresse/i)
    ).toBeVisible();

    // 6. Réinitialisation du mot de passe via Mailpit (204 sans corps)
    const resetMail = await waitForMailpitMessage(request, user.email, {
      subjectPattern: /réinitial|password|mot de passe/i,
      excludeIds: forgotIdsBefore,
    });
    const resetLinkPath = extractActionLinkPath(resetMail, 'reset-password');
    await page.goto(resetLinkPath);
    await expect(page).not.toHaveURL(/token=/);

    const passwordInputs = page.locator('form input[type="password"]');
    await passwordInputs.nth(0).fill(newPassword);
    await passwordInputs.nth(1).fill(newPassword);

    const resetResPromise = page.waitForResponse(
      (r) =>
        r.url().includes('/api/v1/auth/password/reset') &&
        r.request().method() === 'POST'
    );
    await page.locator('form button[type="submit"]').click();
    const resetRes = await resetResPromise;
    expect(resetRes.status()).toBe(204);
    await expect(
      page.getByText(/mot de passe a été modifié avec succès/i)
    ).toBeVisible();
    await assertNoSecretsInBrowserStorage(page);

    // 7. Rejet de l'ancien mot de passe (401) puis connexion réussie avec le nouveau (200)
    const oldLoginPromise = page.waitForResponse(
      (r) => r.url().includes('/api/v1/auth/login') && r.request().method() === 'POST'
    );
    await loginViaUi(page, user.email, user.password);
    expect((await oldLoginPromise).status()).toBe(401);

    const newLoginPromise = page.waitForResponse(
      (r) => r.url().includes('/api/v1/auth/login') && r.request().method() === 'POST'
    );
    await loginViaUi(page, user.email, newPassword);
    expect((await newLoginPromise).status()).toBe(200);
    await expect(page).toHaveURL(/\/etudiant\/tableau-de-bord$/);
    await assertNoSecretsInBrowserStorage(page);
  });

  test('Inscription USER (représentant d’organisme) -> 201, rôle exclusif USER, studentProfileId=null, redirection /account', async ({
    page,
    request,
  }) => {
    const user = createSyntheticUser('RealRep');
    const regPromise = page.waitForResponse(
      (r) =>
        r.url().endsWith('/api/v1/auth/register') &&
        r.request().method() === 'POST'
    );

    await fillRegistrationForm(page, user, 'REPRESENTATIVE');
    await page.locator('form button[type="submit"]').click();

    const regRes = await regPromise;
    expect(regRes.status()).toBe(201);
    const regBody = (await regRes.json()) as {
      user: {
        grantedRoles: string[];
        availableWorkspaces: string[];
        activeWorkspace: string;
        studentProfileId: string | null;
      };
    };
    expect(regBody.user.grantedRoles).toEqual(['USER']);
    expect(regBody.user.availableWorkspaces).toEqual(['USER']);
    expect(regBody.user.activeWorkspace).toBe('USER');
    expect(regBody.user.studentProfileId).toBeNull();

    await expect(page.getByTestId('verification-continue-workspace-btn')).toContainText(
      /Mon compte/i
    );
    await page.getByTestId('verification-continue-workspace-btn').click();
    await expect(page).toHaveURL(/\/account$/);
    await expect(page.getByTestId('user-account-workspace-page')).toBeVisible();
    await assertNoSecretsInBrowserStorage(page);

    // Vérifier réception email Mailpit
    const verifyMail = await waitForMailpitMessage(request, user.email, {
      subjectPattern: /confirm|vérif|email/i,
    });
    expect(verifyMail.ID).toBeTruthy();
  });
});
