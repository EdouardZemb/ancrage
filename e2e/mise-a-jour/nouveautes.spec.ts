/*
 * L'encart des nouveautés après une mise à jour (lot A1), de bout en bout, au Pixel 7 et en
 * allemand : un compte neuf n'en voit rien ; le même, vieilli dans la base et sans marque sur
 * l'appareil, comme un compte d'avant la mise à jour, le voit, hors ligne aussi, et une seule fois.
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`), sur son compte et sa base.
 */
import { expect } from '@playwright/test';
import Database from 'better-sqlite3';
import { NOUVEAUTES } from '../../src/client/nouveautes.js';
import { textes } from '../../src/client/textes.js';
import { test } from '../aide-csp.js';
import { pageControlee } from '../aide-hors-ligne.js';
import { sansDefilementHorizontal } from '../aide-mise-en-page.js';
import type { VersionServie } from './aide-versions.js';
import { compteNeufSurHeute } from './compte-neuf.js';

// Les écrans en allemand, comme sur le téléphone de l'apprenante.
test.use({ locale: 'de-DE' });

const de = textes.de;

let serveur: VersionServie | undefined;

test.afterEach(async () => {
  await serveur?.arreter();
  serveur = undefined;
});

test('un_compte_d_avant_la_mise_a_jour_voit_les_nouveautes_une_fois', async ({ page, context }) => {
  const fichier = test.info().outputPath('ancrage.sqlite');
  serveur = await compteNeufSurHeute(page, fichier);
  const encart = page.getByRole('region', { name: de.nouveautes_titre });
  const onglets = page.getByRole('tablist');

  await expect(onglets).toBeVisible();
  await expect(encart).toHaveCount(0);

  // Le compte devient celui d'une personne d'avant la mise à jour.
  const base = new Database(fichier);
  base.prepare("UPDATE personne SET cree_le = '2026-10-12T08:00:00.000Z'").run();
  base.close();
  await page.evaluate(() => {
    for (const cle of Object.keys(localStorage)) {
      if (cle.startsWith('ancrage.nouveautes.')) localStorage.removeItem(cle);
    }
  });

  await pageControlee(page);
  await page.reload();
  await expect(encart).toBeVisible();
  await sansDefilementHorizontal(page);
  const compris = encart.getByRole('button', { name: de.nouveautes_compris });
  // Une cible de 44 px au moins, pour le pouce.
  expect((await compris.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);

  // La suite, repliée si la version a plus de trois lignes : dépliée d'un toucher, elle tient dans la
  // largeur (A1-D9).
  if ((NOUVEAUTES.at(-1)?.lignes.de.length ?? 0) > 3) {
    const repliee = encart.locator('details li').first();
    await expect(repliee).toBeHidden();
    const deplier = encart.locator('summary');
    expect((await deplier.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
    await deplier.tap();
    await expect(repliee).toBeVisible();
    await sansDefilementHorizontal(page);
  }

  // La notice, puis le retour : l'encart attend encore « Verstanden ».
  await encart.getByRole('link', { name: de.nouveautes_lire_la_notice }).tap();
  await expect(page).toHaveURL(/\/confidentialite$/);
  await page.goBack();
  await expect(encart).toBeVisible();

  await context.setOffline(true);
  await page.reload();
  await expect(encart).toBeVisible();
  await compris.tap();
  await expect(encart).toHaveCount(0);
  await page.reload();
  await expect(onglets).toBeVisible();
  await expect(encart).toHaveCount(0);
  await context.setOffline(false);

  await page.goto('/compte');
  // Le triangle dit que le bloc s'ouvre : le navigateur ne le dessine que pour un `list-item`.
  await expect(page.getByText(de.nouveautes_titre)).toHaveCSS('display', 'list-item');
  await page.getByText(de.nouveautes_titre).tap();
  // Deux entrées annoncent chacune un changement de la notice : toute la liste se lit ici.
  await expect(page.getByText(de.nouveautes_notice).first()).toBeVisible();
  await sansDefilementHorizontal(page);
});
