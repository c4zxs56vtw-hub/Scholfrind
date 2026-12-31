import { expect, test } from '@playwright/test';
import {
  assertNoSecretsInBrowserStorage,
  createSyntheticUser,
  fillRegistrationForm,
} from './fixtures/testHelpers';

test.describe('Cycle de vie des sessions FE-010D — Mode REAL @real', () => {
  test.setTimeout(120_000);
  test('Restauration F5, header X-XSRF-TOKEN, rotation XSRF-TOKEN, refresh concurrent intra-onglet & 2 onglets simultanés, déconnexion synchronisée (204)', async ({
    page,
    context,
  }) => {
    const user = createSyntheticUser('RealSess');

    // 1. Inscription représentant USER (plus rapide pour tester /account)
    const regPromise = page.waitForResponse(
      (r) =>
        r.url().endsWith('/api/v1/auth/register') &&
        r.request().method() === 'POST'
    );
    await fillRegistrationForm(page, user, 'REPRESENTATIVE');
    await page.locator('form button[type="submit"]').click();
    expect((await regPromise).status()).toBe(201);

    await page.getByTestId('verification-continue-workspace-btn').click();
    await expect(page).toHaveURL(/\/account$/);

    // Vérifier cookies : XSRF-TOKEN présent & sf_refresh HttpOnly absent de document.cookie
    const xsrfBefore = await page.evaluate(() => {
      const m = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
      return m ? decodeURIComponent(m[1]) : null;
    });
    expect(xsrfBefore).toBeTruthy();
    await assertNoSecretsInBrowserStorage(page);

    // 2. Restauration après F5 : POST /auth/refresh (200) avec header X-XSRF-TOKEN
    let refreshRequestsCount = 0;
    let sawXsrfHeader = false;
    let sawReuseDetected = false;

    const refreshListener = async (res: import('@playwright/test').Response) => {
      if (
        res.url().includes('/api/v1/auth/refresh') &&
        res.request().method() === 'POST'
      ) {
        refreshRequestsCount += 1;
        const reqHeaders = res.request().headers();
        if (reqHeaders['x-xsrf-token']) {
          sawXsrfHeader = true;
        }
        if (res.status() === 401) {
          const text = await res.text().catch(() => '');
          if (text.includes('REUSE_DETECTED')) {
            sawReuseDetected = true;
          }
        }
      }
    };
    page.on('response', refreshListener);

    await page.reload();
    await expect(page).toHaveURL(/\/account$/);
    await expect(page.getByTestId('user-account-workspace-page')).toBeVisible();
    expect(refreshRequestsCount).toBeGreaterThanOrEqual(1);
    expect(sawXsrfHeader).toBe(true);
    expect(sawReuseDetected).toBe(false);

    // Le cookie XSRF-TOKEN doit toujours être présent après rotation
    const xsrfAfter = await page.evaluate(() => {
      const m = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
      return m ? decodeURIComponent(m[1]) : null;
    });
    expect(xsrfAfter).toBeTruthy();
    await assertNoSecretsInBrowserStorage(page);

    // 3. Refresh simultané entre 2 onglets (Web Locks + BroadcastChannel)
    const page2 = await context.newPage();
    page2.on('response', refreshListener);
    await page2.goto('/account');
    await expect(page2.getByTestId('user-account-workspace-page')).toBeVisible();

    await Promise.all([page.reload(), page2.reload()]);
    await expect(page).toHaveURL(/\/account$/);
    await expect(page2).toHaveURL(/\/account$/);
    await expect(page.getByTestId('user-account-workspace-page')).toBeVisible();
    await expect(page2.getByTestId('user-account-workspace-page')).toBeVisible();
    expect(sawReuseDetected).toBe(false);
    await assertNoSecretsInBrowserStorage(page);
    await assertNoSecretsInBrowserStorage(page2);

    // 4. Vérifier que le logout serveur renvoie 204 avec X-XSRF-TOKEN et synchronise l'onglet 2
    const logoutPromise = page.waitForResponse(
      (r) =>
        r.url().includes('/api/v1/auth/logout') &&
        r.request().method() === 'POST'
    );
    await page.getByTestId('account-logout-btn').click();
    const logoutRes = await logoutPromise;
    expect(logoutRes.status()).toBe(204);
    expect(logoutRes.request().headers()['x-xsrf-token']).toBeTruthy();

    await expect(page).toHaveURL(/\/connexion$/);
    // L'onglet 2 doit être déconnecté / redirigé vers /connexion par BroadcastChannel
    await expect(page2).toHaveURL(/\/connexion$/);

    // 5. Après F5, la session ne doit plus être restaurée
    await page.goto('/account');
    await expect(page).toHaveURL(/\/connexion$/);
    await assertNoSecretsInBrowserStorage(page);

    await page2.close();
  });
});
