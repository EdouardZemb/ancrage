/*
 * Ce qui se touche fait 44 px de haut (lot U2, U2-D19), de bout en bout, à 360 × 640 en allemand,
 * sous un doigt puis sans écran tactile, puis à 320 × 568 en allemand et en français, sous un
 * doigt. Le serveur sert le cours d'exemple et son voisin inventé : le retour aux cours ne paraît
 * qu'à qui en a plusieurs.
 *
 * Le parcours lit la boîte de chaque cible, pas son style : un onglet, une liste déroulante, le
 * libellé d'une case ou d'un bouton radio, un bouton plein, une brique à choisir, le lien qui
 * conteste une réponse refusée, le lien du compte hors d'un cours. Dans un cours, les liens de
 * l'en-tête gardent 32 px à l'écran : leur surface se lit là où le doigt se pose, au bord d'une
 * cible de 44 px centrée sur eux, puis par un toucher à cet endroit.
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`), sur ses comptes et ses bases :
 * le lien du propriétaire ne sert qu'une fois.
 */
import { expect, type Locator, type Page } from '@playwright/test';
import { TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { ouvrirOnglet } from '../aide-cours.js';
import { test } from '../aide-csp.js';
import { EXEMPLE, poserLeVoisin } from '../voisin/poser.js';
import type { VersionServie } from './aide-versions.js';
import {
  compteNeufDeLEcran,
  ECRANS_DE_MESURE,
  reglagesDe,
  sansDefinitionEnPoints,
} from './compte-neuf.js';

/** La hauteur d'une cible, en px, pour le pouce (Android en demande 48, iOS 44). */
const CIBLE = 44;
/** L'écart entre le lien qui conteste et le bouton de la suite, en px. */
const ECART = 8;
/** Les liens de l'en-tête d'un cours tiennent sur une ligne de 32 px. */
const EN_TETE_AU_PLUS = 34;
/** La ligne d'un lien de l'en-tête d'un cours, en px : sa boîte ne grandit ni ne rétrécit. */
const LIGNE_D_UN_LIEN = 32;
/** Où le doigt se pose : à un quart de pixel du bord d'une cible de 44 px centrée sur le lien. */
const DU_MILIEU_AU_BORD = CIBLE / 2 - 0.25;
const HEUTE = new RegExp(`/cours/${EXEMPLE.id}/heute$`);
/** L'aperçu est à l'adresse du cours. */
const APERCU = new RegExp(`/cours/${EXEMPLE.id}$`);

interface Boite {
  x: number;
  y: number;
  largeur: number;
  hauteur: number;
  texte: string;
}

/** La boîte de chaque élément de `cibles` qui en a une, avec le début de son texte. */
function boites(cibles: Locator): Promise<Boite[]> {
  return cibles.evaluateAll((elements) =>
    elements
      .filter((element) => element.getClientRects().length > 0)
      .map((element) => {
        const { x, y, width, height } = element.getBoundingClientRect();
        const texte = (element.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 30);
        return { x, y, largeur: width, hauteur: height, texte };
      }),
  );
}

/** Chaque cible visible fait 44 px de haut, et il y en a `auMoins` ; rend leurs boîtes. */
async function hautes(cibles: Locator, nom: string, auMoins = 1): Promise<Boite[]> {
  await expect(cibles.first(), nom).toBeVisible();
  const mesures = await boites(cibles);
  test.info().annotations.push({
    type: nom,
    description: mesures.map(({ texte, hauteur }) => `${texte} : ${hauteur}`).join(' | '),
  });
  expect(mesures.length, `${nom} : combien`).toBeGreaterThanOrEqual(auMoins);
  for (const { texte, hauteur } of mesures) {
    expect(hauteur, `${nom} « ${texte} » : hauteur`).toBeGreaterThanOrEqual(CIBLE);
  }
  return mesures;
}

/** L'écart entre deux boîtes qui ne se touchent pas, sur l'axe où elles sont séparées. */
function ecartEntre(a: Boite, b: Boite): number {
  const enHauteur = Math.max(b.y - (a.y + a.hauteur), a.y - (b.y + b.hauteur));
  const enLargeur = Math.max(b.x - (a.x + a.largeur), a.x - (b.x + b.largeur));
  return Math.max(enHauteur, enLargeur);
}

let serveur: VersionServie | undefined;

test.afterEach(async () => {
  await serveur?.arreter();
  serveur = undefined;
});

/**
 * Sous un doigt puis sans écran tactile, à 360 px en allemand ; puis sous un doigt, à 320 px, en
 * allemand et en français.
 */
const [A_360, A_320_DE, A_320_FR] = ECRANS_DE_MESURE;
const CAS = [
  { ecran: A_360, tactile: true },
  { ecran: A_360, tactile: false },
  { ecran: A_320_DE, tactile: true },
  { ecran: A_320_FR, tactile: true },
];

for (const { ecran, tactile } of CAS) {
  const nom = `${tactile ? 'sous_un_doigt' : 'sans_ecran_tactile'}_a_${ecran.nom}`;
  const t = TEXTES_COURS[ecran.langue];

  test.describe(nom, () => {
    test.use({
      ...reglagesDe(ecran),
      isMobile: tactile,
      hasTouch: tactile,
      deviceScaleFactor: 1,
    });

    /** Un toucher, ou un clic sans écran tactile, à cet endroit de la fenêtre. */
    const toucher = (page: Page, x: number, y: number): Promise<void> =>
      tactile ? page.touchscreen.tap(x, y) : page.mouse.click(x, y);

    /**
     * Le lien garde sa boîte de 32 px, et c'est encore lui que le navigateur trouve au bord d'une
     * cible de 44 px centrée sur lui, au-dessus comme au-dessous. Rend ces deux points.
     */
    async function surfaceDuLien(lien: Locator, quoi: string) {
      await expect(lien, quoi).toBeVisible();
      const [boite] = await boites(lien);
      if (boite === undefined) throw new Error(`${quoi} n’a pas de boîte`);
      expect(boite.hauteur, `${quoi} : boîte`).toBeGreaterThanOrEqual(LIGNE_D_UN_LIEN);
      expect(boite.hauteur, `${quoi} : boîte`).toBeLessThanOrEqual(EN_TETE_AU_PLUS);
      const x = boite.x + boite.largeur / 2;
      const milieu = boite.y + boite.hauteur / 2;
      const points = { x, dessus: milieu - DU_MILIEU_AU_BORD, dessous: milieu + DU_MILIEU_AU_BORD };
      for (const y of [points.dessus, points.dessous]) {
        const trouve = await lien.evaluate(
          (element, [gauche, haut]) => {
            const dessous = document.elementFromPoint(gauche ?? 0, haut ?? 0);
            return dessous === element || element.contains(dessous);
          },
          [x, y],
        );
        expect(trouve, `${quoi} : sous le doigt à ${y} px`).toBe(true);
      }
      return points;
    }

    test(`ce_qui_se_touche_fait_44_px_de_haut_${nom}`, async ({ page }) => {
      test.setTimeout(120_000);
      const cours = page.locator('.cours');
      const bouton = (libelle: string) => cours.getByRole('button', { name: libelle, exact: true });

      await test.step('hors d’un cours, le lien du compte', async () => {
        serveur = await compteNeufDeLEcran(page, ecran, {
          exemple: sansDefinitionEnPoints(poserLeVoisin(test.info().outputPath('exemple'))),
          arrivee: 'accueil',
        });
        await hautes(page.locator('header.app a'), 'lien du compte hors d’un cours');
      });

      await test.step('les onglets, et l’en-tête qui garde sa ligne', async () => {
        await page.getByTestId('accueil-cours').getByRole('link', { name: EXEMPLE.titre }).click();
        await expect(page).toHaveURL(HEUTE);
        // 44 px, et pas un de plus : l'en-tête d'un cours ne grandit que des 5 px de ses onglets.
        for (const { texte, hauteur } of await hautes(
          cours.locator('.tabs button'),
          'onglet',
          12,
        )) {
          expect(hauteur, `onglet « ${texte} »`).toBe(CIBLE);
        }
        const [ligne] = await boites(cours.locator('header.top'));
        expect(ligne?.hauteur, 'hauteur de l’en-tête du cours').toBeLessThanOrEqual(
          EN_TETE_AU_PLUS,
        );
      });

      await test.step('les liens de l’en-tête, là où le doigt se pose', async () => {
        // Dans un onglet sans question : sous un doigt, une question qui se place déplace la page,
        // et le retour aux cours sort de l'écran.
        await ouvrirOnglet(page, 'apercu');
        const liens = [
          {
            quoi: 'lien du compte',
            lien: cours.locator('.top .outils a').last(),
            vers: /\/compte$/,
          },
          {
            quoi: 'lien de recherche',
            lien: page.locator('#onglet-recherche'),
            vers: /\/recherche$/,
          },
          { quoi: 'retour aux cours', lien: page.locator('.retour-cours'), vers: /\/$/ },
        ];
        for (const { quoi, lien, vers } of liens) {
          for (const cote of ['dessus', 'dessous'] as const) {
            // Le retour aux cours et le cours arrivent dans un ordre ou dans l'autre (lot H1) : le premier
            // pousse l'en-tête, et le second resserre le premier. Les deux sont attendus.
            await expect(page.locator('.retour-cours')).toBeVisible();
            await expect(page.locator('body')).toHaveClass(/dans-un-cours/);
            await page.evaluate(() => window.scrollTo(0, 0));
            const points = await surfaceDuLien(lien, quoi);
            await toucher(page, points.x, points[cote]);
            await expect(page, `${quoi}, touché au-${cote}`).toHaveURL(vers);
            await page.goBack();
            await expect(page).toHaveURL(APERCU);
          }
        }
        await ouvrirOnglet(page, 'heute');
      });

      await test.step('les boutons radio du rythme, puis la séance', async () => {
        await cours.locator('details.rythme > summary').first().click();
        await hautes(cours.locator('details.rythme label.choix'), 'bouton radio', 2);
        await bouton(t.cartes_retourner).click();
        await hautes(cours.locator('.answer button'), 'réponse d’une carte', 2);
        await bouton(t.cartes_su).click();
        await hautes(bouton(t.heute_arreter), 'lien d’arrêt de la séance');
      });

      await test.step('les listes et la case des cartes, chacune sur sa ligne', async () => {
        await ouvrirOnglet(page, 'cartes');
        const [chapitre, sens] = await hautes(cours.locator('.controls select'), 'liste', 2);
        const [saisie] = await hautes(cours.locator('label.inline'), 'case des cartes');
        if (chapitre === undefined || sens === undefined || saisie === undefined) {
          throw new Error('une liste ou la case manque');
        }
        expect(sens.y, 'le sens sous le chapitre').toBeGreaterThanOrEqual(
          chapitre.y + chapitre.hauteur,
        );
        if (ecran.largeur < 360) {
          // À 320 px, dans les deux langues, la case ne tient plus après la liste du sens : elle
          // passe sur une troisième ligne, entière, sans rien recouvrir.
          expect(saisie.y, 'la case sous le sens').toBeGreaterThanOrEqual(sens.y + sens.hauteur);
          expect(saisie.x + saisie.largeur, 'la case dans l’écran').toBeLessThanOrEqual(
            ecran.largeur,
          );
          return;
        }
        // La liste du sens et la case se suivent sur la ligne d'après celle du chapitre.
        const milieu = ({ y, hauteur }: Boite) => y + hauteur / 2;
        expect(
          Math.abs(milieu(saisie) - milieu(sens)),
          'la case sur la ligne du sens',
        ).toBeLessThan(1);
        expect(saisie.x, 'la case après le sens').toBeGreaterThan(sens.x + sens.largeur);
      });

      await test.step('le lien qui conteste, à 8 px du bouton de la suite', async () => {
        await page.getByLabel(t.choix_sens, { exact: true }).selectOption('inverse');
        await page.getByRole('checkbox', { name: t.cartes_saisie }).check();
        await hautes(bouton(t.cartes_verifier), 'vérifier une saisie');
        await cours.locator('form.typed input').fill('ausgedacht und falsch');
        await bouton(t.cartes_verifier).click();
        const [lien] = await hautes(bouton(t.cartes_aussi_juste), 'lien qui conteste');
        const [suite] = await hautes(bouton(t.cartes_suivante), 'suite d’une carte');
        if (lien === undefined || suite === undefined)
          throw new Error('le lien ou la suite manque');
        expect(ecartEntre(lien, suite), 'du lien à la suite').toBeGreaterThanOrEqual(ECART);
      });

      await test.step('la suite d’un quiz', async () => {
        await ouvrirOnglet(page, 'quiz');
        await cours.locator('.options button').first().click();
        await hautes(bouton(t.quiz_suivante), 'suite d’un quiz');
      });

      await test.step('les briques d’un mot, son « Prüfen » et sa suite', async () => {
        await ouvrirOnglet(page, 'mots');
        await hautes(cours.locator('.controls select'), 'liste des mots');
        await page.getByLabel(t.choix_exercice).selectOption('bilden');
        const briques = await hautes(cours.locator('.tiles .tile'), 'brique à choisir', 2);
        // Aucune brique de l'exemple n'est étroite : le test en pose une d'une lettre parmi elles.
        await cours.locator('.tiles').evaluate((rangee) => {
          const etroite = document.createElement('button');
          etroite.className = 'tile etroite';
          etroite.textContent = 'e';
          rangee.append(etroite);
        });
        const [etroite] = await hautes(
          cours.locator('.tiles .tile.etroite'),
          'brique d’une lettre',
        );
        for (const { texte, largeur } of [...briques, ...(etroite ? [etroite] : [])]) {
          expect(largeur, `brique « ${texte} » : largeur`).toBeGreaterThanOrEqual(CIBLE);
        }
        await cours.locator('.tiles .tile.etroite').evaluate((brique) => brique.remove());
        await cours.locator('.tiles .tile').first().click();
        // Une brique posée dans le mot n'est pas une cible : elle garde sa taille.
        await expect(cours.locator('.slots .tile')).toBeVisible();
        const [posee] = await boites(cours.locator('.slots .tile'));
        expect(posee?.hauteur, 'brique posée').toBeLessThan(CIBLE);
        await hautes(bouton(t.pruefen), 'vérifier un mot');
        await bouton(t.pruefen).click();
        await hautes(bouton(t.mots_naechstes), 'suite d’un mot');
      });

      await test.step('les listes des schémas et des textes', async () => {
        await ouvrirOnglet(page, 'schemas');
        await hautes(cours.locator('.controls select'), 'liste des schémas');
        await ouvrirOnglet(page, 'textes');
        await hautes(cours.locator('.controls select'), 'liste des textes');
      });

      await test.step('l’examen : son bouton, ses listes et une case par chapitre', async () => {
        await ouvrirOnglet(page, 'examen');
        await hautes(bouton(t.examen_starten), 'démarrer l’examen');
        await hautes(cours.locator('.controls select'), 'liste de l’examen');
        // Une case par chapitre, dans son panneau, et celles des réglages (le chronomètre).
        await cours.locator('details.chapitres > summary').click();
        const chapitres = await hautes(cours.locator('.checks label.inline'), 'chapitre', 3);
        const toutes = await hautes(cours.locator('label.inline'), 'case de l’examen');
        expect(toutes.length, 'les cases des réglages').toBeGreaterThan(chapitres.length);
      });
    });
  });
}
