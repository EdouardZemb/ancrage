/*
 * La suite que propose la fin d'une séance (lot U2, U2-D31), de bout en bout, sur le cours d'exemple
 * passé en français, la langue la plus longue, à 360 puis à 320 px de large : la séance arrêtée
 * nomme la fiche à remplir et y mène par un bouton, à côté de la série suivante, qui reste le seul
 * bouton plein. Dans la liste des fiches, c'est cette fiche qui porte le bouton plein (U2-D5).
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`) : il lui faut un compte neuf
 * sur une base à lui (`compteNeufSurHeute`).
 */
import { expect, type Page } from '@playwright/test';
import { formater, TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { finirUneSeance, ouvrirOnglet } from '../aide-cours.js';
import { test } from '../aide-csp.js';
import { sansDefilementHorizontal } from '../aide-mise-en-page.js';
import type { VersionServie } from './aide-versions.js';
import { compteNeufSurHeute, exempleEnFrancais } from './compte-neuf.js';

test.use({ locale: 'fr-FR', viewport: { width: 360, height: 640 } });

const fr = TEXTES_COURS.fr;

let serveur: VersionServie | undefined;

test.afterEach(async () => {
  await serveur?.arreter();
  serveur = undefined;
});

/** Le titre de la fiche que nomme l'écran de fin, lu dans sa phrase. */
async function ficheNommee(page: Page): Promise<string> {
  const [avant, apres] = fr.heute_suite_fiche.split('{titre}');
  const phrase = page.locator('#onglet-courant .done p').filter({ hasText: avant });
  await expect(phrase).toHaveCount(1);
  const texte = await phrase.innerText();
  const titre = texte.slice(avant.length, texte.length - apres.length);
  expect(texte).toBe(formater(fr.heute_suite_fiche, { titre }));
  expect(titre.length, 'le titre de la fiche').toBeGreaterThan(0);
  return titre;
}

/** À cette largeur, le bouton de la suite est sous le doigt, dans l'écran, et rien ne dépasse. */
async function suiteSousLeDoigt(page: Page, largeur: number): Promise<void> {
  await page.setViewportSize({ width: largeur, height: largeur === 320 ? 568 : 640 });
  const fin = page.locator('#onglet-courant .done');
  const versLesFiches = fin.getByRole('button', { name: fr.heute_vers_feuilles });
  const boite = await versLesFiches.boundingBox();
  expect(boite?.height, `hauteur du bouton à ${largeur} px`).toBeGreaterThanOrEqual(44);
  expect(boite?.x, `bord gauche du bouton à ${largeur} px`).toBeGreaterThanOrEqual(0);
  expect((boite?.x ?? 0) + (boite?.width ?? largeur + 1)).toBeLessThanOrEqual(largeur);
  await sansDefilementHorizontal(page);
}

test('la_fin_d_une_seance_propose_la_fiche_a_remplir_que_la_liste_met_en_avant', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const fin = page.locator('#onglet-courant .done');
  let titre = '';

  await test.step('1. la séance arrêtée nomme la fiche, à côté de la série suivante', async () => {
    const exemple = exempleEnFrancais(test.info().outputPath('exemple'));
    serveur = await compteNeufSurHeute(page, test.info().outputPath('ancrage.sqlite'), {
      langue: 'fr',
      exemple,
    });
    await expect(page.locator('#onglet-courant .card').first()).toBeVisible();
    await expect(page.getByRole('button', { name: fr.heute_vers_feuilles })).toHaveCount(0);

    await finirUneSeance(page, fr);

    titre = await ficheNommee(page);
    // Un seul bouton plein sur l'écran de fin : la série suivante.
    await expect(fin.locator('button.primary')).toHaveText([fr.heute_encore]);
    await expect(fin.getByRole('button', { name: fr.heute_vers_plan })).toHaveCount(0);
  });

  await test.step('2. à 360 puis à 320 px, son bouton est sous le doigt et rien ne dépasse', async () => {
    await suiteSousLeDoigt(page, 360);
    await suiteSousLeDoigt(page, 320);
  });

  await test.step('3. le bouton mène aux fiches, où cette fiche porte le bouton plein', async () => {
    await fin.getByRole('button', { name: fr.heute_vers_feuilles }).click();

    await expect(page).toHaveURL(/\/feuilles$/);
    const pleins = page.locator('#onglet-courant .fiches li').filter({
      has: page.locator('button.small-btn'),
    });
    await expect(pleins).toHaveCount(1);
    await expect(pleins).toContainText(titre);
    await sansDefilementHorizontal(page);
  });

  await test.step('4. de retour sur « Aujourd’hui », l’écran de fin la propose encore', async () => {
    await ouvrirOnglet(page, 'heute');
    expect(await ficheNommee(page)).toBe(titre);
  });
});
