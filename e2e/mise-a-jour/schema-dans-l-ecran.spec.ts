/*
 * Une question de schéma tient dans l'écran (lot U2, U2-D18), de bout en bout, sous un doigt, à
 * 360 × 640 en allemand, puis à 320 × 568 en allemand et en français : en « Benennen », les noms
 * sont sur deux colonnes et le dessin rétrécit, jamais sous les trois quarts de sa taille ; la question et ses noms se lisent avant
 * tout toucher, à l'arrivée dans l'onglet, à la question suivante et dans la séance ; le verdict se
 * lit au-dessus de la barre. En « Zeigen », le dessin de la variante tient à l'arrivée et garde sa
 * taille ; celui de la vue d'étude aussi. Après un verdict que la page a suivi, la question
 * suivante arrive à son haut, dans l'onglet comme dans la séance.
 *
 * L'exemple est une variante écrite par le test : le premier schéma y est haut, et ses noms sont
 * longs, inventés. Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`).
 */
import { cpSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, type Page } from '@playwright/test';
import { RAYON_D_UN_REPERE } from '../../src/client/cours/DessinSchema.js';
import { TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { ouvrirOnglet } from '../aide-cours.js';
import { test } from '../aide-csp.js';
import { DOSSIER_DU_DEPOT } from './aide-versions.js';
import { ECRANS_DE_MESURE, pourChaqueEcran } from './compte-neuf.js';

/** Les écrans de mesure : en allemand à 360 × 640, puis en français à 320 × 568. */
const ECRANS = ECRANS_DE_MESURE;

/** La hauteur du dessin de la variante, dans ses unités : sa largeur reste de 320. */
const HAUTEUR_DU_DESSIN = 560;
/** Le diamètre d'un repère, dans les unités du dessin. */
const DIAMETRE_D_UN_REPERE = 2 * RAYON_D_UN_REPERE;
/** Le temps pendant lequel la page suit encore une question qu'elle vient de placer (U2-D17). */
const SUIVI_MS = 400;
/** Ce qui s'ajoute à chaque nom du schéma, pour qu'il ne tienne pas sur une ligne d'une colonne. */
const SUFFIXE = ' mit ausgedachtem Zusatznamen';

/**
 * Copie le cours d'exemple dans `dossier`, son premier schéma rendu haut, et chacun de ses noms
 * allongé d'un suffixe inventé. Sans date d'examen : « Heute » y pose ce qui est dû avant les cartes
 * neuves, qui sinon s'y mêlent (M25-D7), et le repère manqué y vient en premier. Les remplacements
 * doivent avoir lieu.
 */
function exempleAuSchemaHaut(dossier: string): string {
  cpSync(path.join(DOSSIER_DU_DEPOT, 'exemple-contenu'), dossier, { recursive: true });
  const dessin = path.join(dossier, 'kueche', 'schemas', 'herd.svg');
  const svg = readFileSync(dessin, 'utf8');
  if (!svg.includes('viewBox="0 0 320 340"')) throw new Error('le dessin de l’exemple a changé');
  writeFileSync(
    dessin,
    svg.replace('viewBox="0 0 320 340"', `viewBox="0 0 320 ${HAUTEUR_DU_DESSIN}"`),
  );
  const schema = path.join(dossier, 'kueche', 'schemas', 'herd.yaml');
  const yaml = readFileSync(schema, 'utf8');
  const allonge = yaml.replace(/^( {4}terme: "[^"\n]*)"$/gm, `$1${SUFFIXE}"`);
  if (allonge === yaml) throw new Error('les noms du schéma de l’exemple ont changé');
  writeFileSync(schema, allonge);
  const manifeste = path.join(dossier, 'kueche', 'cours.yaml');
  const cours = readFileSync(manifeste, 'utf8');
  const sansExamen = cours.replace(/^ {2}examen: "[^"\n]*"\n/m, '');
  if (sansExamen === cours) throw new Error('la date d’examen de l’exemple n’a pas été trouvée');
  writeFileSync(manifeste, sansExamen);
  return dossier;
}

/** Les noms du premier schéma de la variante servie dans `dossier`, dans l'ordre de ses repères. */
function nomsDuSchema(dossier: string): string[] {
  const yaml = readFileSync(path.join(dossier, 'kueche', 'schemas', 'herd.yaml'), 'utf8');
  return [...yaml.matchAll(/^ {4}terme: "([^"\n]*)"$/gm)].map(([, nom]) => nom);
}

/** Ce que le parcours lit d'une question de schéma, en pixels de l'écran. */
interface Mesure {
  defilement: number;
  /** Le haut et le bas du bloc : de son premier élément à son dernier. */
  bloc: [number, number];
  dessin: { largeur: number; hauteur: number };
  repere: number;
  /** Le haut, le bas et la gauche de chaque nom. */
  noms: Array<[number, number, number]>;
  /** Le bas du verdict, s'il est là. */
  verdict: number | null;
  /** La place gardée à la barre de réponse. */
  place: number;
}

function mesurer(page: Page): Promise<Mesure> {
  return page.evaluate(() => {
    const bloc = document.querySelector('.bloc-question');
    if (bloc === null) throw new Error('aucun bloc de question');
    const boites = [...bloc.children]
      .filter((element) => !element.matches('.barre-reponse, .hors-ecran'))
      .map((element) => element.getBoundingClientRect())
      .filter((boite) => boite.height > 0);
    const dessin = bloc.querySelector('.sv')?.getBoundingClientRect();
    const repere = bloc.querySelector('.sv .mk circle')?.getBoundingClientRect();
    const verdict = bloc.querySelector('.verdict')?.getBoundingClientRect();
    const racine = document.documentElement;
    return {
      defilement: window.scrollY,
      bloc: [
        Math.min(...boites.map((boite) => boite.top)),
        Math.max(...boites.map((boite) => boite.bottom)),
      ],
      dessin: { largeur: dessin?.width ?? 0, hauteur: dessin?.height ?? 0 },
      repere: repere?.width ?? 0,
      noms: [...bloc.querySelectorAll('.options button')].map((nom) => {
        const boite = nom.getBoundingClientRect();
        return [boite.top, boite.bottom, boite.left];
      }),
      verdict: verdict?.bottom ?? null,
      place: Number.parseFloat(racine.style.getPropertyValue('--place-barre')) || 0,
    };
  });
}

/** Les noms sont sur deux colonnes : deux par ligne, le deuxième à droite du premier. */
function surDeuxColonnes(noms: Mesure['noms']): void {
  expect(noms).toHaveLength(4);
  const [premier, deuxieme, troisieme, quatrieme] = noms;
  expect(deuxieme[0], 'haut du deuxième nom').toBe(premier[0]);
  expect(deuxieme[2], 'gauche du deuxième nom').toBeGreaterThan(premier[2]);
  expect(troisieme[0], 'haut du troisième nom').toBeGreaterThanOrEqual(premier[1]);
  expect(quatrieme[0], 'haut du quatrième nom').toBe(troisieme[0]);
  expect(troisieme[2], 'gauche du troisième nom').toBe(premier[2]);
}

pourChaqueEcran((compteNeuf, ecran) => {
  const t = TEXTES_COURS[ecran.langue];
  /** À 360 × 640, le schéma haut tient en rétrécissant ; à 320 × 568, il dépasse encore. */
  const tient = ecran.hauteur === ECRANS[0].hauteur;

  test('une_question_de_schema_tient_dans_l_ecran', async ({ page }) => {
    const exemple = exempleAuSchemaHaut(test.info().outputPath('exemple'));
    await compteNeuf(page, { exemple });
    const cours = page.locator('.cours');
    const exercice = page.getByLabel(t.choix_exercice);
    const noms = cours.locator('.bloc-question .options button');
    /** La question est posée et l'écran s'est posé : la page ne suit plus le bloc. */
    const question = async (): Promise<Mesure> => {
      await expect(cours.locator('.bloc-question .sv')).toBeVisible();
      await page.waitForTimeout(SUIVI_MS + 100);
      return mesurer(page);
    };

    // Le dessin à sa taille, lu en « Zeigen », où celui de la variante tient sans rétrécir.
    await ouvrirOnglet(page, 'schemas');
    await exercice.selectOption('zeigen');
    const entier = await question();

    await test.step('en « Zeigen », le dessin garde sa taille et tient avec sa question', async () => {
      expect(entier.repere, 'repère').toBeCloseTo(
        (DIAMETRE_D_UN_REPERE * entier.dessin.largeur) / 320,
        1,
      );
      expect(entier.dessin.hauteur / entier.dessin.largeur).toBeCloseTo(HAUTEUR_DU_DESSIN / 320, 2);
      const largeurPosee = await cours
        .locator('.bloc-question .sv')
        .evaluate((dessin: SVGElement) => dessin.style.maxWidth);
      expect(largeurPosee, 'largeur posée sur le dessin').toBe('');
      expect(entier.bloc[0], 'haut du bloc').toBeGreaterThanOrEqual(-1);
      expect(entier.bloc[1], 'bas du bloc').toBeLessThanOrEqual(ecran.hauteur);
      // La carte d'un schéma a perdu sa hauteur minimale et ses marges hautes.
      const carte = await cours.locator('.bloc-question .card').evaluate((element) => {
        const style = getComputedStyle(element);
        return [style.minHeight, style.paddingTop, style.paddingBottom];
      });
      expect(carte).toEqual(['0px', '12px', '12px']);
    });

    await test.step('en « Zeigen », la page suit le verdict, puis revient au haut de la question suivante', async () => {
      // Le bon repère : la carte nomme le terme à montrer, et les repères suivent l'ordre des noms.
      const consigne = (await cours.locator('.bloc-question .card p').textContent()) ?? '';
      const rang = nomsDuSchema(exemple).findIndex((nom) => consigne.includes(nom));
      expect(rang, 'rang du terme demandé').toBeGreaterThanOrEqual(0);
      await cours.locator('.bloc-question .sv .mk').nth(rang).tap();
      await expect(cours.locator('.verdict.ok')).toBeVisible();
      const verdict = await question();
      // Le verdict s'ajoute sous la carte, et la barre paraît : la page est allée jusqu'à lui.
      expect(verdict.bloc[0], 'haut du bloc au verdict').toBeLessThan(-1);
      expect(verdict.verdict ?? 0, 'bas du verdict').toBeLessThanOrEqual(
        ecran.hauteur - verdict.place + 0.5,
      );

      await cours.getByRole('button', { name: t.suivante, exact: true }).tap();
      await expect(cours.locator('.verdict')).toHaveCount(0);
      const suivante = await question();
      // Rétréci d'un dixième au plus pour la barre gardée, le bloc tient : son haut est revenu.
      expect(suivante.bloc[0], 'haut du bloc').toBeGreaterThanOrEqual(-1);
      expect(suivante.bloc[0], 'haut du bloc').toBeLessThanOrEqual(2);
      expect(suivante.dessin.largeur, 'largeur du dessin').toBeGreaterThanOrEqual(
        Math.floor(entier.dessin.largeur * 0.9),
      );
    });

    await test.step('la vue d’étude garde son dessin', async () => {
      await exercice.selectOption('lernen');
      const dessin = cours.locator('.sv');
      await expect(dessin).toBeVisible();
      // Hors d'une carte, il prend la largeur de la page : au moins celle du dessin d'une question.
      expect((await dessin.boundingBox())?.width ?? 0).toBeGreaterThanOrEqual(
        entier.dessin.largeur,
      );
      expect(await dessin.evaluate((vue: SVGElement) => vue.style.maxWidth)).toBe('');
    });

    /** Le dessin rétréci garde ses proportions, et ses repères les trois quarts de leur taille. */
    const retreci = (mesure: Mesure) => {
      expect(mesure.dessin.largeur, 'largeur du dessin').toBeLessThan(entier.dessin.largeur);
      expect(mesure.dessin.hauteur / mesure.dessin.largeur).toBeCloseTo(HAUTEUR_DU_DESSIN / 320, 2);
      // La largeur du dessin est arrondie au pixel du dessous : un repère y perd un dixième de pixel.
      expect(mesure.repere, 'repère').toBeGreaterThanOrEqual(entier.repere * 0.75 - 0.1);
    };
    /** Le bloc se lit en entier avant tout toucher, ou, trop haut, montre son haut et son dessin au plus petit. */
    const lisible = (mesure: Mesure) => {
      expect(mesure.bloc[0], 'haut du bloc').toBeGreaterThanOrEqual(-1);
      // Un défilement tombe sur un pixel entier : le haut peut finir un peu sous celui de l'écran.
      expect(mesure.bloc[0], 'haut du bloc').toBeLessThanOrEqual(2);
      if (tient) {
        expect(mesure.bloc[1], 'bas du bloc').toBeLessThanOrEqual(ecran.hauteur + 0.5);
      } else {
        expect(mesure.dessin.largeur).toBe(Math.floor(entier.dessin.largeur * 0.75));
      }
    };

    let arrivee: Mesure | undefined;
    await test.step('en « Benennen », à l’arrivée, les noms sont sur deux colonnes sous un dessin rétréci', async () => {
      await exercice.selectOption('benennen');
      await expect(noms).toHaveCount(4);
      arrivee = await question();
      surDeuxColonnes(arrivee.noms);
      retreci(arrivee);
      lisible(arrivee);
    });

    await test.step('après la réponse, le verdict se lit au-dessus de la barre et le dessin n’a pas bougé', async () => {
      // Une réponse fausse : le repère revient aujourd'hui, dans la séance.
      const numero = Number(
        /\d+/.exec((await cours.locator('.bloc-question .card p').textContent()) ?? '')?.[0],
      );
      const juste = nomsDuSchema(exemple)[numero - 1];
      await noms.filter({ hasNotText: juste }).first().tap();
      await expect(cours.locator('.verdict.ko')).toBeVisible();
      const verdict = await question();
      expect(verdict.place, 'place de la barre').toBeGreaterThan(0);
      expect(verdict.verdict ?? 0, 'bas du verdict').toBeLessThanOrEqual(
        ecran.hauteur - verdict.place + 0.5,
      );
      expect(verdict.dessin).toEqual(arrivee?.dessin);
      expect(verdict.repere).toBe(arrivee?.repere);
    });

    await test.step('à la question suivante, la question et ses noms se lisent encore', async () => {
      await cours.getByRole('button', { name: t.suivante, exact: true }).tap();
      await expect(noms).toHaveCount(4);
      const suivante = await question();
      surDeuxColonnes(suivante.noms);
      retreci(suivante);
      lisible(suivante);
    });

    await test.step('dans la séance, le repère manqué revient de la même façon', async () => {
      await ouvrirOnglet(page, 'heute');
      await expect(cours.locator('.bloc-question.schema.a-nommer')).toBeVisible();
      await expect(noms).toHaveCount(4);
      const seance = await question();
      surDeuxColonnes(seance.noms);
      retreci(seance);
      lisible(seance);
    });

    await test.step('dans la séance, la question qui suit un schéma arrive à son haut', async () => {
      await noms.first().tap();
      await expect(cours.locator('.verdict')).toBeVisible();
      await page.waitForTimeout(SUIVI_MS + 100);
      await cours.getByRole('button', { name: t.suivante, exact: true }).tap();
      await expect(cours.locator('.verdict')).toHaveCount(0);
      await expect(cours.locator('.bloc-question')).toBeVisible();
      await page.waitForTimeout(SUIVI_MS + 100);
      // Quelle que soit la question : le haut de son bloc n'est pas resté au-dessus de l'écran.
      const haut = await cours.locator('.bloc-question').evaluate((bloc) =>
        Math.min(
          ...[...bloc.children]
            .filter((element) => !element.matches('.barre-reponse, .hors-ecran'))
            .map((element) => element.getBoundingClientRect())
            .filter((boite) => boite.height > 0)
            .map((boite) => boite.top),
        ),
      );
      expect(haut, 'haut du bloc').toBeGreaterThanOrEqual(-1);
    });

    await test.step('les propositions d’un quiz gardent leur colonne', async () => {
      await ouvrirOnglet(page, 'quiz');
      const propositions = cours.locator('.bloc-question .options button');
      await expect(propositions.first()).toBeVisible();
      const [premiere, deuxieme] = [
        await propositions.nth(0).boundingBox(),
        await propositions.nth(1).boundingBox(),
      ];
      expect(deuxieme?.x).toBe(premiere?.x);
      expect(deuxieme?.y ?? 0).toBeGreaterThan(premiere?.y ?? 0);
    });
  });
});
