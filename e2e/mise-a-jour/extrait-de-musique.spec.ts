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
 *  - au quiz, la portée est avec la question, les réponses sont des textes ;
 *  - les extraits les plus chargés que le format permet (sept altérations à l'armure, seize notes dans
 *    une voix, deux voix, deux portées, deux mesures) tiennent à 320 px, en sombre, dans la couleur du
 *    texte. L'exemple est retouché pour eux dans une copie.
 *
 * Il tourne sous la politique de sécurité du contenu (`aide-csp.ts`) : le morceau de gravure vient de
 * l'application même, et le son passe par une adresse `blob:`.
 */
import { expect, type Page } from '@playwright/test';
import { TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { jugerLaCarteRetournee, ouvrirOnglet } from '../aide-cours.js';
import { test } from '../aide-csp.js';
import { couperLeReseauSurLeCours, pageControlee } from '../aide-hors-ligne.js';
import { sansDefilementHorizontal } from '../aide-mise-en-page.js';
import type { VersionServie } from './aide-versions.js';
import { compteNeufSurHeute, exempleRetouche } from './compte-neuf.js';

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

/** Ouvre Karteikarten sur le chapitre des signaux de cloche, à 320 px, la saisie décochée. */
async function ouvrirLesSignaux(page: Page): Promise<void> {
  await page.setViewportSize({ width: 320, height: 640 });
  await ouvrirOnglet(page, 'cartes');
  const chapitre = page.getByLabel(t.choix_chapitre, { exact: true });
  const option = chapitre.getByRole('option').filter({ hasText: 'Küchenglocke' });
  await chapitre.selectOption((await option.getAttribute('value')) as string);
  await page.getByRole('checkbox', { name: t.cartes_saisie }).uncheck();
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
  await ouvrirLesSignaux(page);
  const cours = page.locator('.cours');

  const ecouter = cours.getByRole('button', { name: t.musique_ecouter, exact: true });
  const retourner = page.getByRole('button', { name: t.cartes_retourner });
  const vues = new Set<string>();
  let dejaJouees = 0;
  for (let rang = 0; rang < 5; rang++) {
    await expect(retourner).toBeVisible();
    const recto = (await cours.locator('.card .front').textContent()) ?? '';
    // Ce que la carte a joué d'elle-même à son arrivée.
    await page.waitForTimeout(150);
    const seule = (await lectures(page)) - dejaJouees;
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
      // À l'oreille, le signal s'est joué seul à son arrivée ; les autres attendent le bouton. En tête de
      // série, il s'est joué aussi avant que la saisie soit décochée : la carte a changé de forme.
      if (attendu?.portee === false) {
        expect(seule, `« ${verso} » joué à son arrivée`).toBeGreaterThanOrEqual(1);
        expect(seule).toBeLessThanOrEqual(rang === 0 ? 2 : 1);
      } else expect(seule, `« ${verso} » muet à son arrivée`).toBe(0);
      await porteeLisible(page, 0, await notesDe(page));
    }
    // La réponse montrée, tout extrait s'entend.
    const jouees = await lectures(page);
    await ecouter.click();
    await expect.poll(() => lectures(page)).toBe(jouees + 1);
    vues.add(verso);
    dejaJouees = jouees + 1;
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
  await page.getByLabel(t.choix_sens, { exact: true }).selectOption('direct');

  const reponses = [...Object.keys(SIGNAUX), 'ein kurzer, festlicher Akkord der ganzen Küche'];
  let avecPortee = 0;
  // Le quiz tire au hasard, avec remise : trois cartes sur cinq montrent leur portée. Cinq questions
  // n'en montraient aucune une fois sur cent ; on en pose jusqu'à quinze, le temps d'en voir une.
  for (let rang = 0; rang < 15 && (rang < 5 || avecPortee === 0); rang++) {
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

test('du_texte_vers_les_portees_on_choisit_parmi_quatre_portees', async ({ page }) => {
  test.setTimeout(60_000);
  serveur = await compteNeufSurHeute(page, test.info().outputPath('ancrage.sqlite'));
  await page.setViewportSize({ width: 320, height: 640 });
  await ouvrirOnglet(page, 'quiz');
  const cours = page.locator('.cours');
  const chapitre = page.getByLabel(t.choix_chapitre, { exact: true });
  const option = chapitre.getByRole('option').filter({ hasText: 'Küchenglocke' });
  await chapitre.selectOption((await option.getAttribute('value')) as string);
  // Dans ce sens, le chapitre n'a qu'une unité : l'accord du dessert, du texte vers ses portées.
  await page.getByLabel(t.choix_sens, { exact: true }).selectOption('inverse');

  await expect(cours.locator('.card .front')).toHaveText(
    'ein kurzer, festlicher Akkord der ganzen Küche',
  );
  await expect(cours.locator('.card .portee')).toHaveCount(0);
  const choix = cours.locator('.options button');
  await expect(choix).toHaveCount(4);
  for (let rang = 0; rang < 4; rang++) {
    // Chaque option est une portée double, nommée par son rang : aucune note n'est écrite ni dite.
    await expect(choix.nth(rang)).toHaveAccessibleName(`Notenbeispiel ${rang + 1}`);
    await expect(choix.nth(rang).locator('.portee')).toHaveAttribute('data-etat', 'dessinee');
    await expect(choix.nth(rang).locator('svg .vf-stave')).toHaveCount(2);
    await expect(choix.nth(rang)).not.toContainText('piano');
    const boite = await choix.nth(rang).locator('svg').boundingBox();
    expect(boite?.width, `la largeur de la portée ${rang + 1}`).toBeGreaterThan(90);
  }
  await sansDefilementHorizontal(page);
  await page.screenshot({ path: test.info().outputPath('portees-320.png'), fullPage: true });

  // La bonne est l'accord d'une ronde : trois notes en haut, deux en bas, sans autre note.
  const notes = await choix.evaluateAll((boutons) =>
    boutons.map((bouton) => bouton.querySelectorAll('.vf-stavenote').length),
  );
  expect(notes.toSorted()).toEqual([2, 2, 4, 4]);
  await choix.first().click();
  await expect(cours.locator('.options button.right')).toHaveCount(1);
  await expect(cours.locator('.options button.right svg .vf-notehead')).toHaveCount(5);
  await page.screenshot({ path: test.info().outputPath('portees-repondu.png'), fullPage: true });
});

test.describe('en sombre', () => {
  test.use({ colorScheme: 'dark' });

  test('les_extraits_les_plus_charges_tiennent_a_320_px', async ({ page }) => {
    test.setTimeout(60_000);
    const exemple = exempleRetouche(test.info().outputPath('exemple'), [
      [
        'cartes/04-glocke.yaml',
        'portee: "sol"\n        notes: "c2 c2"',
        'portee: "sol-8"\n        armure: "7b"\n        mesure: "6/8"\n        notes: "E3/4F/4G/ A3/2 | B/c/d/ e3/2"',
      ],
      [
        'cartes/04-glocke.yaml',
        'portee: "piano"\n        haut: "[egc\']4"\n        bas: "[C,G,]4"',
        'portee: "piano"\n        armure: "7#"\n        mesure: "4/4"\n' +
          '        haut: "c/4d/4e/4f/4 g/4a/4b/4c\'/4 ^c/d/ _e/=f/ | [ceg]4"\n' +
          '        bas: "E,2 z G, | [E,G,]4 & C,4 | C,4"',
      ],
    ]);
    serveur = await compteNeufSurHeute(page, test.info().outputPath('ancrage.sqlite'), { exemple });
    await ouvrirLesSignaux(page);
    const cours = page.locator('.cours');

    const vus = new Set<string>();
    for (let rang = 0; rang < 5; rang++) {
      const retourner = page.getByRole('button', { name: t.cartes_retourner });
      await expect(retourner).toBeVisible();
      const recto = (await cours.locator('.card .front').textContent()) ?? '';
      await retourner.click();
      const verso = (await cours.locator('.card .back').textContent()) ?? '';
      const charge = verso === 'Das Essen ist fertig' ? 'sol-8' : recto === TUSCH ? 'piano' : null;
      if (charge !== null) {
        const portee = cours.locator('.portee').first();
        // Sept altérations à l'armure, des barres de ligature, et toutes les notes.
        await porteeLisible(page, 0, charge === 'piano' ? 22 : 8);
        await expect(portee.locator('svg .vf-keysignature')).toHaveCount(
          charge === 'piano' ? 2 : 1,
        );
        expect(await portee.locator('svg .vf-beam').count()).toBeGreaterThan(1);
        await sansDefilementHorizontal(page);
        // Le trait prend la couleur du texte de la carte, claire sur fond sombre.
        const couleurs = await portee.evaluate((element) => [
          getComputedStyle(element.querySelector('svg') as SVGElement).color,
          getComputedStyle(element.closest('.card') as HTMLElement).color,
        ]);
        expect(couleurs[0]).toBe(couleurs[1]);
        await portee.screenshot({ path: test.info().outputPath(`charge-${charge}.png`) });
        vus.add(charge);
      }
      await jugerLaCarteRetournee(page, true);
    }
    expect([...vus].sort()).toEqual(['piano', 'sol-8']);
  });
});
