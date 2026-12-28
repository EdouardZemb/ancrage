/*
 * Le numéro d'un repère de schéma se lit (lot U2, U2-D23), de bout en bout, à 360 × 640 en
 * allemand, puis à 320 × 568 en allemand et en français. Il se compte en unités de son dessin :
 * c'est à l'échelle où le navigateur a rendu le dessin qu'il se mesure. Sur le cours d'exemple, il
 * fait 12 px au moins dans la vue d'étude, et dans une question à 360 px, où le dessin est le plus
 * étroit ; à 320 px, dans une question, il fait 10,4 px, l'écart déclaré avec U2-D23. Sur une variante écrite par le test, à douze points, l'encre
 * d'un numéro à deux chiffres tient en dedans du trait de son repère, jusqu'à son coin.
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`), sur son compte et sa base :
 * le lien du propriétaire ne sert qu'une fois.
 */
import { appendFileSync, cpSync } from 'node:fs';
import path from 'node:path';
import { expect, type Page } from '@playwright/test';
import { RAYON_D_UN_REPERE } from '../../src/client/cours/DessinSchema.js';
import { TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { ouvrirOnglet } from '../aide-cours.js';
import { test } from '../aide-csp.js';
import { DOSSIER_DU_DEPOT } from './aide-versions.js';
import { pourChaqueEcran } from './compte-neuf.js';

const NUMERO = 12;
/**
 * Dans une question, à 320 px de large : tout dessin est plus étroit (238 px pour 320 unités), et
 * son numéro avec lui, quelle que soit la langue. C'est un des cas de l'écart déclaré avec U2-D23
 * (`ancrage#301` : « sur un écran plus étroit que 360 px », 10,4 px par le calcul, que ce parcours
 * mesure) ; le repère demandé s'y reconnaît à sa couleur.
 */
const NUMERO_A_320 = 10.4;
const POINTS = 12;

/**
 * Copie le cours d'exemple dans `dossier`, son premier schéma porté à douze points : sept points
 * inventés, sur une ligne libre du dessin, à plus de deux rayons l'un de l'autre.
 */
function exempleADouzePoints(dossier: string): string {
  cpSync(path.join(DOSSIER_DU_DEPOT, 'exemple-contenu'), dossier, { recursive: true });
  const ids = Array.from({ length: POINTS - 5 }, (_, rang) => `zzzzzzz${rang}`);
  const ajouts = ids.map((id, rang) =>
    [
      `  - id: "${id}"`,
      `    x: ${40 + rang * 40}`,
      '    y: 320',
      `    terme: "Erfundenes Teil ${rang + 6}"`,
      '    sens: "ausgedachter Punkt des Tests"',
      '',
    ].join('\n'),
  );
  appendFileSync(path.join(dossier, 'kueche', 'schemas', 'herd.yaml'), ajouts.join(''));
  // Un identifiant neuf s'inscrit au verrou du cours, sans quoi le serveur refuse de le servir.
  appendFileSync(path.join(dossier, 'ids.lock'), ids.map((id) => `${id}\n`).join(''));
  return dossier;
}

interface Repere {
  numero: string;
  /** La taille du numéro, en pixels de l'écran : celle du dessin, à l'échelle de son rendu. */
  police: number;
  /** Le diamètre du repère sans son trait, dans les unités du dessin. */
  diametre: number;
  /** Du centre du repère au coin le plus éloigné de l'encre de son numéro, en unités du dessin. */
  coin: number;
  /** Du centre du repère au bord intérieur de son trait, en unités du dessin. */
  dedans: number;
}

/**
 * Les repères du dessin visible que désigne `selecteur`. L'encre du numéro est celle que mesure le
 * navigateur dans la police du repère, une fois chargée ; elle est centrée sur le repère en largeur,
 * et posée à la hauteur qu'écrit le composant.
 */
async function reperes(page: Page, selecteur: string): Promise<Repere[]> {
  await expect(page.locator(`${selecteur} .mk text`).first()).toBeVisible();
  return page.evaluate(async (choix) => {
    await document.fonts.ready;
    const dessin = document.querySelector<SVGSVGElement>(choix);
    const toile = document.createElement('canvas').getContext('2d');
    if (dessin === null || toile === null) throw new Error('aucun dessin');
    const echelle = dessin.getBoundingClientRect().width / dessin.viewBox.baseVal.width;
    return [...dessin.querySelectorAll('.mk')].map((repere) => {
      const texte = repere.querySelector('text') as SVGTextElement;
      const cercle = repere.querySelector('circle') as SVGCircleElement;
      const numero = texte.textContent ?? '';
      const style = getComputedStyle(texte);
      toile.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const encre = toile.measureText(numero);
      const milieu = encre.width / 2;
      const pose = Number(texte.getAttribute('y'));
      const enLargeur = Math.max(
        milieu + encre.actualBoundingBoxLeft,
        encre.actualBoundingBoxRight - milieu,
      );
      const enHauteur = Math.max(
        Math.abs(pose - encre.actualBoundingBoxAscent),
        Math.abs(pose + encre.actualBoundingBoxDescent),
      );
      return {
        numero,
        police: Number.parseFloat(style.fontSize) * echelle,
        diametre: cercle.getBoundingClientRect().width / echelle,
        coin: Math.hypot(enLargeur, enHauteur),
        dedans:
          cercle.r.baseVal.value - Number.parseFloat(getComputedStyle(cercle).strokeWidth) / 2,
      };
    });
  }, selecteur);
}

pourChaqueEcran((compteNeuf, ecran) => {
  const t = TEXTES_COURS[ecran.langue];

  test('le_numero_d_un_repere_garde_sa_taille_dans_une_question_et_dans_la_vue_d_etude', async ({
    page,
  }) => {
    await compteNeuf(page);
    await ouvrirOnglet(page, 'schemas');
    const exercice = page.getByLabel(t.choix_exercice);

    // Le dessin de chaque exercice, par ce qui lui est propre : celui du précédent ne compte pas.
    const dessins = {
      zeigen: '.cours .bloc-question .sv.clickable',
      benennen: '.cours .bloc-question .sv:not(.clickable)',
      lernen: '.cours .study .sv',
    };
    for (const [mode, dessin] of Object.entries(dessins)) {
      await test.step(`en « ${mode} »`, async () => {
        await exercice.selectOption(mode);
        const lus = await reperes(page, dessin);
        // La vue d'étude garde ses 12 px aux deux largeurs ; une question, à 360 px seulement.
        const plancher = mode === 'lernen' || ecran.largeur >= 360 ? NUMERO : NUMERO_A_320;
        expect(lus).toHaveLength(5);
        for (const { numero, police, diametre, coin, dedans } of lus) {
          expect(police, `le numéro ${numero}`).toBeGreaterThanOrEqual(plancher);
          // Le repère a le rayon que dit le composant : c'est bien l'échelle du dessin qui est lue.
          expect(diametre, `le repère ${numero}`).toBeCloseTo(2 * RAYON_D_UN_REPERE, 1);
          expect(coin, `l’encre du numéro ${numero}`).toBeLessThanOrEqual(dedans);
        }
      });
    }
  });

  test('un_numero_a_deux_chiffres_tient_dans_son_repere', async ({ page }) => {
    const exemple = exempleADouzePoints(test.info().outputPath('exemple'));
    await compteNeuf(page, { exemple });
    await ouvrirOnglet(page, 'schemas');
    await page.getByLabel(t.choix_exercice).selectOption('lernen');

    const lus = await reperes(page, '.cours .study .sv');
    expect(lus.map(({ numero }) => numero)).toStrictEqual(
      Array.from({ length: POINTS }, (_, rang) => String(rang + 1)),
    );
    for (const { numero, coin, dedans } of lus) {
      // L'encre du numéro, jusqu'à son coin le plus éloigné, reste en dedans du trait du repère.
      expect(dedans, `le bord intérieur du repère ${numero}`).toBeCloseTo(RAYON_D_UN_REPERE - 1, 5);
      expect(coin, `l’encre du numéro ${numero}`).toBeLessThanOrEqual(dedans);
      expect(coin, `l’encre du numéro ${numero}`).toBeGreaterThan(dedans / 2);
    }
  });
});
