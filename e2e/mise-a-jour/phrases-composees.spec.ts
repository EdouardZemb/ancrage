/*
 * Une règle de grammaire qui compose ses phrases (lot LG6), de bout en bout : apprise la veille, elle se
 * révise en cinq phrases neuves, avec une faute prévue et un rechargement au milieu ; puis, sa faute revenue
 * trois fois, l'écran la nomme et en propose dix. Le cours est celui de `e2e/exemple-langue/`, copié avec une
 * règle inventée. À 360 px en clair, puis à 320 px en sombre.
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`), sur son compte et sa base.
 */
import { expect } from '@playwright/test';
import { formater, textesDuCours } from '../../src/client/cours/textes-cours.js';
import { repondreALaTete } from '../aide-cours.js';
import { test } from '../aide-csp.js';
import { sansDefilementHorizontal } from '../aide-mise-en-page.js';
import type { VersionServie } from './aide-versions.js';
import { compteNeufSurHeute } from './compte-neuf.js';
import { coursDeLangue, DEUX_TELEPHONES } from './cours-de-langue.js';
import { rangerDesReponsesPassees } from './reponses-passees.js';

const t = textesDuCours('fr', 'de');
const MODULE = '40dzpn9q';
const EXERCICE = 'jfv9x8db';
const REGLE = 'jfwt5hbr';
const PHRASE_DE_LA_REGLE = 'Après « mit », le datif.';
const LA_FAUTE = 'le nominatif après « mit »';

const MASCULINS = ['Spaten', 'Rechen', 'Eimer', 'Besen', 'Korb'];
const FEMININS = ['Schaufel', 'Hacke', 'Schere', 'Leiter', 'Gabel'];
/** Les cartes neuves que le rythme de la semaine pose ce jour-là. */
const CARTES_DU_JOUR = 8;
const mots = (noms: readonly string[], forme: string) =>
  noms.map((nom) => `          - { texte: "${nom}", forme: "${forme}" }\n`).join('');

const EXERCICES = `type: "exercices"
id: "${MODULE}"
titre: "Grammaire"
statut: "source"
description: "Le datif"
familles:
  - code: "datif"
    libelle: "Datif après « mit »"
    regle: "${PHRASE_DE_LA_REGLE}"
    etape: "${MODULE}"
    options: ["der", "die", "dem", "den"]
    exercices:
      - { id: "${EXERCICE}", invite: "mit ___ Igel", reponse: "dem" }
    compose:
      id: "${REGLE}"
      invite: "{debut} ___ {nom}."
      reponse: "{nom.datif}"
      formes:
        m: { base: "der", datif: "dem" }
        f: { base: "die", datif: "der" }
      places:
        debut:
          - texte: "Ich arbeite heute im Garten mit"
          - texte: "Wir kommen mit"
          - texte: "Er hilft uns mit"
        nom:
${mots(MASCULINS, 'm')}${mots(FEMININS, 'f')}      fautes:
        - code: "cas"
          nom: "${LA_FAUTE}"
          reponses: ["{nom.base}"]
          explication: "Après « mit », le datif : {nom.base} devient {nom.datif}."
`;

const coursQuiCompose = (dossier: string) =>
  coursDeLangue(dossier, {
    fichiers: { 'grammaire.yaml': EXERCICES },
    semaine: [MODULE],
    ids: [MODULE, EXERCICE, REGLE],
  });

/** L'article juste et celui de la faute, pour la phrase posée. */
function articles(phrase: string): { juste: string; faux: string } {
  return MASCULINS.some((nom) => phrase.includes(`${nom}.`))
    ? { juste: 'dem', faux: 'der' }
    : { juste: 'der', faux: 'die' };
}

let serveur: VersionServie | undefined;

test.afterEach(async () => {
  await serveur?.arreter();
  serveur = undefined;
});

for (const ecran of DEUX_TELEPHONES) {
  test.describe(ecran.nom, () => {
    const { width, height, colorScheme } = ecran;
    test.use({ locale: 'fr-FR', viewport: { width, height }, colorScheme });

    test(`une_regle_apprise_se_revise_puis_sa_faute_a_son_bilan_${ecran.nom}`, async ({ page }) => {
      test.setTimeout(90_000);
      const base = test.info().outputPath('ancrage.sqlite');
      serveur = await compteNeufSurHeute(page, base, {
        langue: 'fr',
        exemple: coursQuiCompose(test.info().outputPath('exemple')),
      });
      const cours = new URL(page.url()).pathname.split('/')[2];
      rangerDesReponsesPassees(
        base,
        [
          // Trois fois juste : l'exercice fixe n'est pas à revoir aujourd'hui.
          ...[0, 1, 3].map((jour) => ({ unite: EXERCICE, jour })),
          ...[3, 4].map((jour) => ({ unite: REGLE, jour, faute: 'cas' })),
        ],
        5,
        cours,
      );
      await page.reload();
      const onglet = page.locator('#onglet-courant');
      const bouton = (nom: string) => onglet.getByRole('button', { name: nom, exact: true });
      const photo = async (nom: string) => {
        await sansDefilementHorizontal(page);
        await page.screenshot({ path: test.info().outputPath(`${nom}.png`), fullPage: true });
      };
      const invite = onglet.locator('.exercice > span').nth(1);
      const repondre = async (quoi: 'juste' | 'faux') => {
        const phrase = await invite.innerText();
        await bouton(articles(phrase)[quoi]).click();
        return phrase;
      };

      const vues: string[] = [];
      await test.step('1. la révision, sa faute et un rechargement', async () => {
        for (let carte = 0; carte < CARTES_DU_JOUR; carte++) await repondreALaTete(page, t);
        await expect(onglet).toContainText('À réviser : Datif après « mit » (phrases neuves : 5');
        await photo('1-revision-proposee');
        await bouton(t.etape_revision_ouvrir).click();
        await photo('2-phrase');
        vues.push(await repondre('juste'));
        await expect(onglet).toContainText(PHRASE_DE_LA_REGLE);
        await bouton(t.suivante).click();
        vues.push(await repondre('faux'));
        await expect(onglet).toContainText('Après « mit », le datif : ');
        await photo('3-faute');
        await page.reload();
      });

      await test.step('2. la même faute, trois fois : son bilan', async () => {
        // Le bilan vient en dernier, après le dialogue de la semaine.
        await bouton(t.etape_passer).click();
        await expect(onglet).toContainText(LA_FAUTE);
        await photo('4-bilan-propose');
        await bouton(t.etape_bilan_ouvrir).click();
        await expect(onglet).toContainText(PHRASE_DE_LA_REGLE);
        await photo('5-bilan-explique');
        await bouton(t.etape_regle_lue).click();
        // Deux des dix phrases de la journée sont déjà faites.
        for (let reste = 8; reste > 0; reste--) {
          await expect(onglet).toContainText(
            formater(t.etape_phrases_reste, {
              regle: 'Datif après « mit »',
              faites: 8 - reste,
              restantes: reste,
            }),
          );
          vues.push(await repondre('juste'));
          await bouton(t.suivante).click();
        }
        // Dix phrases, toutes différentes.
        expect(new Set(vues).size).toBe(10);
        await expect(bouton(t.etape_bilan_ouvrir)).toHaveCount(0);
        await expect(onglet).not.toContainText(LA_FAUTE);
        await photo('6-apres-le-bilan');
      });
    });
  });
}
