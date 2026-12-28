/*
 * L'encart des nouveautés nomme un bouton comme l'écran (lot U2, U2-D26), de bout en bout, à
 * 360 × 640 puis à 320 × 568 : une personne dont l'interface est en français, sur deux cours en allemand, le cours
 * d'exemple et son voisin inventé, dont la `langue` est passée à `de`.
 *
 * À l'accueil, l'encart est écrit en français : un nom d'un cours qu'il cite y est en allemand,
 * comme l'onglet du cours ; un nom de l'application reste en français. Dans le cours, l'encart est
 * écrit en allemand : un nom de l'application y est en français, comme le lien de l'en-tête. Le
 * parcours lit les noms que cite la dernière nouveauté, la seule que l'encart montre : il dit dans
 * son rapport ce qu'elle ne lui donne pas à mesurer. La fonction, elle, est gardée par ses tests
 * (`noms-cites.test.ts`), sur des lignes inventées.
 *
 * Dans le compte, le choix de la langue dit qu'un cours garde la sienne (U2-D27), sur sa propre
 * ligne, sous les boutons.
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`), sur son compte et sa base :
 * le lien du propriétaire ne sert qu'une fois.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, type Locator } from '@playwright/test';
import { TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { classerUnNom, nomsCites } from '../../src/client/noms-cites.js';
import { NOUVEAUTES } from '../../src/client/nouveautes.js';
import { textes } from '../../src/client/textes.js';
import { test } from '../aide-csp.js';
import { sansDefilementHorizontal } from '../aide-mise-en-page.js';
import { EXEMPLE, poserLeVoisin } from '../voisin/poser.js';
import type { VersionServie } from './aide-versions.js';
import { compteNeufSurHeute, vieillirLeCompte } from './compte-neuf.js';

test.use({ locale: 'fr-FR' });

/** Les deux écrans de la mesure : celui du critère, et un plus petit. */
const ECRANS = [
  { width: 360, height: 640 },
  { width: 320, height: 568 },
];

const DERNIERE = NOUVEAUTES.at(-1);
const DICTIONNAIRES = { cours: TEXTES_COURS, application: textes } as const;

/**
 * Le cours d'exemple et son voisin dans `dossier`, la `langue` du voisin passée de `fr` à `de` : les
 * deux cours de la personne sont en allemand. Le remplacement doit avoir lieu.
 */
function deuxCoursEnAllemand(dossier: string): string {
  poserLeVoisin(dossier);
  const manifeste = path.join(dossier, 'jardin', 'cours.yaml');
  const texte = readFileSync(manifeste, 'utf8');
  const enAllemand = texte.replace(/^langue: "fr"$/m, 'langue: "de"');
  if (enAllemand === texte) throw new Error('la langue du cours voisin n’a pas été trouvée');
  writeFileSync(manifeste, enAllemand);
  return dossier;
}

/** Ce qu'un nom cité devient à l'écran : le texte de sa clé dans chaque langue. */
interface NomAttendu {
  dictionnaire: 'cours' | 'application';
  de: string;
  fr: string;
}

/** Les noms que cite la dernière nouveauté dans `langue`, et que porte un écran. */
function nomsDeLaDerniere(langue: 'de' | 'fr'): NomAttendu[] {
  return (DERNIERE?.lignes[langue] ?? []).flatMap(nomsCites).flatMap((nom) => {
    const classe = classerUnNom(nom, langue);
    if (classe === undefined || classe === 'ambigu') return [];
    const dictionnaire = DICTIONNAIRES[classe.dictionnaire] as Record<
      'de' | 'fr',
      Record<string, string>
    >;
    return [
      {
        dictionnaire: classe.dictionnaire,
        de: dictionnaire.de[classe.cle] ?? '',
        fr: dictionnaire.fr[classe.cle] ?? '',
      },
    ];
  });
}

/** Déplie la suite de l'encart, s'il en a une : toutes ses lignes se lisent. */
async function toutLire(encart: Locator): Promise<string> {
  const suite = encart.locator('summary');
  if ((await suite.count()) > 0) await suite.tap();
  return (await encart.locator('li').allTextContents()).join('\n');
}

/** Note au rapport ce que la dernière nouveauté ne donne pas à mesurer. */
function nonMesure(quoi: string): void {
  test.info().annotations.push({ type: 'non mesuré', description: quoi });
}

