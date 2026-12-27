/*
 * Ce qui se touche fait 44 px de haut (lot U2, U2-D19), de bout en bout, à 360 × 640, sous un doigt
 * puis sans écran tactile. Le serveur sert le cours d'exemple et son voisin inventé : le retour aux
 * cours ne paraît qu'à qui en a plusieurs.
 *
 * Le parcours lit la boîte de chaque cible, pas son style : un onglet, une liste déroulante, le
 * libellé d'une case ou d'un bouton radio, un bouton plein, une brique à choisir, le lien qui
 * conteste une réponse refusée, le lien du compte hors d'un cours. Dans un cours, les liens de
 * l'en-tête gardent 32 px à l'écran : leur surface se lit là où le doigt se pose, à 5 px au-dessus et
 * au-dessous de leur boîte, puis par un toucher à cet endroit.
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
import { compteNeufSurHeute } from './compte-neuf.js';

/** La hauteur d'une cible, en px, pour le pouce (Android en demande 48, iOS 44). */
const CIBLE = 44;
/** L'écart entre le lien qui conteste et le bouton de la suite, en px. */
const ECART = 8;
/** Les liens de l'en-tête d'un cours tiennent sur une ligne de 32 px. */
const EN_TETE_AU_PLUS = 34;
/** Où le doigt se pose, hors de la boîte d'un lien de l'en-tête, en px. */
const HORS_DE_LA_BOITE = 5;
const ECRAN = { width: 360, height: 640 };
const HEUTE = new RegExp(`/cours/${EXEMPLE.id}/heute$`);
/** L'aperçu est à l'adresse du cours. */
const APERCU = new RegExp(`/cours/${EXEMPLE.id}$`);

const t = TEXTES_COURS.de;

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

for (const tactile of [true, false]) {
  const nom = tactile ? 'sous_un_doigt' : 'sans_ecran_tactile';

  test.describe(nom, () => {
    test.use({
      locale: 'de-DE',
      viewport: ECRAN,
      isMobile: tactile,
      hasTouch: tactile,
      deviceScaleFactor: 1,
    });

    /** Un toucher, ou un clic sans écran tactile, à cet endroit de la fenêtre. */
    const toucher = (page: Page, x: number, y: number): Promise<void> =>
      tactile ? page.touchscreen.tap(x, y) : page.mouse.click(x, y);

    /**
     * Le lien garde sa boîte de 32 px, et c'est encore lui que le navigateur trouve à 5 px au-dessus
     * et au-dessous d'elle : 44 px en tout. Rend ces deux points.
     */
    async function surfaceDuLien(lien: Locator, quoi: string) {
      await expect(lien, quoi).toBeVisible();
      const [boite] = await boites(lien);
      if (boite === undefined) throw new Error(`${quoi} n’a pas de boîte`);
      expect(boite.hauteur, `${quoi} : boîte`).toBeLessThanOrEqual(EN_TETE_AU_PLUS);
      const x = boite.x + boite.largeur / 2;
      const points = {
        x,
        dessus: boite.y - HORS_DE_LA_BOITE,
        dessous: boite.y + boite.hauteur + HORS_DE_LA_BOITE,
      };
      expect(points.dessous - points.dessus, `${quoi} : surface`).toBeLessThanOrEqual(CIBLE);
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
        serveur = await compteNeufSurHeute(page, test.info().outputPath('ancrage.sqlite'), {
          exemple: poserLeVoisin(test.info().outputPath('exemple')),
          arrivee: 'accueil',
        });
        await hautes(page.locator('header.app a'), 'lien du compte hors d’un cours');
      });

      await test.step('les onglets, et l’en-tête qui garde sa ligne', async () => {
        await page.getByTestId('accueil-cours').getByRole('link', { name: EXEMPLE.titre }).click();
        await expect(page).toHaveURL(HEUTE);
        await hautes(cours.locator('.tabs button'), 'onglet', 12);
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
        // Une ligne de la séance qui porte un lien faisait déjà 44 px : elle les garde, sans plus.
        const [arreter] = await hautes(bouton(t.heute_arreter), 'lien d’arrêt de la séance');
        expect(arreter?.hauteur).toBe(CIBLE);
      });

      await test.step('les listes et la case des cartes, sur deux lignes comme avant', async () => {
        await ouvrirOnglet(page, 'cartes');
        const [chapitre, sens] = await hautes(cours.locator('.controls select'), 'liste', 2);
        const [saisie] = await hautes(cours.locator('label.inline'), 'case des cartes');
        if (chapitre === undefined || sens === undefined || saisie === undefined) {
          throw new Error('une liste ou la case manque');
        }
        // La liste du sens et la case se suivent sur la ligne d'après celle du chapitre.
        const milieu = ({ y, hauteur }: Boite) => y + hauteur / 2;
        expect(
          Math.abs(milieu(saisie) - milieu(sens)),
          'la case sur la ligne du sens',
        ).toBeLessThan(1);
        expect(sens.y, 'le sens sous le chapitre').toBeGreaterThanOrEqual(
          chapitre.y + chapitre.hauteur,
        );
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
        const [posee] = await boites(cours.locator('.slots .tile'));
        expect(posee?.hauteur, 'brique posée').toBeLessThan(CIBLE);
        await hautes(bouton(t.pruefen), 'vérifier un mot');
        await bouton(t.pruefen).click();
        await hautes(cours.locator('.barre-reponse button'), 'suite d’un mot');
      });

      await test.step('les listes des schémas', async () => {
        await ouvrirOnglet(page, 'schemas');
        await hautes(cours.locator('.controls select'), 'liste des schémas');
      });

      await test.step('l’examen : son bouton, ses listes et une case par chapitre', async () => {
        await ouvrirOnglet(page, 'examen');
        await hautes(bouton(t.examen_starten), 'démarrer l’examen');
        await hautes(cours.locator('.controls select'), 'liste de l’examen');
        await cours.locator('details.chapitres > summary').click();
        await hautes(cours.locator('.checks label.inline'), 'case d’un chapitre', 2);
      });
    });
  });
}
