/*
 * Le compte neuf des tests de la suite des deux versions (`pnpm e2e:mise-a-jour`) qui veulent un
 * compte à eux : le lien du propriétaire ne sert qu'une fois, et la suite principale consomme le
 * sien pour son parcours de compte. Une seule copie du bloc, que jscpd refuserait recopié. Avec
 * lui, ce que ces parcours partagent sur l'encart des nouveautés : le compte vieilli dans la base,
 * qui le fait paraître, et la mesure de sa place dans un cours ; et le cours d'exemple passé en
 * français, pour les mesures dans la langue la plus longue.
 */
import { randomBytes } from 'node:crypto';
import { cpSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, type Locator, type Page, test } from '@playwright/test';
import Database from 'better-sqlite3';
import { type Langue, textes } from '../../src/client/textes.js';
import { creerIdEvenement } from '../../src/domaine/journal/evenement.js';
import type { NiveauHaut } from '../../src/domaine/niveaux.js';
import { ajouterAuthentificateur } from '../aide-webauthn.js';
import { lienDuProprietaire } from '../amorcage.js';
import { DOSSIER_DU_DEPOT, ORIGINE, servirVersion, type VersionServie } from './aide-versions.js';

/** Une copie du cours d'exemple, chaque passage de `[fichier, avant, après]` remplacé une fois. */
export function exempleRetouche(
  dossier: string,
  retouches: readonly (readonly [fichier: string, avant: string | RegExp, apres: string])[],
): string {
  cpSync(path.join(DOSSIER_DU_DEPOT, 'exemple-contenu'), dossier, { recursive: true });
  for (const [fichier, avant, apres] of retouches) {
    const chemin = path.join(dossier, 'kueche', fichier);
    const texte = readFileSync(chemin, 'utf8');
    const present = typeof avant === 'string' ? texte.includes(avant) : avant.test(texte);
    if (!present) throw new Error(`« ${avant} » n’est pas dans ${fichier}`);
    writeFileSync(
      chemin,
      texte.replace(avant, () => apres),
    );
  }
  return dossier;
}

/**
 * Un compte neuf sur sa propre base : la version A servie sur `base`, un authentificateur virtuel,
 * le lien du propriétaire tiré de cette base, puis la passkey ; rend la version servie, que le test
 * arrête, une fois la page sur « Heute » (ou, avec `arrivee: 'accueil'`, sur la liste des cours, que
 * montre un serveur qui en sert plusieurs). Les écrans du compte sont dans `langue`, celle du
 * téléphone du test (l'allemand par défaut) ; `exemple` est passé au serveur (`servirVersion`).
 *
 * Si une étape échoue après le lancement du serveur, il est arrêté avant de relancer l'erreur : le
 * test n'a pas encore reçu la version servie, son `afterEach` ne l'arrêterait pas, et le test
 * suivant trouverait le port occupé.
 */
export async function compteNeufSurHeute(
  page: Page,
  base: string,
  options: { langue?: Langue; exemple?: string; arrivee?: 'heute' | 'accueil' } = {},
): Promise<VersionServie> {
  const t = textes[options.langue ?? 'de'];
  await ajouterAuthentificateur(page);
  const serveur = await servirVersion('a', base, options.exemple);
  try {
    const lien = lienDuProprietaire({ dossier: DOSSIER_DU_DEPOT, base, urlPublique: ORIGINE });
    await page.goto(lien);
    await page.getByLabel(t.nom_affiche).fill('Prüfer Test');
    await page.getByRole('button', { name: t.creer_passkey }).click();
    if (options.arrivee === 'accueil') {
      await expect(page.getByTestId('accueil-cours')).toBeVisible();
    } else {
      await expect(page).toHaveURL(/\/cours\/[0-9a-z]{8}\/heute$/);
    }
  } catch (erreur) {
    await serveur.arreter();
    throw erreur;
  }
  return serveur;
}

/**
 * Copie dans `dossier` le cours d'exemple, ou la variante `source` qu'un parcours en a faite, sa
 * `langue` passée de `de` à `fr`, et rend le dossier. Le remplacement doit avoir lieu : sinon le
 * test lirait un cours allemand.
 */
