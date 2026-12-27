/*
 * Le numéro d'un repère de schéma se lit (lot U2, U2-D23), de bout en bout, à 360 × 640. Il se
 * compte en unités de son dessin : c'est à l'échelle où le navigateur a rendu le dessin qu'il se
 * mesure. Sur le cours d'exemple, il fait 12 px au moins dans une question, où le dessin est le
 * plus étroit, et dans la vue d'étude. Sur une variante écrite par le test, à douze points, un
 * numéro à deux chiffres tient dans son repère.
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
import { DOSSIER_DU_DEPOT, type VersionServie } from './aide-versions.js';
import { compteNeufSurHeute } from './compte-neuf.js';

const t = TEXTES_COURS.de;

const NUMERO = 12;
/** Le trait d'un repère, dans les unités du dessin : sa moitié est en dedans du rayon. */
const DEMI_TRAIT = 1;
const POINTS = 12;

test.use({ locale: 'de-DE', viewport: { width: 360, height: 640 } });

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
  /** Les bords gauche et droit du numéro, puis du repère sans son trait, en pixels de l'écran. */
  texte: [number, number];
  cercle: [number, number];
  /** L'échelle du rendu : des pixels de l'écran par unité du dessin. */
  echelle: number;
}

/** Les repères du dessin visible que désigne `selecteur`. */
async function reperes(page: Page, selecteur: string): Promise<Repere[]> {
  await expect(page.locator(`${selecteur} .mk text`).first()).toBeVisible();
  return page.evaluate((choix) => {
    const dessin = document.querySelector<SVGSVGElement>(choix);
    if (dessin === null) throw new Error('aucun dessin');
    const echelle = dessin.getBoundingClientRect().width / dessin.viewBox.baseVal.width;
    return [...dessin.querySelectorAll('.mk')].map((repere) => {
      const texte = repere.querySelector('text') as SVGTextElement;
      const cercle = repere.querySelector('circle') as SVGCircleElement;
      const boiteDuTexte = texte.getBoundingClientRect();
      const boiteDuCercle = cercle.getBoundingClientRect();
      return {
        numero: texte.textContent ?? '',
        police: Number.parseFloat(getComputedStyle(texte).fontSize) * echelle,
        texte: [boiteDuTexte.left, boiteDuTexte.right] as [number, number],
        cercle: [boiteDuCercle.left, boiteDuCercle.right] as [number, number],
        echelle,
      };
    });
  }, selecteur);
}

let serveur: VersionServie | undefined;

test.afterEach(async () => {
  await serveur?.arreter();
  serveur = undefined;
});

test('le_numero_d_un_repere_fait_12_px_dans_une_question_et_dans_la_vue_d_etude', async ({
  page,
}) => {
  serveur = await compteNeufSurHeute(page, test.info().outputPath('ancrage.sqlite'));
  await ouvrirOnglet(page, 'schemas');
  const exercice = page.getByLabel(t.choix_exercice);

  for (const mode of ['zeigen', 'benennen', 'lernen']) {
    await test.step(`en « ${mode} »`, async () => {
      await exercice.selectOption(mode);
      const lus = await reperes(page, '.cours .sv');
      expect(lus).toHaveLength(5);
      for (const { numero, police, cercle, echelle } of lus) {
        expect(police, `le numéro ${numero}`).toBeGreaterThanOrEqual(NUMERO);
        // Le repère a le rayon que dit le dessin : c'est bien son échelle qui est lue.
        expect((cercle[1] - cercle[0]) / echelle, `le repère ${numero}`).toBeCloseTo(
          2 * RAYON_D_UN_REPERE,
          1,
        );
      }
    });
  }
});

test('un_numero_a_deux_chiffres_tient_dans_son_repere', async ({ page }) => {
  const exemple = exempleADouzePoints(test.info().outputPath('exemple'));
  serveur = await compteNeufSurHeute(page, test.info().outputPath('ancrage.sqlite'), { exemple });
  await ouvrirOnglet(page, 'schemas');
  await page.getByLabel(t.choix_exercice).selectOption('lernen');

  const lus = await reperes(page, '.cours .sv');
  expect(lus.map(({ numero }) => numero)).toStrictEqual(
    Array.from({ length: POINTS }, (_, rang) => String(rang + 1)),
  );
  for (const { numero, texte, cercle, echelle } of lus) {
    // En dedans du trait du repère, de chaque côté.
    const trait = DEMI_TRAIT * echelle;
    expect(texte[0], `la gauche du numéro ${numero}`).toBeGreaterThanOrEqual(cercle[0] + trait);
    expect(texte[1], `la droite du numéro ${numero}`).toBeLessThanOrEqual(cercle[1] - trait);
  }
});
