/*
 * Une carte à extrait de musique (lot MU1), de bout en bout, en allemand, sur les cinq signaux de cloche
 * du cours d'exemple (`exemple-contenu/kueche/cartes/04-glocke.yaml`), dans Karteikarten puis au quiz.
 *
 *  - Le réseau est coupé avant la première portée : le morceau qui grave vient du précache, et le son se
 *    calcule sur le téléphone, sans fichier ;
 *  - une carte à lire montre sa portée sur le recto, et ne s'entend qu'une fois retournée ; une carte à
 *    l'oreille se joue à son arrivée et cache sa portée jusqu'à la réponse ; une carte aux deux modes a
 *    sa portée et son bouton ; l'accord de piano ne se montre qu'avec la réponse ;
 *  - à 320 px de large, la portée tient dans l'écran, les deux portées du piano aussi ;
 *  - au quiz, la portée est avec la question, les réponses sont des textes.
 *
 * Il tourne sous la politique de sécurité du contenu (`aide-csp.ts`) : graver n'y écrit aucun style
 * refusé, et le son passe par une adresse `blob:`.
 */
import { expect, type Page } from '@playwright/test';
import { TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { jugerLaCarteRetournee, ouvrirOnglet } from '../aide-cours.js';
import { test } from '../aide-csp.js';
import { couperLeReseauSurLeCours, pageControlee } from '../aide-hors-ligne.js';
import { sansDefilementHorizontal } from '../aide-mise-en-page.js';
import type { VersionServie } from './aide-versions.js';
import { compteNeufSurHeute } from './compte-neuf.js';

test.use({ locale: 'de-DE' });

const t = TEXTES_COURS.de;
const SIGNAL = 'Was sagt dieses Glockenzeichen?';
const TUSCH = 'Tusch zum Dessert';
/** Ce que chaque signal montre avant la réponse, par son verso. */
const SIGNAUX: Record<string, { portee: boolean; bouton: boolean }> = {
  'Das Essen ist fertig': { portee: true, bouton: false },
  'Die Küche schliesst': { portee: true, bouton: true },
  'Die Suppe ist heiss': { portee: false, bouton: true },
  'Der Teig ist aufgegangen': { portee: true, bouton: false },
};

let serveur: VersionServie | undefined;

test.afterEach(async () => {
  await serveur?.arreter();
  serveur = undefined;
});

/** Le nombre de lectures demandées au navigateur depuis le chargement de la page. */
const lectures = (page: Page) =>
  page.evaluate(() => (window as unknown as { lectures: number }).lectures);

/** La portée dessinée tient dans l'écran, et ses notes y sont. */
async function porteeLisible(page: Page, rang: number, notes: number): Promise<void> {
  const portee = page.locator('.cours .portee').nth(rang);
  await expect(portee).toHaveAttribute('data-etat', 'dessinee');
  await expect(portee).toHaveAttribute('role', 'img');
  await expect(portee).toHaveAttribute('aria-label', t.musique_portee);
  await expect(portee.locator('svg .vf-notehead')).toHaveCount(notes);
  const boite = await portee.locator('svg').boundingBox();
  const largeur = page.viewportSize()?.width ?? 0;
  expect(boite?.x, 'le bord gauche de la portée').toBeGreaterThanOrEqual(0);
  expect((boite?.x ?? 0) + (boite?.width ?? 0), 'le bord droit de la portée').toBeLessThanOrEqual(
    largeur,
  );
  expect(boite?.height, 'la hauteur de la portée').toBeGreaterThan(40);
}

test('une_carte_a_extrait_se_lit_et_s_entend_sans_reseau', async ({ page }) => {
  test.setTimeout(90_000);
  await page.addInitScript(() => {
    const fenetre = window as unknown as { lectures: number };
    fenetre.lectures = 0;
    const jouer = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function play() {
      if (this.src.startsWith('blob:')) fenetre.lectures++;
      return jouer.call(this);
    };
  });
  serveur = await compteNeufSurHeute(page, test.info().outputPath('ancrage.sqlite'));
  await pageControlee(page);
  await couperLeReseauSurLeCours(page);
  await page.setViewportSize({ width: 320, height: 640 });

  await ouvrirOnglet(page, 'cartes');
  const cours = page.locator('.cours');
  const chapitre = page.getByLabel(t.choix_chapitre, { exact: true });
  const option = chapitre.getByRole('option').filter({ hasText: 'Küchenglocke' });
  await chapitre.selectOption((await option.getAttribute('value')) as string);
  await page.getByRole('checkbox', { name: t.cartes_saisie }).uncheck();

  const ecouter = cours.getByRole('button', { name: t.musique_ecouter, exact: true });
  const retourner = page.getByRole('button', { name: t.cartes_retourner });
  const vues = new Set<string>();
  for (let rang = 0; rang < 5; rang++) {
    await expect(retourner).toBeVisible();
    const recto = (await cours.locator('.card .front').textContent()) ?? '';
    const avant = await lectures(page);
    const portees = await cours.locator('.portee').count();
    const bouton = await ecouter.count();
    if (portees > 0) await porteeLisible(page, 0, await notesDe(page));
    await sansDefilementHorizontal(page);
    if (rang === 0) await page.screenshot({ path: test.info().outputPath('recto-320.png') });

    await retourner.click();
    const verso = (await cours.locator('.card .back').textContent()) ?? '';
    if (recto === TUSCH) {
      expect([portees, bouton], 'l’accord ne se montre qu’avec la réponse').toEqual([0, 0]);
      // Deux portées, cinq notes : trois en haut, deux en bas.
      await porteeLisible(page, 0, 5);
      await expect(cours.locator('.portee svg .vf-stave')).toHaveCount(2);
      await sansDefilementHorizontal(page);
      await page.screenshot({ path: test.info().outputPath('piano-320.png') });
    } else {
      expect(recto).toBe(SIGNAL);
      const attendu = SIGNAUX[verso];
      expect(attendu, `le signal « ${verso} »`).toBeDefined();
      expect([portees > 0, bouton > 0], `avant la réponse, « ${verso} »`).toEqual([
        attendu?.portee,
        attendu?.bouton,
      ]);
      // À l'oreille, le signal s'est joué seul à son arrivée.
      if (attendu?.portee === false) expect(avant).toBeGreaterThan(0);
      await porteeLisible(page, 0, await notesDe(page));
    }
    // La réponse montrée, tout extrait s'entend.
    const jouees = await lectures(page);
    await ecouter.click();
    await expect.poll(() => lectures(page)).toBe(jouees + 1);
    vues.add(verso);
    await jugerLaCarteRetournee(page, true);
  }
  expect(vues.size, 'les cinq cartes du chapitre').toBe(5);
});

/** Le nombre de têtes de note de la première portée, une fois dessinée. */
async function notesDe(page: Page): Promise<number> {
  const portee = page.locator('.cours .portee').first();
  await expect(portee).toHaveAttribute('data-etat', 'dessinee');
  return portee.locator('svg .vf-notehead').count();
}

test('au_quiz_la_portee_accompagne_la_question', async ({ page }) => {
  test.setTimeout(60_000);
  serveur = await compteNeufSurHeute(page, test.info().outputPath('ancrage.sqlite'));
  await ouvrirOnglet(page, 'quiz');
  const cours = page.locator('.cours');
  const chapitre = page.getByLabel(t.choix_chapitre, { exact: true });
  const option = chapitre.getByRole('option').filter({ hasText: 'Küchenglocke' });
  await chapitre.selectOption((await option.getAttribute('value')) as string);

  const reponses = [...Object.keys(SIGNAUX), 'ein kurzer, festlicher Akkord der ganzen Küche'];
  let avecPortee = 0;
  for (let rang = 0; rang < 5; rang++) {
    const choix = cours.locator('.options button');
    await expect(choix.first()).toBeVisible();
    for (const texte of await choix.allTextContents()) {
      expect(
        reponses.some((reponse) => texte.includes(reponse)),
        `le choix « ${texte} »`,
      ).toBe(true);
    }
    if ((await cours.locator('.card .portee').count()) > 0) {
      avecPortee++;
      await expect(cours.locator('.card .portee')).toHaveAttribute('data-etat', 'dessinee');
    }
    await sansDefilementHorizontal(page);
    if (rang === 0) await page.screenshot({ path: test.info().outputPath('quiz.png') });
    await choix.first().click();
    await page.getByRole('button', { name: t.quiz_suivante }).click();
  }
  expect(avecPortee, 'des questions avec une portée').toBeGreaterThan(0);
});