export function exempleEnFrancais(
  dossier: string,
  source = path.join(DOSSIER_DU_DEPOT, 'exemple-contenu'),
): string {
  cpSync(source, dossier, { recursive: true });
  const manifeste = path.join(dossier, 'kueche', 'cours.yaml');
  const texte = readFileSync(manifeste, 'utf8');
  const enFrancais = texte.replace(/^langue: "de"$/m, 'langue: "fr"');
  if (enFrancais === texte) throw new Error('la langue du cours d’exemple n’a pas été trouvée');
  writeFileSync(manifeste, enFrancais);
  return dossier;
}

/**
 * Les écrans d'une mesure de mise en page (lot U2, critère « Partout » de son issue) : une mesure
 * faite à 360 px, en allemand, se refait à 320 px dans la langue la plus longue. Aucune des deux
 * ne l'est partout (le français l'est le plus souvent, l'allemand dans l'onglet des cartes) : à
 * 320 px, la mesure se fait dans les deux, celle du téléphone étant celle du cours.
 */
export const ECRANS_DE_MESURE = [
  { nom: '360_640_de', largeur: 360, hauteur: 640, langue: 'de' },
  { nom: '320_568_de', largeur: 320, hauteur: 568, langue: 'de' },
  { nom: '320_568_fr', largeur: 320, hauteur: 568, langue: 'fr' },
] as const;

export type EcranDeMesure = (typeof ECRANS_DE_MESURE)[number];

/** Ce que `test.use` reçoit pour cet écran : la langue du téléphone et sa fenêtre. */
export function reglagesDe(ecran: EcranDeMesure) {
  return {
    locale: ecran.langue === 'fr' ? 'fr-FR' : 'de-DE',
    viewport: { width: ecran.largeur, height: ecran.hauteur },
  };
}

/** Ce qu'un parcours peut demander à son compte neuf : sa variante de l'exemple, et où il arrive. */
interface OptionsDeCompte {
  exemple?: string;
  arrivee?: 'heute' | 'accueil';
}

/**
 * Un compte neuf pour cet écran, sur la base et le contenu du test en cours : le cours d'exemple, ou
 * la variante `exemple` d'un parcours, passé en français si l'écran l'est. Il arrive sur « Heute »,
 * ou sur l'accueil d'un serveur à plusieurs cours (`arrivee`).
 */
export function compteNeufDeLEcran(
  page: Page,
  ecran: EcranDeMesure,
  options: OptionsDeCompte = {},
): Promise<VersionServie> {
  const exemple =
    ecran.langue === 'fr'
      ? exempleEnFrancais(test.info().outputPath('exemple-en-francais'), options.exemple)
      : options.exemple;
  return compteNeufSurHeute(page, test.info().outputPath('ancrage.sqlite'), {
    langue: ecran.langue,
    exemple,
    arrivee: options.arrivee,
  });
}

/**
 * Déclare les tests de `declarer` une fois par écran de mesure, chacun dans son groupe, à la
 * langue et à la fenêtre de l'écran. `compteNeuf` y pose le compte du test (`compteNeufDeLEcran`),
 * dont le serveur est arrêté après chaque test.
 */
export function pourChaqueEcran(
  declarer: (
    compteNeuf: (page: Page, options?: OptionsDeCompte) => Promise<void>,
    ecran: EcranDeMesure,
  ) => void,
): void {
  for (const ecran of ECRANS_DE_MESURE) {
    test.describe(ecran.nom, () => {
      test.use(reglagesDe(ecran));
      let serveur: VersionServie | undefined;
      test.afterEach(async () => {
        await serveur?.arreter();
        serveur = undefined;
      });
      declarer(async (page, options) => {
        serveur = await compteNeufDeLEcran(page, ecran, options);
      }, ecran);
    });
  }
}

/**
 * Le compte devient celui d'une personne d'avant la mise à jour : vieilli dans la base, et sans
 * marque des nouveautés sur l'appareil. L'encart se montre au chargement suivant.
 */
export async function vieillirLeCompte(page: Page, base: string): Promise<void> {
  const ouverte = new Database(base);
  ouverte.prepare("UPDATE personne SET cree_le = '2026-10-12T08:00:00.000Z'").run();
  ouverte.close();
  await page.evaluate(() => {
    for (const cle of Object.keys(localStorage)) {
      if (cle.startsWith('ancrage.nouveautes.')) localStorage.removeItem(cle);
    }
  });
}

