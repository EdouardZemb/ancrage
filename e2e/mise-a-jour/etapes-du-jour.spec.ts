/*
 * Une journée entière dans un cours de langue (lot LG5), de bout en bout : les cartes, puis la règle de la
 * semaine, le dialogue et une chose à dire, avec un rechargement au milieu de la règle. Le cours est celui
 * de `e2e/exemple-langue/`, copié avec une règle, une fiche et un planning. À 360 px en clair, puis à
 * 320 px en sombre.
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`), sur son compte et sa base.
 */
import { appendFileSync, cpSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect } from '@playwright/test';
import { formater, textesDuCours } from '../../src/client/cours/textes-cours.js';
import { repondreALaTete } from '../aide-cours.js';
import { test } from '../aide-csp.js';
import { sansDefilementHorizontal } from '../aide-mise-en-page.js';
import { DOSSIER_DU_DEPOT, type VersionServie } from './aide-versions.js';
import { compteNeufSurHeute } from './compte-neuf.js';

const t = textesDuCours('fr', 'de');
const REGLE = 'Après « der » au datif, « dem ».';
const MODULES = ['5e3gge8h', '3f1gx9h5'];
const IDS = [...MODULES, 'jvxq6krr', 'yzd8th2y', 'wtvkh4cr', 'ndtf3d90', '2c3pt6a4'];

const EXERCICES = `type: "exercices"
id: "${MODULES[0]}"
titre: "Grammaire"
statut: "source"
description: "Le datif"
familles:
  - code: "datif"
    libelle: "Datif"
    regle: "${REGLE}"
    etape: "${MODULES[1]}"
    options: ["dem", "den"]
    exercices:
      - { id: "jvxq6krr", invite: "mit ___ Igel", reponse: "dem" }
      - { id: "yzd8th2y", invite: "mit ___ Rechen", reponse: "dem" }
      - { id: "wtvkh4cr", invite: "mit ___ Baum", reponse: "dem" }
`;
const FICHE = `type: "feuille"
id: "${MODULES[1]}"
numero: 1
titre: "Semaine 1"
statut: "source"
parties:
  - titre: "Parler"
    taches:
      - id: "ndtf3d90"
        genre: "ouverte"
        consigne: "Réponds."
        questions:
          - id: "2c3pt6a4"
            question: "Was pflanzt du im Garten?"
            reponse: "Ich pflanze einen Baum."
`;

/** Le cours de langue, avec deux cartes neuves par jour, une règle, une fiche et une semaine. */
function coursALaSemaine(dossier: string): string {
  cpSync(path.join(DOSSIER_DU_DEPOT, 'e2e/exemple-langue'), dossier, { recursive: true });
  const jardin = (fichier: string) => path.join(dossier, 'jardin', fichier);
  writeFileSync(jardin('grammaire.yaml'), EXERCICES);
  writeFileSync(jardin('fiche.yaml'), FICHE);
  const planning = `planning:
  etapes:
    - titre: "Semaine 1"
      semaine: 1
      modules: ["3ebwnyhp", "2b5hsb7h", "${MODULES[1]}"]
`;
  const manifeste = readFileSync(jardin('cours.yaml'), 'utf8')
    .replace('nouvelles_par_seance: 15', 'nouvelles_par_seance: 2')
    .replace('modules:\n', `${planning}modules:\n  - "grammaire.yaml"\n  - "fiche.yaml"\n`);
  writeFileSync(jardin('cours.yaml'), manifeste);
  appendFileSync(path.join(dossier, 'ids.lock'), `${IDS.join('\n')}\n`);
  return dossier;
}

let serveur: VersionServie | undefined;

test.afterEach(async () => {
  await serveur?.arreter();
  serveur = undefined;
});

for (const ecran of [
  { nom: '360_clair', width: 360, height: 640, colorScheme: 'light' },
  { nom: '320_sombre', width: 320, height: 568, colorScheme: 'dark' },
] as const) {
  test.describe(ecran.nom, () => {
    const { width, height, colorScheme } = ecran;
    test.use({ locale: 'fr-FR', viewport: { width, height }, colorScheme });

    test(`une_journee_de_langue_va_des_cartes_a_l_oral_${ecran.nom}`, async ({ page }) => {
      test.setTimeout(90_000);
      serveur = await compteNeufSurHeute(page, test.info().outputPath('ancrage.sqlite'), {
        langue: 'fr',
        exemple: coursALaSemaine(test.info().outputPath('exemple')),
      });
      const onglet = page.locator('#onglet-courant');
      const bouton = (nom: string) => onglet.getByRole('button', { name: nom, exact: true });
      const photo = async (nom: string) => {
        await sansDefilementHorizontal(page);
        await page.screenshot({ path: test.info().outputPath(`${nom}.png`), fullPage: true });
      };

      await test.step('1. l’annonce, puis les cartes', async () => {
        const noms = [t.etape_regle, t.etape_dialogue, t.etape_parler].join(', ');
        await expect(onglet).toContainText(formater(t.etapes_annonce, { etapes: noms }));
        await photo('1-annonce');
        for (let carte = 0; carte < 3; carte++) await repondreALaTete(page, t);
        await expect(onglet.locator('.done button.primary')).toHaveText([t.etape_regle_ouvrir]);
        for (const nom of [t.etape_regle_ouvrir, t.etape_passer, t.heute_arreter]) {
          expect((await bouton(nom).boundingBox())?.height, nom).toBeGreaterThanOrEqual(44);
        }
        await photo('2-regle-proposee');
      });

      await test.step('2. la règle, rechargée après sa première question', async () => {
        await bouton(t.etape_regle_ouvrir).click();
        await expect(onglet).toContainText(REGLE);
        await photo('3-regle-expliquee');
        await bouton(t.etape_regle_lue).click();
        await expect(onglet).toContainText('mit ___ Igel');
        await onglet.getByRole('button', { name: 'dem' }).click();
        await photo('4-regle-question');
        await page.reload();
        await bouton(t.etape_regle_ouvrir).click();
        await bouton(t.etape_regle_lue).click();
        for (const invite of ['mit ___ Rechen', 'mit ___ Baum']) {
          await expect(onglet).toContainText(invite);
          await onglet.getByRole('button', { name: 'dem' }).click();
          await bouton(t.suivante).click();
        }
      });

      await test.step('3. le dialogue, et son retour', async () => {
        await photo('5-dialogue-propose');
        await bouton(t.etape_dialogue_ouvrir).click();
        await expect(onglet.getByRole('heading', { name: 'Le hérisson' })).toBeVisible();
        // Une question et trois termes.
        for (let reponse = 0; reponse < 4; reponse++) {
          await onglet.locator('.options button').first().click();
        }
        await expect(onglet.locator('.done')).toBeVisible();
        await photo('6-bilan-du-dialogue');
        await bouton(t.heute_pretest_zurueck).click();
      });

      await test.step('4. la chose à dire, puis la fin', async () => {
        await bouton(t.etape_parler_ouvrir).click();
        await expect(onglet).toContainText('Was pflanzt du im Garten?');
        await bouton(t.feuilles_zeigen).click();
        await expect(onglet).toContainText('Ich pflanze einen Baum.');
        await photo('7-chose-a-dire');
        await bouton(t.cartes_su).click();
        await expect(bouton(t.etape_parler_ouvrir)).toHaveCount(0);
        await expect(onglet.locator('.done')).toBeVisible();
        await photo('8-fin');
      });
    });
  });
}
