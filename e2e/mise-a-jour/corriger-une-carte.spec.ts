/*
 * Corriger une carte dans l'application (lot ED1, ADR-0024), de bout en bout, sur les trois écrans de
 * mesure : le propriétaire retourne une carte dans « Karteikarten », la corrige sans quitter sa série,
 * lit le refus du contrôle, puis enregistre. Le texte corrigé est au serveur ; l'administration le
 * montre, avec l'ancien, et l'annule.
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`), sur ses comptes et ses bases.
 */
import { expect, type Locator } from '@playwright/test';
import { TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { ouvrirOnglet } from '../aide-cours.js';
import { test } from '../aide-csp.js';
import { sansDefilementHorizontal } from '../aide-mise-en-page.js';
import { exempleRetouche, pourChaqueEcran, sansDefinitionEnPoints } from './compte-neuf.js';

const NEUVE = 'Eine Hilfe, die hier jemand geschrieben hat.';

pourChaqueEcran((compteNeuf, ecran) => {
  const t = TEXTES_COURS[ecran.langue];

  test('une_carte_se_corrige_sans_quitter_la_serie_et_l_administration_l_annule', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    // La carte tirée au hasard garde ses deux boutons.
    const exemple = exempleRetouche(test.info().outputPath('exemple'), []);
    await compteNeuf(page, { exemple: sansDefinitionEnPoints(exemple) });
    await ouvrirOnglet(page, 'cartes');
    await page.getByRole('checkbox', { name: t.cartes_saisie }).uncheck();
    const retourner = page.getByRole('button', { name: t.cartes_retourner });
    const corriger = page.getByRole('button', { name: t.corriger, exact: true });
    const fenetre = page.getByRole('dialog', { name: t.corriger_titre });
    const enregistrer = fenetre.getByRole('button', { name: t.corriger_enregistrer, exact: true });

    await test.step('1. après la réponse, la carte s’ouvre telle qu’elle se montre', async () => {
      await expect(retourner).toBeVisible();
      await expect(corriger).toHaveCount(0);
      await retourner.tap();
      const question = await page.locator('.card.flip .front').innerText();
      await corriger.tap();
      await expect(fenetre.locator('.card .front, .card .back').getByText(question)).toBeVisible();
      await sansDebordement(fenetre);
    });

    await test.step('2. un refus se dit en mots simples, et rien ne se perd', async () => {
      await fenetre.getByText(t.corriger_autres_textes).tap();
      const choix = fenetre.getByLabel(t.corriger_fausses_reponses);
      const avant = await choix.inputValue();
      await choix.fill('doppelt\ndoppelt');
      await sansDebordement(fenetre);
      await enregistrer.tap();
      await expect(fenetre.getByRole('alert')).toContainText(t.corriger_raison_doublon);
      await expect(choix).toHaveValue('doppelt\ndoppelt');
      await sansDebordement(fenetre);
      await choix.fill(avant);
    });

    await test.step('3. la correction s’enregistre, et la carte attend son jugement', async () => {
      await fenetre.getByLabel(t.corriger_aide, { exact: true }).fill(NEUVE);
      const envoi = page.waitForResponse((reponse) => reponse.url().endsWith('/corrections'));
      await enregistrer.tap();
      expect((await envoi).status()).toBe(200);
      await expect(fenetre.getByRole('status')).toHaveText(t.corriger_enregistree);
      await expect(fenetre.locator('ins')).toHaveText(NEUVE);
      await sansDebordement(fenetre);
      await fenetre.getByRole('button', { name: t.corriger_fermer }).tap();
      await expect(fenetre).toHaveCount(0);
      await expect(page.getByRole('button', { name: t.cartes_su, exact: true })).toBeVisible();
    });

    await test.step('4. l’administration la montre, et l’annule', async () => {
      await page.goto('/admin');
      const liste = page.getByTestId('liste-corrections');
      await expect(liste.locator(':scope > li')).toHaveCount(1);
      await expect(liste.locator('ins')).toHaveText(NEUVE);
      await sansDefilementHorizontal(page);
      await liste.getByRole('button').tap();
      await expect(liste.getByRole('button')).toHaveCount(0);
      await expect(liste).toContainText(TEXTES_COURS.fr.corriger_etat_annulee);
    });
  });
});

/** La fenêtre défile de haut en bas seulement, et tout ce qui s'y touche fait 44 px. */
async function sansDebordement(fenetre: Locator): Promise<void> {
  const { large, visible } = await fenetre.evaluate((noeud) => ({
    large: noeud.scrollWidth,
    visible: noeud.clientWidth,
  }));
  expect(large).toBeLessThanOrEqual(visible);
  const basses = await fenetre
    .locator('button, summary, textarea, label.case, label.choix')
    .evaluateAll((noeuds) =>
      noeuds
        .map((noeud) => ({ nom: noeud.textContent, h: noeud.getBoundingClientRect().height }))
        .filter(({ h }) => h > 0 && h < 44),
    );
  expect(basses).toEqual([]);
}