/** Ce qui doit rester visible de l'onglet sous l'encart, en px : une zone à toucher. */
const DEBUT_DE_L_ONGLET = 48;

/**
 * La place de l'encart des nouveautés d'un cours (U2-D2), mesurée dans la fenêtre : la page est en
 * haut, l'encart est sous la barre d'onglets, son bouton et le début de l'onglet sont dans l'écran.
 * La barre de réponse de la question, s'il y en a une, n'est pas au bas de l'écran tant que l'encart
 * est ouvert (U2-D13) : rien ne cache le début de l'onglet. Rend le haut de la barre d'onglets, pour
 * le comparer une fois l'encart refermé.
 */
export async function encartSousLaBarreDOnglets(page: Page, encart: Locator): Promise<number> {
  const hauteur = page.viewportSize()?.height ?? 0;
  expect(await page.evaluate(() => window.scrollY), 'défilement de la page').toBe(0);
  for (const reponse of await page.locator('.barre-reponse').all()) {
    await expect(reponse, 'la barre de réponse sous l’encart').toHaveCSS('display', 'contents');
  }
  const barre = await page.getByRole('tablist').boundingBox();
  const boite = await encart.boundingBox();
  const bouton = await encart.getByRole('button').boundingBox();
  const onglet = await page.locator('#onglet-courant').boundingBox();
  test.info().annotations.push({
    type: "place de l'encart des nouveautés",
    description: JSON.stringify({ hauteur, barre, boite, bouton, onglet }),
  });
  if (barre === null || boite === null || bouton === null || onglet === null) {
    throw new Error("la barre d'onglets, l'encart, son bouton ou l'onglet n'a pas de boîte");
  }
  expect(barre.y, "haut de la barre d'onglets").toBeGreaterThanOrEqual(0);
  expect(boite.y, "haut de l'encart").toBeGreaterThanOrEqual(barre.y + barre.height);
  expect(bouton.y + bouton.height, 'bas du bouton de l’encart').toBeLessThanOrEqual(hauteur);
  // Le début de l'onglet : une bande d'une zone à toucher au moins, pas un seul pixel.
  expect(onglet.y, "haut de l'onglet").toBeLessThanOrEqual(hauteur - DEBUT_DE_L_ONGLET);
  return barre.y;
}

const JOUR_MS = 24 * 60 * 60 * 1000;

/** Une réponse juste, `jour` jours après le début du journal. */
export interface Passee {
  unite: string;
  jour: number;
  niveau?: NiveauHaut;
}

/**
 * Range au serveur, pour le cours d'exemple, des réponses justes inventées dont le journal commence il
 * y a `jours` jours : la page les reçoit au rechargement.
 */
export function rangerDesReponsesPassees(
  base: string,
  jours: number,
  passees: readonly Passee[],
): void {
  const cours = /^id: "(\w+)"/m.exec(
    readFileSync(path.join(DOSSIER_DU_DEPOT, 'exemple-contenu', 'kueche', 'cours.yaml'), 'utf8'),
  )?.[1];
  const ouverte = new Database(base);
  const { id: personne } = ouverte.prepare('SELECT id FROM personne').get() as { id: string };
  const ranger = ouverte.prepare(
    `INSERT INTO evenement (id, personne, cours, numero, unite, type, resultat, repondu_a, appareil, v, recu_a)
     VALUES (?, ?, ?, ?, ?, 'reponse', ?, ?, 'e2e', 1, ?)`,
  );
  const depart = Date.now() - jours * JOUR_MS;
  [...passees]
    .sort((a, b) => a.jour - b.jour)
    .forEach(({ unite, jour, niveau }, rang) => {
      const instant = depart + jour * JOUR_MS + rang * 1000;
      const date = new Date(instant).toISOString();
      const resultat = { juste: true, ...(niveau === undefined ? {} : { niveau }) };
      ranger.run(
        creerIdEvenement(instant, new Uint8Array(randomBytes(10))),
        personne,
        cours,
        rang + 1,
        unite,
        JSON.stringify(resultat),
        date.replace('Z', '+00:00'),
        date,
      );
    });
  ouverte.close();
}
