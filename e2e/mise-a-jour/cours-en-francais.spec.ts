/*
 * Un cours en français (lot I1, ancrage#111), de bout en bout, au Pixel 7 et sur un téléphone en
 * français : le serveur sert une variante du cours d'exemple, la même au mot près sauf sa
 * `langue`, passée à `fr` (`exemple-contenu/kueche/cours.yaml`). Un compte neuf y arrive sur
 * « Aujourd'hui » : la barre d'onglets, la séance du jour, les cartes et les progrès sont en
 * français, et la langue du document du cours le dit. Les listes s'y ouvrent par leur ligne, à 360
 * puis à 320 px (lot U2).
 *
 * Les titres des modules, textes du cours, restent ceux de l'exemple, en allemand : seule
 * l'interface suit la langue du manifeste (décision 3 du lot 1d).
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`), sur son compte et sa base :
 * le lien du propriétaire ne sert qu'une fois.
 */
import { cpSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, type Page } from '@playwright/test';
import { TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { textes } from '../../src/client/textes.js';
import { lePlanEstLisible, lesListesSOuvrentParLeurLigne, ouvrirOnglet } from '../aide-cours.js';
import { test } from '../aide-csp.js';
import {
  enTeteDuCoursEnUneLigne,
  ligneDuJourSansMotSeul,
  sansDefilementHorizontal,
} from '../aide-mise-en-page.js';
import { DOSSIER_DU_DEPOT, type VersionServie } from './aide-versions.js';
import { compteNeufSurHeute, encartSousLaBarreDOnglets, vieillirLeCompte } from './compte-neuf.js';

test.use({ locale: 'fr-FR' });

const fr = TEXTES_COURS.fr;
const de = TEXTES_COURS.de;

/** Les onglets d'interface du cours d'exemple, dans l'ordre de la barre. */
const ONGLETS = ['heute', 'planning', 'apercu', 'cartes', 'quiz', 'schemas', 'feuilles'] as const;

/**
 * Copie le cours d'exemple dans `dossier`, sa `langue` passée de `de` à `fr`, et rend le dossier.
 * Le remplacement doit avoir lieu : sinon le test lirait un cours allemand.
 */
function exempleEnFrancais(dossier: string): string {
  cpSync(path.join(DOSSIER_DU_DEPOT, 'exemple-contenu'), dossier, { recursive: true });
  const manifeste = path.join(dossier, 'kueche', 'cours.yaml');
  const texte = readFileSync(manifeste, 'utf8');
  const enFrancais = texte.replace(/^langue: "de"$/m, 'langue: "fr"');
  if (enFrancais === texte) throw new Error('la langue du cours d’exemple n’a pas été trouvée');
  writeFileSync(manifeste, enFrancais);
  return dossier;
}

/** Une phrase d'après son modèle, chaque repère `{nom}` lu comme un nombre. */
function phrase(modele: string): RegExp {
  const echapper = (morceau: string) => morceau.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(
    modele
      .split(/\{[a-z_]+\}/)
      .map(echapper)
      .join('\\d+'),
  );
}

function onglet(page: Page, nom: string) {
  return page.locator(`#onglet-${nom}`);
}

let serveur: VersionServie | undefined;

test.afterEach(async () => {
  await serveur?.arreter();
  serveur = undefined;
});

test('un_cours_en_francais_s_affiche_en_francais', async ({ page }) => {
  await test.step('1. un compte neuf arrive sur « Aujourd’hui » du cours en français', async () => {
    const exemple = exempleEnFrancais(test.info().outputPath('exemple'));
    serveur = await compteNeufSurHeute(page, test.info().outputPath('ancrage.sqlite'), {
      langue: 'fr',
      exemple,
    });
    await expect(page.locator('.cours')).toHaveAttribute('lang', 'fr');
  });

  await test.step('2. la barre d’onglets est en français', async () => {
    for (const nom of ONGLETS) {
      await expect(onglet(page, nom)).toHaveText(fr[`onglet_${nom}`]);
    }
    await expect(onglet(page, 'progression')).toHaveText(fr.onglet_progression);
    await expect(page.getByRole('tablist')).not.toContainText(de.onglet_heute);
  });

  await test.step('3. la séance du jour compte en français', async () => {
    const courant = page.locator('#onglet-courant');
    await expect(courant).toContainText(phrase(fr.heute_compte));
    await expect(courant).toContainText(phrase(fr.heute_progression));
    // La langue la plus longue : aucun morceau de la ligne ne se coupe, à 360 ni à 320 px (U2-D12).
    await ligneDuJourSansMotSeul(page);
  });

  await test.step('4. les cartes et les progrès sont en français', async () => {
    await ouvrirOnglet(page, 'cartes');
    await expect(page.getByRole('checkbox', { name: fr.cartes_saisie })).toBeVisible();
    await ouvrirOnglet(page, 'progression');
    await expect(page.getByRole('heading', { name: fr.progression_jours })).toBeVisible();
    await expect(page.locator('#onglet-courant')).toContainText(phrase(fr.progression_antworten));
  });

  await test.step('5. l’en-tête tient en une ligne, en français, à 360 px puis à 320 px', async () => {
    // « Chercher » et « Compte » sont plus longs que « Suchen » et « Konto » (U2-D1).
    await enTeteDuCoursEnUneLigne(page);
    await enTeteDuCoursEnUneLigne(page, 320);
  });

  await test.step('6. les listes s’ouvrent par leur ligne, en français', async () => {
    // « Apprendre » nomme le signe d'un chapitre, à 360 puis à 320 px (U2-D4, U2-D5).
    await lesListesSOuvrentParLeurLigne(page, fr, 'Wallholz');
    // Le plan : « Maintenant », « Ouverte » et « Apprendre » sont plus longs qu'en allemand.
    await lePlanEstLisible(page, fr);
  });

  await test.step('7. l’encart des nouveautés tient à 320 px, en français', async () => {
    // La plus petite largeur et la langue la plus longue : « Compris » reste dans l'écran (U2-D2).
    await vieillirLeCompte(page, test.info().outputPath('ancrage.sqlite'));
    await page.setViewportSize({ width: 320, height: 640 });
    await page.reload();
    const encart = page.getByRole('region', { name: textes.fr.nouveautes_titre });
    await expect(encart).toBeVisible();
    await encartSousLaBarreDOnglets(page, encart);
    await sansDefilementHorizontal(page);
  });
});
