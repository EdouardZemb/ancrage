/*
 * « Anhören » (lot E1), de bout en bout : sur le cours d'exemple, un compte neuf répond à une carte,
 * puis l'écoute, réseau coupé dès que le son est chargé. Le son est vrai : le navigateur le lit, et
 * les boutons s'y placent. La carte jugée compte, et part au retour du réseau.
 *
 * Il tourne avec les tests des deux versions, pour son compte neuf (`compte-neuf.ts`).
 */
import { expect } from '@playwright/test';
import { formater, TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { compteDeHeute, repondreALaTete } from '../aide-cours.js';
import { test } from '../aide-csp.js';
import { retourDuReseau } from '../aide-hors-ligne.js';
import type { VersionServie } from './aide-versions.js';
import { compteNeufSurHeute } from './compte-neuf.js';

test.use({ locale: 'de-DE' });

const t = TEXTES_COURS.de;

let serveur: VersionServie | undefined;

test.afterEach(async () => {
  await serveur?.arreter();
  serveur = undefined;
});

test('une_carte_vue_s_ecoute_et_se_juge_sans_reseau', async ({ page, context }) => {
  serveur = await compteNeufSurHeute(page, test.info().outputPath('ancrage.sqlite'));
  const bouton = (nom: string) => page.getByRole('button', { name: nom, exact: true });

  await test.step('1. rien à écouter avant la première carte', async () => {
    // L'adresse change avant que l'onglet ne soit dessiné : la lecture attend la ligne de compte.
    await expect.poll(async () => (await compteDeHeute(page)).dues).toBe(0);
    await expect(bouton(t.ecoute_ouvrir)).toHaveCount(0);
    await repondreALaTete(page);
    // Le bouton de l'écoute est discret, sans fond : le bouton plein de l'écran est celui de la
    // réponse (U2-D10).
    await expect(bouton(t.ecoute_ouvrir)).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(
      page.locator('#onglet-courant .controls:has(.progressline) :is(.small-btn, .primary)'),
    ).toHaveCount(0);
    await bouton(t.ecoute_ouvrir).click();
  });

  const audio = page.locator('audio.ecoute');
  const position = () => audio.evaluate((son: HTMLAudioElement) => son.currentTime);

  await test.step('2. la séance chargée se passe du réseau', async () => {
    await bouton(formater(t.ecoute_minuten, { n: 5 })).click();
    await expect(page.getByText(t.ecoute_offline)).toBeVisible();
    await context.setOffline(true);
    await expect(page.getByText(formater(t.ecoute_karte, { i: 1, n: 1 }))).toBeVisible();
    // Le son avance : il commence seul, ou au bouton de lecture si le navigateur l'attend.
    await audio.evaluate((son: HTMLAudioElement) => son.play());
    await expect.poll(position).toBeGreaterThan(0.2);
  });

  await test.step('3. « suivant » donne la réponse, puis juge la carte', async () => {
    const duree = await audio.evaluate((son: HTMLAudioElement) => son.duration);
    await bouton(t.ecoute_reponse).click();
    await expect(page.locator('.card .back')).toBeVisible();
    // La réponse commence après la question et le temps de répondre, et le son continue.
    const reponse = await position();
    expect(reponse).toBeGreaterThan(5);
    await expect.poll(position).toBeGreaterThan(reponse + 0.2);
    expect(duree).toBeGreaterThan(reponse + 3);
    await bouton(t.cartes_su).click();
    await expect(page.getByText(formater(t.ecoute_bilan, { su: 1, revoir: 0 }))).toBeVisible();
  });

  await test.step('4. la réponse part au retour du réseau', async () => {
    const envoi = page.waitForRequest(
      (requete) => requete.method() === 'POST' && requete.url().endsWith('/journal'),
    );
    await retourDuReseau(page);
    const { evenements } = (await envoi).postDataJSON() as {
      evenements: { resultat?: { mode?: string } }[];
    };
    expect(evenements.at(-1)?.resultat?.mode).toBe('retournee');
  });
});
