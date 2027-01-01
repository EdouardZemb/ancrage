/*
 * Les champs d'un cours (lot U2, U2-D20 et U2-D21), de bout en bout, à 360 × 640, sur le cours
 * d'exemple. Là où l'on tape une réponse, et dans la recherche, le clavier ne corrige rien : c'est
 * l'état lu dans le navigateur qui fait foi, la propriété `autocorrect` du champ, et non l'attribut
 * écrit. Le texte de chaque champ et de chaque liste déroulante fait 16 px au moins : en dessous,
 * un iPhone zoome à la prise du focus.
 *
 * Hors d'un cours, la page du compte et l'administration se lisent pour la taille seule. Les six
 * champs de réponse se lisent ici : la saisie d'une carte, celle d'un exercice, une réponse courte puis
 * longue d'une fiche à remplir, le trou de la même fiche une fois rendue, la recherche, et la saisie
 * de l'examen. Les questions d'un examen se tirent au hasard : il se déroule en entier, et chaque
 * question à taper qu'il pose est lue.
 *
 * Il ne se refait pas à 320 px ni en français, comme les autres mesures du lot : une propriété du
 * champ et la taille de sa police ne dépendent ni de la langue ni de la largeur. La feuille de
 * style n'a qu'un seuil de largeur, à 600 px, et ses trois tailles qui suivent la largeur ne sont
 * pas celles d'un champ : elle dit la même chose d'un champ à 320 et à 360 px.
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`), sur son compte et sa base :
 * le lien du propriétaire ne sert qu'une fois.
 */
import { expect, type Page } from '@playwright/test';
import { TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { ouvrirOnglet, rendreLaFicheNeuve } from '../aide-cours.js';
import { test } from '../aide-csp.js';
import type { VersionServie } from './aide-versions.js';
import { compteNeufSurHeute } from './compte-neuf.js';

/** Sous cette taille, Safari zoome sur un champ qui prend le focus. */
const TEXTE_D_UN_CHAMP = 16;
/** Une fiche de l'exemple a huit étapes au plus. */
const ETAPES_AU_PLUS = 10;
/**
 * Un examen de trente questions de l'exemple en pose presque toujours une à taper (de une à cinq sur
 * vingt, mesuré) ; un tirage qui n'en a aucune se rend, et un autre se tire.
 */
const EXAMENS_AU_PLUS = 5;

const t = TEXTES_COURS.de;

test.use({ locale: 'de-DE', viewport: { width: 360, height: 640 } });

interface Champ {
  balise: string;
  nom: string;
  police: number;
  /** La propriété du navigateur : `undefined` s'il ne la connaît pas. */
  corrige: boolean | undefined;
  ecrit: string | null;
  orthographe: boolean;
  majuscules: string | null;
}

/** Chaque champ de texte et chaque liste déroulante qui a une boîte, tels que le navigateur les lit. */
function champsVisibles(page: Page): Promise<Champ[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLInputElement>('input, textarea, select')]
      .filter((champ) => !['checkbox', 'radio'].includes(champ.type))
      .filter((champ) => champ.getClientRects().length > 0)
      .map((champ) => ({
        balise: champ.tagName.toLowerCase(),
        nom: champ.getAttribute('aria-label') ?? champ.labels?.[0]?.textContent ?? champ.name,
        police: Number.parseFloat(getComputedStyle(champ).fontSize),
        corrige: (champ as unknown as { autocorrect?: boolean }).autocorrect,
        ecrit: champ.getAttribute('autocorrect'),
        orthographe: champ.spellcheck,
        majuscules: champ.getAttribute('autocapitalize'),
      })),
  );
}

/** Les champs et les listes de l'écran : leur texte fait 16 px au moins. Les rend. */
async function champsDe16Px(page: Page, ecran: string): Promise<Champ[]> {
  const champs = await champsVisibles(page);
  test.info().annotations.push({ type: ecran, description: JSON.stringify(champs) });
  for (const { balise, nom, police } of champs) {
    expect(police, `${ecran}, ${balise} « ${nom} » : texte`).toBeGreaterThanOrEqual(
      TEXTE_D_UN_CHAMP,
    );
  }
  return champs;
}

