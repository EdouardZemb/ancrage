/*
 * « Anhören » (lot E1), de bout en bout : sur le cours d'exemple, un compte neuf répond à une carte,
 * puis l'écoute, réseau coupé dès que le son est chargé. Le son est vrai : le navigateur le lit, et
 * les boutons s'y placent. La carte jugée s'annule depuis l'écran de fin, qui rouvre l'écoute en pause à sa
 * réponse (U4-D11) ; jugée de nouveau, elle compte, et tout part au retour du réseau.
 *
 * Il tourne avec les tests des deux versions, pour son compte neuf (`compte-neuf.ts`).
 */
import { expect } from '@playwright/test';
import { formater, TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { compteDeHeute, repondreALaTete } from '../aide-cours.js';
import { test } from '../aide-csp.js';
import { retourDuReseau } from '../aide-hors-ligne.js';
import { sansDefilementHorizontal } from '../aide-mise-en-page.js';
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

  await test.step('4. le verdict annulé, l’écoute se rouvre en pause à la réponse', async () => {
    await bouton(t.annuler_nom).tap();
    await expect(page.locator('.card .back')).toBeVisible();
    await expect(page.locator('.card')).toBeFocused();
    await expect.poll(position).toBeGreaterThan(5);
    const [arrete, la] = [
      await audio.evaluate((son: HTMLAudioElement) => son.paused),
      await position(),
    ];
    expect(arrete).toBe(true);
    // Le son, relancé, part de là.
    await audio.evaluate((son: HTMLAudioElement) => son.play());
    await expect.poll(position).toBeGreaterThan(la + 0.2);
    await bouton(t.cartes_pas_su).tap();
    await expect(page.getByText(formater(t.ecoute_bilan, { su: 0, revoir: 1 }))).toBeVisible();
  });

  await test.step('5. les réponses partent au retour du réseau, l’annulation entre elles', async () => {
    const envoi = page.waitForRequest(
      (requete) => requete.method() === 'POST' && requete.url().endsWith('/journal'),
    );
    await retourDuReseau(page);
    const { evenements } = (await envoi).postDataJSON() as {
      evenements: { type: string; resultat?: { mode?: string; juste?: boolean } }[];
    };
    expect(evenements.slice(-3).map(({ type }) => type)).toEqual([
      'reponse',
      'annulation',
      'reponse',
    ]);
    expect(evenements.at(-1)?.resultat).toMatchObject({ mode: 'ecoutee', juste: false });
  });
});

test('le_bouton_d_annuler_tient_dans_la_ligne_de_l_ecoute', async ({ page }) => {
  serveur = await compteNeufSurHeute(page, test.info().outputPath('ancrage.sqlite'));
  const bouton = (nom: string) => page.getByRole('button', { name: nom, exact: true });
  // Trois cartes vues : la première jugée à l'écoute, il en reste à écouter.
  for (let i = 0; i < 3; i++) await repondreALaTete(page);
  await bouton(t.ecoute_ouvrir).click();
  await bouton(formater(t.ecoute_minuten, { n: 5 })).click();
  await expect(page.getByText(t.ecoute_offline)).toBeVisible();
  const carte = page.locator('.cours .card');
  const hauts: number[] = [];
  const beenden: number[] = [];
  const placeDeBeenden = async () =>
    (await bouton(t.ecoute_beenden).boundingBox())?.x ?? Number.NaN;
  const hautDeLaCarte = async () => (await carte.boundingBox())?.y ?? Number.NaN;
  const LARGEURS = [320, 360, 412];
  for (const width of LARGEURS) {
    await page.setViewportSize({ width, height: 640 });
    hauts.push(await hautDeLaCarte());
    beenden.push(await placeDeBeenden());
  }
  await bouton(t.ecoute_reponse).click();
  await bouton(t.cartes_su).click();
  for (const [i, width] of LARGEURS.entries()) {
    await page.setViewportSize({ width, height: 640 });
    const boite = await bouton(t.annuler_nom).boundingBox();
    expect(boite?.height, `hauteur à ${width} px`).toBeGreaterThanOrEqual(44);
    await sansDefilementHorizontal(page);
    await page.screenshot({ path: test.info().outputPath(`ecoute-${width}.png`) });
    expect(Math.abs((await hautDeLaCarte()) - hauts[i]), `descente à ${width} px`).toBeLessThan(1);
    // « Beenden » n'a pas bougé : le doigt qui le vise ne trouve pas « Rückgängig ».
    expect(
      Math.abs((await placeDeBeenden()) - beenden[i]),
      `« Beenden » à ${width} px`,
    ).toBeLessThan(1);
  }
});
