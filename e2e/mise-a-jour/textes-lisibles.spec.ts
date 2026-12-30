/*
 * La taille des textes d'un cours (lot U2, U2-D22), de bout en bout, sur le cours d'exemple, à
 * 360 × 640 en allemand, puis à 320 × 568 en allemand et en français. Un compteur fait 14 px au
 * moins : celui d'une séance, d'une série, la ligne de l'examen à venir, et dans l'aperçu les nombres d'un chapitre, d'une ligne d'exercice et de l'en-tête d'un
 * groupe. Aucun texte visible ne fait moins de 12 px. C'est la taille que le navigateur a calculée
 * qui se lit.
 *
 * Un compteur plus grand passe plus tôt sur deux lignes : il ne se coupe alors qu'à un « · », entre
 * deux morceaux, sans laisser un mot seul (U2-D12).
 *
 * Le numéro d'un repère de schéma se compte en unités de son dessin (U2-D23) : il n'est pas lu ici.
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`), sur son compte et sa base :
 * le lien du propriétaire ne sert qu'une fois.
 */
import { expect, type Page } from '@playwright/test';
import { TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { ouvrirOnglet, repondreGewusst } from '../aide-cours.js';
import { test } from '../aide-csp.js';
import { pourChaqueEcran } from './compte-neuf.js';

const COMPTEUR = 14;
const TEXTE = 12;
/** Les dates du plan, 0,78 rem : le plan est serré sur un téléphone, et elles ne changent pas. */
const DATE_DU_PLAN = 12.48;

interface Texte {
  texte: string;
  police: number;
}

/** La taille du texte de chaque élément visible que désigne `selecteur`. */
function taillesDe(page: Page, selecteur: string): Promise<Texte[]> {
  return page.evaluate(
    (choix) =>
      [...document.querySelectorAll<HTMLElement>(choix)]
        .filter((element) => element.getClientRects().length > 0)
        .map((element) => ({
          texte: (element.textContent ?? '').trim().slice(0, 40),
          police: Number.parseFloat(getComputedStyle(element).fontSize),
        })),
    selecteur,
  );
}

/** Les compteurs de l'écran que désigne `selecteur` : il y en a, et chacun fait 14 px au moins. */
async function compteurs(page: Page, selecteur: string, nom: string): Promise<Texte[]> {
  await expect(page.locator(selecteur).first(), nom).toBeVisible();
  const lus = await taillesDe(page, selecteur);
  for (const { texte, police } of lus) {
    expect(police, `${nom} « ${texte} »`).toBeGreaterThanOrEqual(COMPTEUR);
  }
  return lus;
}

/**
 * Les textes visibles du cours sous 12 px : chaque morceau de texte, à la taille de l'élément qui
 * le porte. Hors des dessins, dont le texte se compte en unités du dessin.
 */
function textesTropPetits(page: Page): Promise<Texte[]> {
  return page.evaluate((seuil) => {
    const petits: { texte: string; police: number }[] = [];
    const cours = document.querySelector('.cours');
    if (!cours) throw new Error('le cours manque');
    const marche = document.createTreeWalker(cours, NodeFilter.SHOW_TEXT);
    for (let noeud = marche.nextNode(); noeud; noeud = marche.nextNode()) {
      const porteur = noeud.parentElement;
      const texte = (noeud.textContent ?? '').trim();
      if (!porteur || texte === '' || porteur.closest('svg')) continue;
      const style = getComputedStyle(porteur);
      if (porteur.getClientRects().length === 0 || style.visibility === 'hidden') continue;
      const police = Number.parseFloat(style.fontSize);
      if (police < seuil) petits.push({ texte: texte.slice(0, 40), police });
    }
    return petits;
  }, TEXTE);
}

/**
 * Les morceaux des lignes que désigne `selecteur` : il y en a `auMoins`, et aucun n'est coupé. Un
 * morceau coupé par un retour à la ligne a deux boîtes.
 */
async function morceauxEntiers(page: Page, selecteur: string, auMoins: number, nom: string) {
  await expect(page.locator(`${selecteur} .morceau`).first(), nom).toBeVisible();
  const lus = await page.evaluate(
    (choix) =>
      [...document.querySelectorAll<HTMLElement>(`${choix} .morceau`)]
        .filter((morceau) => morceau.getClientRects().length > 0)
        .map((morceau) => ({
          texte: (morceau.textContent ?? '').trim(),
          boites: morceau.getClientRects().length,
          droite: Math.ceil(morceau.getBoundingClientRect().right),
        })),
    selecteur,
  );
  expect(lus.length, nom).toBeGreaterThanOrEqual(auMoins);
  const largeur = page.viewportSize()?.width ?? 0;
  for (const { texte, boites, droite } of lus) {
    expect(boites, `${nom} : « ${texte} » est coupé`).toBe(1);
    expect(droite, `${nom} : « ${texte} » sort de l’écran`).toBeLessThanOrEqual(largeur);
  }
}

pourChaqueEcran((compteNeuf, { langue }) => {
  test('un_compteur_fait_14_px_et_aucun_texte_ne_descend_sous_12_px', async ({ page }) => {
    test.setTimeout(120_000);
    await compteNeuf(page);

    await test.step('la séance du jour : son compteur et la ligne de l’examen', async () => {
      await compteurs(page, '.cours .progressline', 'le compteur de la séance');
      await compteurs(page, '.cours .examenline', 'la ligne de l’examen');
      // La carte posée porte son genre, le plus petit texte d'une question.
      await expect(page.locator('.cours .kind').first()).toBeVisible();
      expect(await textesTropPetits(page)).toStrictEqual([]);
    });

    await test.step('une série de cartes : son compteur', async () => {
      await ouvrirOnglet(page, 'cartes');
      await compteurs(page, '.cours .progressline', 'le compteur de la série');
      await expect(page.locator('.cours .kind').first()).toBeVisible();
      expect(await textesTropPetits(page)).toStrictEqual([]);
    });

    await test.step('l’aperçu : les nombres d’un chapitre, d’un exercice et d’un groupe', async () => {
      await ouvrirOnglet(page, 'apercu');
      await compteurs(page, '.cours button[aria-expanded] .meta', 'les nombres d’un groupe');
      await compteurs(page, '.cours .title .meta', 'les nombres d’une ligne');
      // Chaque ligne de nombres de l'aperçu, quelle qu'elle soit.
      const nombres = await compteurs(page, '.cours .meta', 'les nombres de l’aperçu');
      expect(nombres.length).toBeGreaterThan(3);
      // Les trois nombres d'un chapitre : la ligne ne se coupe qu'entre deux.
      await morceauxEntiers(page, '.cours li.chap .meta', 3, 'les nombres d’un chapitre');
      expect(await textesTropPetits(page)).toStrictEqual([]);
    });

    for (const onglet of ['mots', 'schemas', 'exercices']) {
      await test.step(`${onglet} : son compteur, en deux morceaux entiers`, async () => {
        await ouvrirOnglet(page, onglet);
        await compteurs(page, '.cours .progressline', `le compteur de ${onglet}`);
        await morceauxEntiers(page, '.cours .progressline', 2, `le compteur de ${onglet}`);
        expect(await textesTropPetits(page)).toStrictEqual([]);
      });
    }

    await test.step('le plan : ses dates gardent leur taille', async () => {
      await ouvrirOnglet(page, 'planning');
      await expect(page.locator('.cours .meta').first()).toBeVisible();
      const dates = await taillesDe(page, '.cours .meta');
      expect(dates.length).toBeGreaterThan(0);
      for (const { texte, police } of dates) {
        expect(police, `la date « ${texte} »`).toBeCloseTo(DATE_DU_PLAN, 2);
      }
      expect(await textesTropPetits(page)).toStrictEqual([]);
    });

    await test.step('la progression : les jours de son calendrier', async () => {
      // Avant la première réponse, une phrase tient lieu du calendrier : l'une, puis l'autre.
      await ouvrirOnglet(page, 'progression');
      await expect(page.locator('.cours .dayl')).toHaveCount(0);
      expect(await textesTropPetits(page)).toStrictEqual([]);
      await repondreGewusst(page, 1, TEXTES_COURS[langue]);
      await ouvrirOnglet(page, 'progression');
      await expect(page.locator('.cours .dayl')).toBeVisible();
      expect(await textesTropPetits(page)).toStrictEqual([]);
    });
  });
});
