/*
 * Le signalement d'une erreur de contenu (lot « signaler », ADR-0016), de bout en bout, au Pixel 7 et
 * en allemand : une carte retournée dans « Karteikarten » se signale en deux appuis, sans réseau ; le
 * signalement part au retour du réseau ; l'administration le liste, puis « Traité » l'efface.
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`), sur son compte et sa base.
 */
import { expect } from '@playwright/test';
import { TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { textesAdmin } from '../../src/client/textes.js';
import { ouvrirOnglet } from '../aide-cours.js';
import { test } from '../aide-csp.js';
import { sansDefilementHorizontal } from '../aide-mise-en-page.js';
import type { VersionServie } from './aide-versions.js';
import { compteNeufSurHeute, exempleRetouche, sansDefinitionEnPoints } from './compte-neuf.js';

// Les écrans en allemand, comme sur le téléphone de l'apprenante.
test.use({ locale: 'de-DE' });

const de = TEXTES_COURS.de;

let serveur: VersionServie | undefined;

test.afterEach(async () => {
  await serveur?.arreter();
  serveur = undefined;
});

test('une_erreur_signalee_hors_ligne_arrive_a_l_administration', async ({ page, context }) => {
  serveur = await compteNeufSurHeute(page, test.info().outputPath('ancrage.sqlite'), {
    // La carte tirée au hasard garde ses deux boutons.
    exemple: sansDefinitionEnPoints(exempleRetouche(test.info().outputPath('exemple'), [])),
  });
  const signaler = page.getByRole('button', { name: de.signaler, exact: true });
  const retourner = page.getByRole('button', { name: de.cartes_retourner });

  await ouvrirOnglet(page, 'cartes');
  await page.getByRole('checkbox', { name: de.cartes_saisie }).uncheck();
  // Avant la réponse, rien à signaler.
  await expect(retourner).toBeVisible();
  await expect(signaler).toHaveCount(0);
  await retourner.tap();

  await context.setOffline(true);
  await signaler.tap();
  const motif = page.getByRole('button', { name: de.signaler_faute_de_frappe });
  await expect(motif).toBeVisible();
  await sansDefilementHorizontal(page);
  // Une cible de 44 px au moins, pour le pouce.
  expect((await motif.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
  await motif.tap();
  await expect(page.getByText(de.signaler_merci)).toBeVisible();
  // La carte attend toujours son jugement.
  await expect(page.getByRole('button', { name: de.cartes_su, exact: true })).toBeVisible();

  const envoi = page.waitForResponse((reponse) => reponse.url().endsWith('/signalements'));
  await context.setOffline(false);
  expect((await envoi).status()).toBe(204);

  await page.goto('/admin');
  const liste = page.getByTestId('liste-signalements');
  await expect(liste.locator(':scope > li')).toHaveCount(1);
  await expect(liste).toContainText(`${textesAdmin.signalement_faute_de_frappe} : 1`);
  await sansDefilementHorizontal(page);
  await liste.getByRole('button').tap();
  await expect(page.getByText(textesAdmin.signalements_aucun)).toBeVisible();
});