/**
 * Les champs d'un écran de cours : leur texte fait 16 px au moins, et le clavier ne corrige rien là
 * où l'on tape. Rend ceux où l'on tape.
 */
async function champsDeLEcran(page: Page, ecran: string): Promise<Champ[]> {
  const champs = await champsDe16Px(page, ecran);
  const saisies = champs.filter(({ balise }) => balise !== 'select');
  for (const { nom, corrige, ecrit, orthographe } of saisies) {
    expect(corrige, `${ecran}, « ${nom} » : la correction lue`).toBe(false);
    expect(ecrit, `${ecran}, « ${nom} » : la correction écrite`).toBe('off');
    expect(orthographe, `${ecran}, « ${nom} » : l’orthographe`).toBe(false);
  }
  return saisies;
}

let serveur: VersionServie | undefined;

test.afterEach(async () => {
  await serveur?.arreter();
  serveur = undefined;
});

test('le_clavier_ne_corrige_pas_une_reponse_et_un_champ_fait_16_px', async ({ page }) => {
  test.setTimeout(120_000);
  serveur = await compteNeufSurHeute(page, test.info().outputPath('ancrage.sqlite'));
  const cours = page.locator('.cours');
  const fiche = cours.locator('.chap').filter({ hasText: 'Arbeitsblatt 1 – ' });
  /** Le bouton de l'étape `n` d'une fiche, qui dit laquelle est affichée. */
  const etape = (n: number) => cours.getByRole('button', { name: new RegExp(`^Schritt ${n} von`) });

  await test.step('une carte à saisir, et les listes des cartes', async () => {
    await ouvrirOnglet(page, 'cartes');
    await page.getByLabel(t.choix_sens, { exact: true }).selectOption('inverse');
    await page.getByRole('checkbox', { name: t.cartes_saisie }).check();
    await expect(page.getByLabel(t.cartes_saisie_etiquette)).toBeVisible();
    const saisies = await champsDeLEcran(page, 'cartes');
    // La saisie d'un terme garde ses majuscules coupées.
    expect(saisies.map(({ majuscules }) => majuscules)).toStrictEqual(['off']);
  });

  await test.step('un exercice à saisie', async () => {
    await ouvrirOnglet(page, 'exercices');
    await page.getByLabel(t.choix_exercice).selectOption('plural');
    await expect(
      page.getByRole('textbox', { name: t.exercices_antwort, exact: true }),
    ).toBeVisible();
    const saisies = await champsDeLEcran(page, 'exercices');
    expect(saisies.map(({ majuscules }) => majuscules)).toStrictEqual(['off']);
  });

  await test.step('une fiche à remplir : une réponse courte, puis une longue', async () => {
    await ouvrirOnglet(page, 'feuilles');
    await expect(fiche).toHaveCount(1);
    await rendreLaFicheNeuve(page, fiche, async () => {
      const vues = new Set<string>();
      for (let n = 1; n <= ETAPES_AU_PLUS && vues.size < 2; n += 1) {
        await expect(etape(n)).toHaveAttribute('aria-current', 'step');
        for (const { balise, majuscules } of await champsDeLEcran(page, `fiche, étape ${n}`)) {
          vues.add(balise);
          // Une réponse de fiche peut être une phrase : ses majuscules ne sont pas coupées.
          expect(majuscules, `fiche, étape ${n} : majuscules`).toBeNull();
        }
        if (vues.size < 2) {
          await cours.getByRole('button', { name: t.suivante, exact: true }).click();
        }
      }
      expect([...vues].sort()).toStrictEqual(['input', 'textarea']);
    });
  });

  await test.step('un trou de la fiche rendue', async () => {
    await page.getByRole('button', { name: t.feuilles_zurueck, exact: true }).first().click();
    await fiche.getByRole('button', { name: t.feuilles_neu_beginnen, exact: true }).click();
    const trou = cours.locator('input.trou');
    let n = 1;
    await expect(etape(n)).toHaveAttribute('aria-current', 'step');
    while (n < ETAPES_AU_PLUS && (await trou.count()) === 0) {
      n += 1;
      await etape(n).click();
      await expect(etape(n)).toHaveAttribute('aria-current', 'step');
    }
    await expect(trou.first()).toBeVisible();
    const saisies = await champsDeLEcran(page, `fiche rendue, étape ${n}`);
    expect(saisies.length).toBeGreaterThan(0);
    expect(new Set(saisies.map(({ majuscules }) => majuscules))).toStrictEqual(new Set(['off']));
    // Une fiche ouverte n'a pas de barre d'onglets (U3-D1) : on la quitte pour changer d'onglet.
    await page.getByRole('button', { name: t.feuilles_verlassen, exact: true }).click();
  });

  await test.step('les listes des autres onglets', async () => {
    for (const onglet of ['quiz', 'mots', 'schemas', 'textes', 'examen']) {
      await ouvrirOnglet(page, onglet);
      await expect(cours.locator('select').first()).toBeVisible();
      await champsDeLEcran(page, onglet);
    }
  });

  await test.step('la recherche', async () => {
    await page.locator('#onglet-recherche').click();
    await expect(page.getByLabel(t.recherche_champ)).toBeVisible();
    const saisies = await champsDeLEcran(page, 'recherche');
    expect(saisies.map(({ majuscules }) => majuscules)).toStrictEqual(['off']);
  });

  await test.step('la saisie de l’examen', async () => {
    await ouvrirOnglet(page, 'examen');
    const progression = cours.locator('.avancement');
    const saisie = cours.locator('form.typed input');
    let lue = false;
    for (let examen = 1; examen <= EXAMENS_AU_PLUS && !lue; examen += 1) {
      await page.getByRole('combobox', { name: t.examen_fragen }).selectOption('30');
      await page.getByRole('button', { name: t.examen_starten }).click();
      await expect(progression).toContainText('Frage 1 / ');
      const total = Number(/ \/ (\d+)/.exec((await progression.textContent()) ?? '')?.[1]);
      expect(total, 'questions de l’examen').toBeGreaterThan(1);
      for (let rang = 1; rang <= total && !lue; rang += 1) {
        await expect(progression).toContainText(`Frage ${rang} / ${total}`);
        if (await saisie.isVisible()) {
          const saisies = await champsDeLEcran(page, `examen ${examen}, question ${rang}`);
          expect(saisies.map(({ majuscules }) => majuscules)).toStrictEqual(['off']);
          lue = true;
        } else {
          const suite = rang < total ? t.examen_ueberspringen : t.examen_zur_abgabe;
          await page.getByRole('button', { name: suite }).click();
        }
      }
      if (!lue) {
        // Aucune question à taper dans ce tirage : il se rend, et un autre se tire.
        await cours.locator('.confirm').getByRole('button', { name: t.examen_abgeben }).click();
        // Rendu sans une seule réponse, il ne compte pas : les réglages reviennent aussitôt (M29-D2).
        await expect(cours.getByRole('status').filter({ hasText: t.examen_leer })).toBeVisible();
      }
    }
    expect(lue, `une question à taper, en ${EXAMENS_AU_PLUS} examens au plus`).toBe(true);
  });

  await test.step('hors d’un cours : le compte et l’administration', async () => {
    // Ces champs ne sont pas des réponses : ils gardent leur clavier, et seule leur taille se lit.
    for (const adresse of ['/compte', '/admin']) {
      await page.goto(adresse);
      await expect(page.locator('input:not([type=checkbox]), select').first()).toBeVisible();
      expect((await champsDe16Px(page, adresse)).length).toBeGreaterThan(0);
    }
  });
});