let serveur: VersionServie | undefined;

test.afterEach(async () => {
  await serveur?.arreter();
  serveur = undefined;
});

for (const ecran of ECRANS) {
  test.describe(`${ecran.width}_${ecran.height}`, () => {
    test.use({ viewport: ecran });

    test('l_encart_nomme_un_bouton_comme_l_ecran_qui_le_porte', async ({ page }) => {
      const fichier = test.info().outputPath('ancrage.sqlite');
      serveur = await compteNeufSurHeute(page, fichier, {
        langue: 'fr',
        exemple: deuxCoursEnAllemand(test.info().outputPath('contenu')),
        arrivee: 'accueil',
      });
      await vieillirLeCompte(page, fichier);
      await page.reload();
      const encart = page.getByRole('region');

      await test.step('à l’accueil, en français : un nom d’un cours est en allemand', async () => {
        await expect(page.getByTestId('accueil-cours')).toBeVisible();
        await expect(encart).toHaveAccessibleName(textes.fr.nouveautes_titre);
        const lignes = await toutLire(encart);
        const noms = nomsDeLaDerniere('fr');
        for (const nom of noms) {
          // Un nom d'un cours est celui de l'onglet, en allemand ; un nom de l'application reste.
          const attendu = nom.dictionnaire === 'cours' ? nom.de : nom.fr;
          expect(lignes, `« ${nom.fr} » à l’accueil`).toContain(`« ${attendu} »`);
          if (attendu !== nom.fr) expect(lignes).not.toContain(`« ${nom.fr} »`);
        }
        if (!noms.some((nom) => nom.dictionnaire === 'cours' && nom.de !== nom.fr)) {
          nonMesure('la dernière nouveauté ne cite aucun nom d’un cours : rien à lire à l’accueil');
        }
        await sansDefilementHorizontal(page);
      });

      await test.step('dans le cours, en allemand : un nom de l’application est en français', async () => {
        await page.getByTestId('accueil-cours').getByRole('link', { name: EXEMPLE.titre }).click();
        await expect(page.getByRole('tablist')).toBeVisible();
        await expect(encart).toHaveAccessibleName(textes.de.nouveautes_titre);
        // L'en-tête du cours affiche le lien du compte dans la langue de la personne.
        await expect(
          page.getByRole('link', { name: textes.fr.compte_lien, exact: true }),
        ).toBeVisible();
        const lignes = await toutLire(encart);
        const noms = nomsDeLaDerniere('de');
        for (const nom of noms) {
          const attendu = nom.dictionnaire === 'application' ? nom.fr : nom.de;
          expect(lignes, `«${nom.de}» dans le cours`).toContain(`«${attendu}»`);
          if (attendu !== nom.de) expect(lignes).not.toContain(`«${nom.de}»`);
        }
        // La phrase de la notice nomme la page comme le pied de page, en français.
        await expect(encart).toContainText(`«${textes.fr.notice_lien}»`);
        await expect(
          page.getByRole('link', { name: textes.fr.notice_lien, exact: true }),
        ).toBeVisible();
        if (!noms.some((nom) => nom.dictionnaire === 'application' && nom.de !== nom.fr)) {
          nonMesure(
            'la dernière nouveauté ne cite aucun nom de l’application : rien à lire au cours',
          );
        }
        await sansDefilementHorizontal(page);
      });

      await test.step('dans le compte : le choix de la langue dit qu’un cours garde la sienne', async () => {
        await page.getByRole('link', { name: textes.fr.compte_lien, exact: true }).click();
        const groupe = page.getByRole('group', { name: textes.fr.langue_interface });
        const phrase = groupe.getByText(textes.fr.langue_des_cours);
        await expect(phrase).toBeVisible();
        // Sous les boutons, sur sa propre ligne, dans la largeur de l'écran.
        const boutons = await groupe.locator('.accoles').boundingBox();
        const boite = await phrase.boundingBox();
        expect(boite?.y).toBeGreaterThanOrEqual((boutons?.y ?? 0) + (boutons?.height ?? 0));
        expect(boite?.x).toBe(boutons?.x);
        await sansDefilementHorizontal(page);
      });
    });
  });
}
