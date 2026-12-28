/*
 * L'encart des nouveautés après une mise à jour (lot A1), de bout en bout, à 360 × 640 et en
 * allemand : un compte neuf n'en voit rien ; le même, vieilli dans la base et sans marque sur
 * l'appareil, comme un compte d'avant la mise à jour, le voit, hors ligne aussi, et une seule fois.
 * Dans un cours, il est sous la barre d'onglets, qui ne bouge pas, et le champ d'une question à
 * taper ne prend le focus qu'une fois l'encart refermé (lot U2, U2-D2 et U2-D3) ; le bouton de la
 * question ne va au bas de l'écran qu'alors (U2-D13).
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`), sur son compte et sa base.
 */
import { expect } from '@playwright/test';
import { TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { NOUVEAUTES } from '../../src/client/nouveautes.js';
import { textes } from '../../src/client/textes.js';
import { ouvrirOnglet } from '../aide-cours.js';
import { test } from '../aide-csp.js';
import { pageControlee } from '../aide-hors-ligne.js';
import { sansDefilementHorizontal } from '../aide-mise-en-page.js';
import type { VersionServie } from './aide-versions.js';
import { compteNeufSurHeute, encartSousLaBarreDOnglets, vieillirLeCompte } from './compte-neuf.js';

// Les écrans en allemand, comme sur le téléphone de l'apprenante.
test.use({ locale: 'de-DE' });

const de = textes.de;
const deCours = TEXTES_COURS.de;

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

  // Un petit téléphone, et un onglet dont la question se tape : l'onglet des exercices tire la
  // sienne au hasard, sauf dans la famille dont toutes les questions se tapent.
  await page.setViewportSize({ width: 360, height: 640 });
  await ouvrirOnglet(page, 'exercices');
  await page.getByLabel(deCours.choix_exercice).selectOption('plural');
  const champ = page.getByRole('textbox', { name: deCours.exercices_antwort, exact: true });
  // Sans encart, le champ prend le focus dès l'affichage. Il nomme la touche du clavier du
  // téléphone qui vérifie (U2-D16).
  await expect(champ).toBeFocused();
  await expect(champ).toHaveJSProperty('enterKeyHint', 'done');

  // Le compte devient celui d'une personne d'avant la mise à jour.
  await vieillirLeCompte(page, fichier);

  await pageControlee(page);
  await page.reload();
  await expect(encart).toBeVisible();
  // L'encart ouvert, rien ne déplace la page (U2-D3) : le champ est là, sans le focus, et la page
  // est en haut. L'encart est sous la barre d'onglets, court : le début de l'onglet se voit (U2-D2).
  await expect(champ).toBeVisible();
  await expect(champ).not.toBeFocused();
  const barreAvant = await encartSousLaBarreDOnglets(page, encart);
  // De même sur un onglet sans question.
  await ouvrirOnglet(page, 'apercu');
  expect(await encartSousLaBarreDOnglets(page, encart)).toBe(barreAvant);
  await ouvrirOnglet(page, 'exercices');
  await expect(champ).not.toBeFocused();
  await sansDefilementHorizontal(page);
  const compris = encart.getByRole('button', { name: de.nouveautes_compris });
  // Une cible de 44 px au moins, pour le pouce.
  expect((await compris.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);

  // La suite, repliée dès que la version a plus d'une ligne : dépliée d'un toucher, elle tient dans
  // la largeur (A1-D9, U2-D2).
  if ((NOUVEAUTES.at(-1)?.lignes.de.length ?? 0) > 1) {
    const repliee = encart.locator('details li').first();
    await expect(repliee).toBeHidden();
    const deplier = encart.locator('summary');
    expect((await deplier.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
    await deplier.tap();
    await expect(repliee).toBeVisible();
    await sansDefilementHorizontal(page);
  } else {
    // Une entrée d'une seule ligne n'a pas de suite : le rapport dit que rien n'en est mesuré.
    test.info().annotations.push({
      type: 'non mesuré',
      description: 'la dernière nouveauté n’a qu’une ligne : la suite repliée n’est pas lue',
    });
  }

  // La notice, puis le retour : l'encart attend encore « Verstanden ».
  await encart.getByRole('link', { name: de.nouveautes_lire_la_notice }).tap();
  await expect(page).toHaveURL(/\/confidentialite$/);
  await page.goBack();
  await expect(encart).toBeVisible();

  await context.setOffline(true);
  await page.reload();
  await expect(encart).toBeVisible();
  await expect(champ).not.toBeFocused();
  // Hors ligne, le bandeau de la session est au-dessus du cours : la barre se mesure de nouveau.
  const barreHorsLigne = await encartSousLaBarreDOnglets(page, encart);
  await compris.tap();
  await expect(encart).toHaveCount(0);
  // L'encart refermé, le champ prend le focus, et la barre d'onglets n'a pas bougé. Le bouton de la
  // question, resté à sa place sous l'encart, va au bas de l'écran, qui lui garde sa place (U2-D13).
  await expect(champ).toBeFocused();
  expect((await onglets.boundingBox())?.y, "haut de la barre d'onglets").toBe(barreHorsLigne);
  // Hors ligne, le pied de page n'a pas de version : la barre se mesure ici sans le geste commun.
  const reponse = page.locator('.barre-reponse');
  await expect(reponse).toHaveCSS('position', 'fixed');
  await expect(reponse.getByRole('button', { name: deCours.pruefen })).toBeVisible();
  await expect(async () => {
    const boite = await reponse.boundingBox();
    expect((boite?.y ?? 0) + (boite?.height ?? 0), 'bas de la barre de réponse').toBe(640);
    const place = await page.evaluate(() =>
      document.documentElement.style.getPropertyValue('--place-barre'),
    );
    expect(place, 'place gardée à la barre').toBe(`${Math.ceil(boite?.height ?? 0)}px`);
  }).toPass();
  await page.reload();
  await expect(onglets).toBeVisible();
  await expect(encart).toHaveCount(0);
  await context.setOffline(false);

  await page.goto('/compte');
  // Le triangle dit que le bloc s'ouvre : le navigateur ne le dessine que pour un `list-item`.
  await expect(page.getByText(de.nouveautes_titre)).toHaveCSS('display', 'list-item');
  await page.getByText(de.nouveautes_titre).tap();
  // Chacune est sous son jour, la plus récente seule ouverte ; un jour se touche sur 44 px (U5-D8).
  const entrees = page.locator('details.toutes-les-nouveautes details');
  expect(
    await entrees.evaluateAll((liste) => liste.map((e) => (e as HTMLDetailsElement).open)),
  ).toEqual((await entrees.all()).map((_, rang) => rang === 0));
  const jour = await entrees.nth(1).locator('summary').boundingBox();
  expect(jour?.height, 'hauteur du jour d’une nouveauté').toBeGreaterThanOrEqual(44);
  // Deux entrées annoncent chacune un changement de la notice : toute la liste se lit ici, une
  // entrée ouverte après l'autre.
  const annonce = entrees.filter({ hasText: de.nouveautes_notice }).first();
  if (!(await annonce.evaluate((e) => (e as HTMLDetailsElement).open))) {
    await annonce.locator('summary').tap();
  }
  await expect(annonce.getByText(de.nouveautes_notice)).toBeVisible();
  await sansDefilementHorizontal(page);
});
