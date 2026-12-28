/*
 * Annuler la dernière réponse (lot U4), de bout en bout : réseau coupé, une carte manquée par erreur
 * revient ; sa réponse et son annulation partent au retour du réseau, et un second appareil de la même
 * personne ne compte pas la réponse. Un double toucher sur le bouton ne juge pas la carte revenue.
 *
 * Puis la place du bouton (U4-D10), à 360 × 640 en allemand et à 320 × 568 en allemand et en français :
 * une cible de 44 px au bout de la ligne des compteurs, sans ligne de plus, dans « Heute » et dans
 * l'onglet des cartes ; et l'écran de fin, qui l'offre encore.
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`), sur ses comptes et ses bases :
 * le lien du propriétaire ne sert qu'une fois.
 */
import { devices, expect, type Locator, type Page } from '@playwright/test';
import { TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { ouvrirOnglet } from '../aide-cours.js';
import { test } from '../aide-csp.js';
import { pageControlee, retourDuReseau } from '../aide-hors-ligne.js';
import { sansDefilementHorizontal } from '../aide-mise-en-page.js';
import type { VersionServie } from './aide-versions.js';
import { compteNeufSurHeute, pourChaqueEcran } from './compte-neuf.js';

/** Le côté d'une cible, en px, pour le pouce (U2-D19). */
const CIBLE = 44;
/** Ce dont la question peut descendre, en px : le bouton tient dans la ligne, sans en ajouter une. */
const DESCENTE = 12;
const CHAPITRE = 'cntctqb2';

type Textes = (typeof TEXTES_COURS)['de'];

const annuler = (page: Page, t: Textes): Locator =>
  page.getByRole('button', { name: t.annuler_nom, exact: true });

async function repondre(page: Page, t: Textes, su: boolean): Promise<void> {
  await page.getByRole('button', { name: t.cartes_retourner, exact: true }).tap();
  await page.getByRole('button', { name: su ? t.cartes_su : t.cartes_pas_su, exact: true }).tap();
}

/** L'onglet des cartes, sur un chapitre et un sens où aucune carte ne se tape. */
async function versLesCartes(page: Page, t: Textes): Promise<void> {
  await ouvrirOnglet(page, 'cartes');
  await page.getByLabel(t.choix_chapitre, { exact: true }).selectOption(CHAPITRE);
  await page.getByLabel(t.choix_sens, { exact: true }).selectOption('direct');
}

/** Deux touchers bruts au milieu du bouton : ils n'attendent pas que la page écoute de nouveau. */
async function toucherDeuxFois(page: Page, bouton: Locator): Promise<void> {
  const boite = await bouton.boundingBox();
  if (boite === null) throw new Error('le bouton n’est pas à l’écran');
  const [x, y] = [boite.x + boite.width / 2, boite.y + boite.height / 2];
  await page.touchscreen.tap(x, y);
  await page.touchscreen.tap(x, y);
}

test.describe('le journal', () => {
  test.use({ locale: 'de-DE' });
  let serveur: VersionServie | undefined;
  test.afterEach(async () => {
    await serveur?.arreter();
    serveur = undefined;
  });

  test('une_reponse_annulee_sans_reseau_ne_compte_pas_non_plus_sur_un_second_appareil', async ({
    page,
    context,
    browser,
    baseURL,
  }) => {
    test.setTimeout(60_000);
    const t = TEXTES_COURS.de;
    serveur = await compteNeufSurHeute(page, test.info().outputPath('ancrage.sqlite'));
    await pageControlee(page);
    await versLesCartes(page, t);
    await context.setOffline(true);

    const enonce = page.locator('.cours .card .front');
    const ligne = page.locator('.cours .progressline');
    const [premiere, avant] = [await enonce.textContent(), await ligne.textContent()];
    await repondre(page, t, false);
    await expect(annuler(page, t)).toBeVisible();
    await toucherDeuxFois(page, annuler(page, t));

    await expect(enonce).toHaveText(premiere ?? '');
    await expect(ligne).toHaveText(avant ?? '');
    await expect(page.locator('.cours .card')).toBeFocused();
    await expect(page.getByRole('button', { name: t.cartes_su, exact: true })).toBeVisible();
    await expect(annuler(page, t)).toHaveCount(0);
    // Une seconde touche de validation, elle non plus, ne juge rien.
    await page.keyboard.press('Enter');
    await expect(ligne).toHaveText(avant ?? '');

    const envoi = page.waitForResponse(
      (reponse) => reponse.request().method() === 'POST' && reponse.url().endsWith('/journal'),
    );
    await retourDuReseau(page);
    const rendue = await envoi;
    expect(rendue.status()).toBe(200);
    const { evenements } = rendue.request().postDataJSON() as {
      evenements: { id: string; type: string; resultat: { reponse?: string } }[];
    };
    expect(evenements.map(({ type }) => type)).toEqual(['reponse', 'annulation']);
    expect(evenements[1]?.resultat.reponse).toBe(evenements[0]?.id);

    // Le second appareil : la même session, et rien d'autre du premier.
    const { cookies } = await context.storageState();
    const autre = await browser.newContext({
      ...devices['Pixel 7'],
      baseURL,
      locale: 'de-DE',
      storageState: { cookies, origins: [] },
    });
    try {
      const seconde = await autre.newPage();
      const recu = seconde.waitForResponse((reponse) => /\/journal(\?|$)/.test(reponse.url()));
      await seconde.goto(page.url().replace(/[^/]+$/, 'heute'));
      expect(JSON.stringify(await (await recu).json())).toContain('"annulation"');
      await expect(seconde.locator('.cours .progressline strong')).toContainText(/^Heute: 0 /);
    } finally {
      await autre.close();
    }
  });
});

/** Le bouton est une cible, dans la largeur, et aucune ligne ne s'ajoute. */
async function tientSaPlace(page: Page, t: Textes, ou: string): Promise<void> {
  const bouton = annuler(page, t);
  await expect(bouton).toBeVisible();
  await sansDefilementHorizontal(page);
  const boite = await bouton.boundingBox();
  const carte = page.locator('.cours .card');
  const avec = await carte.boundingBox();
  await page.screenshot({ path: test.info().outputPath(`${ou}.png`) });
  // Caché, le bouton n'a plus de nom à l'écran : il se retrouve par sa classe.
  const cache = page.locator('.cours .linkbtn.annuler');
  await cache.evaluate((e: HTMLElement) => e.style.setProperty('display', 'none'));
  const sans = await carte.boundingBox();
  await cache.evaluate((e: HTMLElement) => e.style.removeProperty('display'));
  test.info().annotations.push({
    type: `la place du bouton, ${ou}`,
    description: JSON.stringify({ boite, avec, sans }),
  });
  if (boite === null || avec === null || sans === null) {
    throw new Error('le bouton ou la carte n’a pas de boîte');
  }
  expect(boite.height, `hauteur, ${ou}`).toBeGreaterThanOrEqual(CIBLE);
  expect(boite.width, `largeur, ${ou}`).toBeGreaterThanOrEqual(CIBLE);
  expect(boite.y + boite.height, `bas du bouton, ${ou}`).toBeLessThanOrEqual(avec.y);
  expect(avec.y - sans.y, `descente de la question, ${ou}`).toBeLessThanOrEqual(DESCENTE);
}

pourChaqueEcran((compteNeuf, ecran) => {
  const t = TEXTES_COURS[ecran.langue];

  test('le_bouton_tient_au_bout_des_compteurs_sans_pousser_la_question', async ({ page }) => {
    test.setTimeout(60_000);
    await compteNeuf(page);
    // Une carte sans descente : la question suivante est sous la ligne.
    await versLesCartes(page, t);
    await repondre(page, t, true);
    await tientSaPlace(page, t, `cartes-${ecran.nom}`);

    // Jusqu'à l'écran de fin : le bouton y est sous le bilan.
    const fin = page.locator('.cours .done');
    const carte = page.getByRole('button', { name: t.cartes_retourner, exact: true });
    for (let rang = 0; rang < 30; rang++) {
      await expect(carte.or(fin)).toBeVisible();
      if (await fin.isVisible()) break;
      await repondre(page, t, true);
    }
    await expect(fin.getByRole('button', { name: t.annuler_nom, exact: true })).toBeVisible();
    await sansDefilementHorizontal(page);

    await ouvrirOnglet(page, 'heute');
    await repondre(page, t, true);
    await tientSaPlace(page, t, `heute-${ecran.nom}`);
  });
});
