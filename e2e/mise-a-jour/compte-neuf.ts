/*
 * Le compte neuf des tests de la suite des deux versions (`pnpm e2e:mise-a-jour`) qui veulent un
 * compte à eux : le lien du propriétaire ne sert qu'une fois, et la suite principale consomme le
 * sien pour son parcours de compte. Une seule copie du bloc, que jscpd refuserait recopié. Avec
 * lui, ce que ces parcours partagent sur l'encart des nouveautés : le compte vieilli dans la base,
 * qui le fait paraître, et la mesure de sa place dans un cours ; et le cours d'exemple passé en
 * français, pour les mesures dans la langue la plus longue.
 */
import { cpSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, type Locator, type Page, test } from '@playwright/test';
import Database from 'better-sqlite3';
import { type Langue, textes } from '../../src/client/textes.js';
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
 * Copie le cours d'exemple dans `dossier`, sa `langue` passée de `de` à `fr`, et rend le dossier.
 * Le remplacement doit avoir lieu : sinon le test lirait un cours allemand.
 */
export function exempleEnFrancais(dossier: string): string {
  cpSync(path.join(DOSSIER_DU_DEPOT, 'exemple-contenu'), dossier, { recursive: true });
  const manifeste = path.join(dossier, 'kueche', 'cours.yaml');
  const texte = readFileSync(manifeste, 'utf8');
  const enFrancais = texte.replace(/^langue: "de"$/m, 'langue: "fr"');
  if (enFrancais === texte) throw new Error('la langue du cours d’exemple n’a pas été trouvée');
  writeFileSync(manifeste, enFrancais);
  return dossier;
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
