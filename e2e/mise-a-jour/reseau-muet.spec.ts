/*
 * Ouvrir sans attendre le serveur, et un contenu neuf qui n'interrompt pas une carte (lot H1,
 * ancrage#412), au Pixel 7. Playwright, `setOffline` compris, fait échouer une requête aussitôt : un
 * téléphone qui se croit connecté l'attend. Le parcours retient donc les requêtes à l'API par une
 * route qui ne répond pas.
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`), sur son compte et sa base.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, type Page, type Route } from '@playwright/test';
import { TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { textes } from '../../src/client/textes.js';
import { etatSynchro, ouvrirOnglet } from '../aide-cours.js';
import { test } from '../aide-csp.js';
import { pageControlee } from '../aide-hors-ligne.js';
import { servirVersion, type VersionServie } from './aide-versions.js';
import { compteNeufSurHeute, exempleRetouche } from './compte-neuf.js';

test.use({ locale: 'de-DE' });

const t = TEXTES_COURS.de;
const TITRE = 'Küchenwörter (Beispielkurs)';
const TITRE_NEUF = 'Küchenwörter (neue Fassung)';

let serveur: VersionServie | undefined;
test.afterEach(async () => {
  await serveur?.arreter();
  serveur = undefined;
});

/** Retient chaque requête à l'API de `chemin`, sans jamais y répondre ; rend celles qui attendent. */
async function retenir(page: Page, chemin: string | RegExp): Promise<Route[]> {
  const retenues: Route[] = [];
  await page.context().route(chemin, (route) => {
    retenues.push(route);
  });
  return retenues;
}

/** La carte affichée est retournée, puis jugée sue. */
async function repondre(page: Page): Promise<void> {
  await page.getByRole('button', { name: t.cartes_retourner }).click();
  await page.getByRole('button', { name: t.cartes_su, exact: true }).click();
}

/** L'onglet des cartes, dans ce sens : direct, la carte se retourne ; inverse, le terme se tape. */
async function cartes(page: Page, sens: 'direct' | 'inverse'): Promise<void> {
  await ouvrirOnglet(page, 'cartes');
  await page.getByLabel(t.choix_sens, { exact: true }).selectOption(sens);
}

test('un_serveur_qui_ne_repond_pas_n_empeche_ni_d_ouvrir_ni_de_reviser', async ({ page }) => {
  serveur = await compteNeufSurHeute(page, test.info().outputPath('ancrage.sqlite'));
  await pageControlee(page);
  await expect(etatSynchro(page)).toHaveText(t.synchro_a_jour);

  const retenues = await retenir(page, '**/api/**');
  await page.reload();

  // Le cours est là bien avant les huit secondes qu'attend la vérification de la session.
  await expect(page.getByRole('heading', { name: TITRE })).toBeVisible({ timeout: 4000 });
  await expect(page.getByTestId('bandeau-session')).toHaveCount(0);
  await cartes(page, 'direct');
  await repondre(page);

  // Le serveur se tait toujours : l'écran dit que les réponses attendent.
  await expect(page.getByTestId('bandeau-session')).toHaveText(textes.de.session_hors_ligne, {
    timeout: 10_000,
  });
  expect(retenues.length).toBeGreaterThan(0);

  // Il répond de nouveau, sans que le navigateur le dise. Revenir sur la page relit la session, et la
  // réponse part sans en attendre une autre.
  await page.context().unroute('**/api/**');
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(page.getByTestId('bandeau-session')).toHaveCount(0);
  await expect(etatSynchro(page)).toHaveText(t.synchro_a_jour);
});

test('un_contenu_neuf_attend_que_la_carte_commencee_soit_finie', async ({ page }) => {
  const base = test.info().outputPath('ancrage.sqlite');
  const exemple = exempleRetouche(test.info().outputPath('exemple'), []);
  serveur = await compteNeufSurHeute(page, base, { exemple });
  await pageControlee(page);
  await expect(etatSynchro(page)).toHaveText(t.synchro_a_jour);

  await cartes(page, 'inverse');

  // Le cours change au serveur, et sa réponse tarde.
  await serveur.arreter();
  const manifeste = path.join(exemple, 'kueche', 'cours.yaml');
  writeFileSync(manifeste, readFileSync(manifeste, 'utf8').replace(TITRE, TITRE_NEUF));
  serveur = await servirVersion('a', base, exemple);
  const lecture = /\/api\/cours\/[0-9a-z]{8}$/;
  const retenues = await retenir(page, lecture);
  await page.reload();
  await expect(page.getByRole('heading', { name: TITRE })).toBeVisible();
  await ouvrirOnglet(page, 'cartes');
  const champ = page.getByRole('textbox');
  await champ.fill('Schwing');
  await expect.poll(() => retenues.length).toBe(1);

  const recu = page.waitForResponse(lecture);
  await retenues[0]?.continue();
  await (await recu).finished();
  // Le temps que l'écran l'aurait pris : la même carte, avec ce qui est tapé.
  await page.waitForTimeout(500);
  await expect(page.getByRole('heading', { name: TITRE })).toBeVisible();
  await expect(champ).toHaveValue('Schwing');

  // L'onglet quitté, le contenu neuf prend effet, et le champ est vide au retour.
  await ouvrirOnglet(page, 'apercu');
  await expect(page.getByRole('heading', { name: TITRE_NEUF })).toBeVisible();
  await ouvrirOnglet(page, 'cartes');
  await expect(champ).toHaveValue('');
});
