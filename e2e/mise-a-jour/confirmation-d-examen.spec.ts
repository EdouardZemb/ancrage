/*
 * La confirmation d'un examen compte ce qui manque (lot U2, U2-D25), de bout en bout, à 360 × 640.
 *
 * « Abgeben », pressé après une question sautée, dit combien de questions restent sans réponse, et
 * qu'elles comptent comme fausses. La phrase est plus longue que l'ancienne : elle passe à la ligne
 * dans son cadre, qui ne sort pas de l'écran, et ses deux boutons gardent 44 px de haut. Le bouton
 * pour continuer porte son mot, et ramène à la question.
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`), sur son compte et sa base :
 * le lien du propriétaire ne sert qu'une fois.
 */
import { expect } from '@playwright/test';
import { formater, TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { ouvrirOnglet } from '../aide-cours.js';
import { test } from '../aide-csp.js';
import type { VersionServie } from './aide-versions.js';
import { compteNeufSurHeute } from './compte-neuf.js';

const ECRAN = { width: 360, height: 640 };
/** La hauteur d'une cible, en px, pour le pouce (U2-D19). */
const CIBLE = 44;

test.use({ locale: 'de-DE', viewport: ECRAN });

const t = TEXTES_COURS.de;

let serveur: VersionServie | undefined;

test.afterEach(async () => {
  await serveur?.arreter();
  serveur = undefined;
});

test('la_confirmation_d_un_examen_compte_ce_qui_manque_et_tient_dans_l_ecran', async ({ page }) => {
  serveur = await compteNeufSurHeute(page, test.info().outputPath('ancrage.sqlite'));
  const cours = page.locator('.cours');
  await ouvrirOnglet(page, 'examen');
  await page.getByRole('combobox', { name: t.examen_fragen }).selectOption('10');
  await page.getByRole('button', { name: t.examen_starten }).click();
  await page.getByRole('button', { name: t.examen_ueberspringen }).click();
  await expect(cours.locator('.progressline')).toHaveText(
    formater(t.examen_frage, { n: 2, total: 10, beantwortet: 0 }),
  );

  await cours.getByRole('button', { name: t.examen_abgeben }).click();

  const cadre = cours.locator('.confirm');
  await expect(cadre).toContainText(formater(t.examen_ohne_antwort_n, { n: 10 }));
  const boutons = cadre.getByRole('button');
  await expect(boutons).toHaveText([t.examen_abgeben, t.examen_weiter_beantworten]);
  // Le cadre et ses boutons tiennent dans la largeur de l'écran, et la page ne défile pas de côté.
  const boite = await cadre.boundingBox();
  expect(boite?.x).toBeGreaterThanOrEqual(0);
  expect((boite?.x ?? 0) + (boite?.width ?? ECRAN.width + 1)).toBeLessThanOrEqual(ECRAN.width);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(ECRAN.width);
  for (const bouton of await boutons.all()) {
    const cible = await bouton.boundingBox();
    expect(cible?.height).toBeGreaterThanOrEqual(CIBLE);
    expect(cible?.x).toBeGreaterThanOrEqual(boite?.x ?? 0);
    expect((cible?.x ?? 0) + (cible?.width ?? ECRAN.width)).toBeLessThanOrEqual(
      (boite?.x ?? 0) + (boite?.width ?? 0),
    );
  }

  // Continuer ramène à la question, sans rien remettre.
  await cadre.getByRole('button', { name: t.examen_weiter_beantworten }).click();
  await expect(cadre).toHaveCount(0);
  await expect(cours.locator('.progressline')).toHaveText(
    formater(t.examen_frage, { n: 2, total: 10, beantwortet: 0 }),
  );
});
