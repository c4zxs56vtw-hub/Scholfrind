import { expect, Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

export interface SyntheticUser {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}

export function createSyntheticUser(prefix: string): SyntheticUser {
  const stamp = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 6);
  return {
    firstName: 'Test',
    lastName: `E2e${prefix}`,
    email: `e2e.${prefix.toLowerCase()}.${stamp}.${rand}@scholarfind-test.cm`,
    password: `ScholarE2e#${stamp}A1!`,
  };
}

/**
 * Vérifie strictement qu'aucun JWT, accessToken ou refresh token ne fuit
 * dans `localStorage`, `sessionStorage` ou `document.cookie` (sf_refresh doit rester HttpOnly).
 */
export async function assertNoSecretsInBrowserStorage(page: Page): Promise<void> {
  const snapshot = await page.evaluate(() => {
    const dumpStorage = (storage: Storage) => {
      const entries: Record<string, string> = {};
      for (let i = 0; i < storage.length; i += 1) {
        const key = storage.key(i);
        if (key) {
          entries[key] = storage.getItem(key) || '';
        }
      }
      return JSON.stringify(entries);
    };
    return {
      local: dumpStorage(window.localStorage),
      session: dumpStorage(window.sessionStorage),
      cookies: document.cookie,
    };
  });

  expect(snapshot.local).not.toContain('eyJ');
  expect(snapshot.local).not.toContain('accessToken');
  expect(snapshot.local).not.toContain('sf_refresh');
  expect(snapshot.local).not.toContain('refreshToken');

  expect(snapshot.session).not.toContain('eyJ');
  expect(snapshot.session).not.toContain('accessToken');
  expect(snapshot.session).not.toContain('sf_refresh');
  expect(snapshot.session).not.toContain('refreshToken');

  expect(snapshot.cookies).not.toContain('sf_refresh');
}

export async function assertNoHorizontalOverflow(
  page: Page
): Promise<{ scrollWidth: number; innerWidth: number }> {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(
    metrics.scrollWidth,
    `Débordement horizontal détecté: scrollWidth=${metrics.scrollWidth} > innerWidth=${metrics.innerWidth}`
  ).toBeLessThanOrEqual(metrics.innerWidth);
  return metrics;
}

export async function saveCleanEvidenceScreenshot(
  page: Page,
  fileName: string
): Promise<string> {
  let bucket = 'general';
  if (fileName.startsWith('mock-')) {
    bucket = 'mock';
  } else if (fileName.startsWith('responsive-')) {
    bucket = 'responsive';
  } else if (fileName.startsWith('real-')) {
    bucket = 'real';
  }
  const evidenceDir = path.resolve(process.cwd(), 'playwright-evidence', bucket);
  fs.mkdirSync(evidenceDir, { recursive: true });
  const target = path.join(evidenceDir, fileName);
  await page.screenshot({ path: target, fullPage: true });
  return target;
}

export async function fillRegistrationForm(
  page: Page,
  user: SyntheticUser,
  choice: 'STUDENT' | 'REPRESENTATIVE'
): Promise<void> {
  await page.goto('/inscription');
  await page
    .getByTestId(
      choice === 'STUDENT'
        ? 'register-choice-student'
        : 'register-choice-representative'
    )
    .click();

  await page.locator('#reg-lastname').fill(user.lastName);
  await page.locator('#reg-firstname').fill(user.firstName);
  await page.locator('#reg-email').fill(user.email);
  await page.locator('#reg-password').fill(user.password);
  await page.locator('#reg-confirm-password').fill(user.password);

  const checkboxes = page.locator('form input[type="checkbox"]');
  const count = await checkboxes.count();
  for (let i = 0; i < count; i += 1) {
    await checkboxes.nth(i).check();
  }
}

export async function loginViaUi(
  page: Page,
  email: string,
  password: string
): Promise<void> {
  await page.goto('/connexion');
  await page.locator('#login-email').fill(email);
  await page.locator('#login-password').fill(password);
  await page.locator('form button[type="submit"]').click();
}
