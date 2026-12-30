/*
 * Annuler la dernière réponse (lot U4), de bout en bout : réseau coupé, une carte manquée par erreur
 * revient ; sa réponse et son annulation partent au retour du réseau, et un second appareil de la même
 * personne ne compte pas la réponse. Un double toucher sur le bouton ne juge pas la carte revenue.
 *
 * Puis la place du bouton (U4-D10), de 320 à 412 px de large, en allemand et en français : une cible de
 * 44 px au bout de la ligne des compteurs, qui ne descend la question que d'une ligne de texte au plus,
 * dans « Heute » et dans l'onglet des cartes ; et l'écran de fin, qui l'offre encore après un double
 * toucher sur la dernière carte.
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`), sur ses comptes et ses bases :
 * le lien du propriétaire ne sert qu'une fois.
 */
import { devices, expect, type Locator, type Page } from '@playwright/test';
import { TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { jugerLaCarteRetournee, ouvrirOnglet } from '../aide-cours.js';
import { test } from '../aide-csp.js';
import { pageControlee, retourDuReseau } from '../aide-hors-ligne.js';
import { sansDefilementHorizontal } from '../aide-mise-en-page.js';
import type { VersionServie } from './aide-versions.js';
import { compteNeufSurHeute, pourChaqueEcran } from './compte-neuf.js';

/** Le côté d'une cible, en px, pour le pouce (U2-D19). */
const CIBLE = 44;
/** Ce dont la question peut descendre, en px : une ligne du texte des compteurs, jamais une rangée. */
const DESCENTE = 19;
const CHAPITRE = 'cntctqb2';

type Textes = (typeof TEXTES_COURS)['de'];

const annuler = (page: Page, t: Textes): Locator =>
  page.getByRole('button', { name: t.annuler_nom, exact: true });

async function repondre(page: Page, t: Textes, su: boolean): Promise<void> {
  await page.getByRole('button', { name: t.cartes_retourner, exact: true }).tap();
  await jugerLaCarteRetournee(page, su, t);
}

/** L'onglet des cartes, sur un chapitre et un sens où aucune carte ne se tape. */
async function versLesCartes(page: Page, t: Textes): Promise<void> {
  await ouvrirOnglet(page, 'cartes');
  await page.getByLabel(t.choix_chapitre, { exact: true }).selectOption(CHAPITRE);
  await page.getByLabel(t.choix_sens, { exact: true }).selectOption('direct');
}

/**
 * Deux touchers bruts au milieu du bouton : le second n'attend pas que la page écoute de nouveau. Le
 * premier, si : une carte en points, que le tirage peut donner, laisse la page sourde 400 ms une fois jugée.
 */
async function toucherDeuxFois(page: Page, bouton: Locator): Promise<void> {
  await expect(page.locator('body[data-cours-sourd]')).toHaveCount(0);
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
    // Retournée, telle qu'avant le verdict ; celui d'une définition en points se donne par « Continuer ».
    const juger = page.getByRole('button', { name: t.cartes_su, exact: true });
    const continuer = page.getByRole('button', { name: t.niveau_continuer, exact: true });
    await expect(juger.or(continuer)).toBeVisible();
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

/** Les largeurs de téléphone où la place se mesure : la ligne ne se coupe pas au même mot. */
const LARGEURS = [320, 360, 375, 393, 412];

/**
 * Le bouton est une cible, dans la largeur, et la carte ne descend pas sous lui de plus que `DESCENTE`,
 * mesurée contre la page sans lui. À chaque largeur, telle quelle, puis sans ses voisins de ligne : le
 * compte à rebours et l'écoute n'existent pas dans tous les cours.
 */
async function tientSaPlace(page: Page, t: Textes, ou: string): Promise<void> {
  const fenetre = page.viewportSize();
  if (fenetre === null) throw new Error('la page n’a pas de fenêtre');
  await expect(annuler(page, t)).toBeVisible();
  await page.screenshot({ path: test.info().outputPath(`${ou}.png`) });
  for (const width of LARGEURS) {
    await page.setViewportSize({ width, height: fenetre.height });
    await sansDefilementHorizontal(page);
    for (const seul of [false, true]) {
      const releve = await page.locator('.cours .compteurs').evaluate((ligne, seule) => {
        const bouton = ligne.querySelector<HTMLElement>('.annuler');
        const carte = document.querySelector('.cours .card');
        if (bouton === null || carte === null) throw new Error('ni bouton ni carte');
        const voisins = [...(ligne.parentElement?.children ?? [])].filter((e) => e !== ligne);
        const montrer = (e: Element, display: string) =>
          (e as HTMLElement).style.setProperty('display', display);
        if (seule) for (const voisin of voisins) montrer(voisin, 'none');
        const { width: large, height: haut, bottom: bas } = bouton.getBoundingClientRect();
        const avec = carte.getBoundingClientRect().top;
        // Sans l'offre, la ligne n'a ni le bouton ni la boîte qui les tient ensemble.
        montrer(ligne, 'contents');
        montrer(bouton, 'none');
        const sans = carte.getBoundingClientRect().top;
        for (const e of [ligne, bouton, ...voisins])
          (e as HTMLElement).style.removeProperty('display');
        return { large, haut, bas, avec, sans };
      }, seul);
      const cas = `${ou} à ${width} px${seul ? ', seul sur sa ligne' : ''}`;
      test.info().annotations.push({ type: cas, description: JSON.stringify(releve) });
      expect(releve.haut, `hauteur, ${cas}`).toBeGreaterThanOrEqual(CIBLE);
      expect(releve.large, `largeur, ${cas}`).toBeGreaterThanOrEqual(CIBLE);
      expect(releve.bas, `bas du bouton, ${cas}`).toBeLessThanOrEqual(releve.avec);
      expect(releve.avec - releve.sans, `descente, ${cas}`).toBeLessThanOrEqual(DESCENTE);
    }
  }
  await page.setViewportSize(fenetre);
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

    // Jusqu'à l'écran de fin, chaque carte sue d'un double toucher : le second n'y annule ni n'y relance rien.
    const fin = page.locator('.cours .done');
    const carte = page.getByRole('button', { name: t.cartes_retourner, exact: true });
    for (let rang = 0; rang < 30; rang++) {
      await expect(carte.or(fin)).toBeVisible();
      if (await fin.isVisible()) break;
      await carte.tap();
      // Un toucher brut n'attend pas : la barre de réponse doit écouter de nouveau (U2-D15).
      await expect(page.locator('[data-sourde]')).toHaveCount(0);
      const enPoints = page.locator('.points .sorte');
      const juger = page.getByRole('button', { name: t.cartes_su, exact: true });
      await expect(juger.or(enPoints.first())).toBeVisible();
      if (await enPoints.first().isVisible()) {
        // Une définition en points (lot N6) : ses indispensables d'abord, puis « Continuer ».
        for (const point of await enPoints.first().getByRole('checkbox').all()) await point.check();
      }
      const continuer = page.getByRole('button', { name: t.niveau_continuer, exact: true });
      await toucherDeuxFois(page, juger.or(continuer));
    }
    await expect(fin.getByRole('button', { name: t.annuler_nom, exact: true })).toBeVisible();
    await sansDefilementHorizontal(page);

    await ouvrirOnglet(page, 'heute');
    await repondre(page, t, true);
    await tientSaPlace(page, t, `heute-${ecran.nom}`);
    await annuler(page, t).tap();
    await expect(page.locator('.cours .card')).toBeFocused();
  });
});
