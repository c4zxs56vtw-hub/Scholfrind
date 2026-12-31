import { expect, test } from '@playwright/test';
import {
  assertNoHorizontalOverflow,
  saveCleanEvidenceScreenshot,
} from './fixtures/testHelpers';

const VIEWPORTS = [
  { width: 320, height: 640 },
  { width: 360, height: 740 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
] as const;

const PAGES = [
  { name: 'accueil', path: '/', kind: 'public' },
  { name: 'inscription', path: '/inscription', kind: 'public' },
  { name: 'connexion', path: '/connexion', kind: 'public' },
  { name: 'account', path: '/account', kind: 'workspace' },
  { name: 'etudiant', path: '/etudiant/tableau-de-bord', kind: 'workspace' },
  { name: 'organisme', path: '/organisme/tableau-de-bord', kind: 'workspace' },
  { name: 'admin', path: '/admin/tableau-de-bord', kind: 'workspace' },
] as const;

test.describe('Responsivité & accessibilité — 7 largeurs exactes @responsive', () => {
  for (const target of PAGES) {
    test(`Page "${target.name}" (${target.path}) sans débordement horizontal de 320 à 1440 px`, async ({
      page,
    }) => {
      for (const vp of VIEWPORTS) {
        await page.setViewportSize(vp);
        await page.goto(target.path);
        await page.waitForLoadState('domcontentloaded');

        // Absence de page blanche
        const textLen = await page.evaluate(
          () => document.body.innerText.trim().length
        );
        expect(textLen, `Page blanche sur ${target.path} @ ${vp.width}px`).toBeGreaterThan(30);

        // Zéro débordement horizontal
        await assertNoHorizontalOverflow(page);

        if (target.kind === 'workspace') {
          if (vp.width < 768) {
            await expect(
              page.getByRole('navigation', { name: /Navigation rapide mobile/i })
            ).toBeVisible();
          } else {
            await expect(page.locator('aside').first()).toBeVisible();
          }
        }

        if (
          (vp.width === 390 || vp.width === 1440) &&
          (target.name === 'inscription' ||
            target.name === 'account' ||
            target.name === 'etudiant')
        ) {
          await saveCleanEvidenceScreenshot(
            page,
            `responsive-${target.name}-${vp.width}.png`
          );
        }
      }

      // Contrôle basique navigation clavier Tab
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.keyboard.press('Tab');
      const hasFocus = await page.evaluate(
        () => document.activeElement !== null && document.activeElement !== document.body
      );
      expect(hasFocus).toBe(true);
    });
  }
});
