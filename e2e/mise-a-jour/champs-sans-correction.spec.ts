/*
 * Les champs d'un cours (lot U2, U2-D20 et U2-D21), de bout en bout, à 360 × 640, sur le cours
 * d'exemple. Là où l'on tape une réponse, et dans la recherche, le clavier ne corrige rien : c'est
 * l'état lu dans le navigateur qui fait foi, la propriété `autocorrect` du champ, et non l'attribut
 * écrit. Le texte de chaque champ et de chaque liste déroulante fait 16 px au moins : en dessous,
 * un iPhone zoome à la prise du focus.
 *
 * Quatre champs se lisent ici : la saisie d'une carte, celle d'un exercice, une réponse courte puis
 * longue d'une fiche à remplir, la recherche. Le trou d'une fiche corrigée ne paraît qu'après toute
 * une fiche rendue, et la saisie de l'examen dépend d'un tirage : leurs tests unitaires les gardent.
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`), sur son compte et sa base :
 * le lien du propriétaire ne sert qu'une fois.
 */
import { expect, type Page } from '@playwright/test';
import { TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { ouvrirOnglet } from '../aide-cours.js';
import { test } from '../aide-csp.js';
import type { VersionServie } from './aide-versions.js';
import { compteNeufSurHeute } from './compte-neuf.js';

/** Sous cette taille, Safari zoome sur un champ qui prend le focus. */
const TEXTE_D_UN_CHAMP = 16;
/** Une fiche de l'exemple a huit étapes au plus. */
const ETAPES_AU_PLUS = 10;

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

/**
 * Les champs de l'écran : leur texte fait 16 px au moins, et le clavier ne corrige rien là où l'on
 * tape. Rend ceux où l'on tape.
 */
async function champsDeLEcran(page: Page, ecran: string): Promise<Champ[]> {
  const champs = await champsVisibles(page);
  test.info().annotations.push({ type: ecran, description: JSON.stringify(champs) });
  for (const { balise, nom, police } of champs) {
    expect(police, `${ecran}, ${balise} « ${nom} » : texte`).toBeGreaterThanOrEqual(
      TEXTE_D_UN_CHAMP,
    );
  }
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
    await expect(page.getByLabel(t.exercices_antwort)).toBeVisible();
    const saisies = await champsDeLEcran(page, 'exercices');
    expect(saisies.map(({ majuscules }) => majuscules)).toStrictEqual(['off']);
  });

  await test.step('une fiche à remplir : une réponse courte, puis une longue', async () => {
    await ouvrirOnglet(page, 'feuilles');
    await cours.getByRole('button', { name: t.feuilles_ausfuellen }).first().click();
    const vues = new Set<string>();
    for (let etape = 1; etape <= ETAPES_AU_PLUS && vues.size < 2; etape += 1) {
      await expect(
        cours.getByRole('button', { name: new RegExp(`^Schritt ${etape} von`) }),
      ).toBeVisible();
      for (const { balise, majuscules } of await champsDeLEcran(page, `fiche, étape ${etape}`)) {
        vues.add(balise);
        // Une réponse de fiche peut être une phrase : ses majuscules ne sont pas coupées.
        expect(majuscules, `fiche, étape ${etape} : majuscules`).toBeNull();
      }
      if (vues.size < 2) await cours.getByRole('button', { name: t.suivante, exact: true }).click();
    }
    expect([...vues].sort()).toStrictEqual(['input', 'textarea']);
  });

  await test.step('les listes des autres onglets', async () => {
    for (const onglet of ['mots', 'schemas', 'textes', 'examen']) {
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
});
