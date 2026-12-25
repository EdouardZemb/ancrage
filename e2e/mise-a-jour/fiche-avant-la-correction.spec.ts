/*
 * La fiche remplie avant sa correction (lot F4, EdouardZemb/ancrage-donnees#176), de bout en bout,
 * au Pixel 7. Le serveur sert une copie du cours d'exemple, dont la fiche de l'Arbeitsblatt 2 est à
 * venir (`exemple-contenu/kueche/feuilles/blatt-02.yaml`). Un compte neuf la remplit hors ligne,
 * recharge, la retrouve et la rend. Puis le serveur s'arrête ; la copie de la fiche est réécrite en
 * fiche corrigée, sous les mêmes identifiants, avec des réponses inventées ; la même version
 * repart sur la même base. La fiche corrigée arrive : les saisies sont jugées, la fiche a son score
 * et son « Ergebnis ».
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`), sur son compte et sa base :
 * le lien du propriétaire ne sert qu'une fois.
 */
import { cpSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, type Page } from '@playwright/test';
import { TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { ouvrirOnglet } from '../aide-cours.js';
import { test } from '../aide-csp.js';
import { pageControlee, retourDuReseau } from '../aide-hors-ligne.js';
import { champsSousLeursLibelles, sansDefilementHorizontal } from '../aide-mise-en-page.js';
import { DOSSIER_DU_DEPOT, servirVersion, type VersionServie } from './aide-versions.js';
import { compteNeufSurHeute } from './compte-neuf.js';

test.use({ locale: 'de-DE' });

const t = TEXTES_COURS.de;
const TITRE = 'Arbeitsblatt 2 – Am Herd';
const FICHE = path.join('kueche', 'feuilles', 'blatt-02.yaml');

/** Copie le cours d'exemple dans `dossier`, et rend le dossier. */
function copieDeLExemple(dossier: string): string {
  cpSync(path.join(DOSSIER_DU_DEPOT, 'exemple-contenu'), dossier, { recursive: true });
  return dossier;
}

/**
 * La correction de la fiche, inventée, sous les mêmes identifiants : chaque élément de la copie
 * gagne sa réponse, et la fiche devient `feuille`. Chaque remplacement doit avoir lieu.
 */
function corriger(dossier: string): void {
  const fichier = path.join(dossier, FICHE);
  let texte = readFileSync(fichier, 'utf8');
  const remplacer = (avant: string, apres: string) => {
    if (!texte.includes(avant)) throw new Error(`absent de la fiche d'exemple : ${avant}`);
    texte = texte.replace(avant, apres);
  };
  remplacer('type: "feuille-a-venir"', 'type: "feuille"');
  remplacer(
    'titre: "Arbeitsblatt 2 – Am Herd"\n',
    'titre: "Arbeitsblatt 2 – Am Herd"\nstatut: "source"\n',
  );
  remplacer(
    'terme: "Bratpfanne"\n',
    'terme: "Bratpfanne"\n            cible: "Ein Spiegelei braten"\n',
  );
  remplacer(
    'terme: "Dampfkochtopf"\n',
    'terme: "Dampfkochtopf"\n            cible: "Gemüse schnell weich garen"\n',
  );
  remplacer(
    'terme: "Bratschaufel"\n',
    'terme: "Bratschaufel"\n            cible: "Rösti wenden"\n',
  );
  remplacer(/ {8}cibles:\n( {10}- ".*"\n){3}/.exec(texte)?.[0] ?? 'cibles introuvables', '');
  remplacer('terme: "Muskatnuss"\n', 'terme: "Muskatnuss"\n            categorie: "Gewürz"\n');
  remplacer('terme: "Hirse"\n', 'terme: "Hirse"\n            categorie: "Getreide"\n');
  remplacer(
    / {12}options:\n( {14}- ".*"\n){4}/.exec(texte)?.[0] ?? 'options introuvables',
    [
      '            reponse: "Mit einer Gabel"',
      '            distracteurs:',
      '              - "Mit dem Wallholz"',
      '              - "Mit dem Schwingbesen"',
      '              - "Mit dem Sieb"',
      '',
    ].join('\n'),
  );
  remplacer(
    'affirmation: "Heisses Öl löschst du mit Wasser."\n',
    'affirmation: "Heisses Öl löschst du mit Wasser."\n            vrai: false\n',
  );
  remplacer(
    'texte: "Mit dem ___ kocht das Wasser schneller."\n',
    'texte: "Mit dem ___ kocht das Wasser schneller."\n            reponses:\n              - "Deckel"\n',
  );
  remplacer(
    'fautif: "Pfanenstiel"\n',
    'fautif: "Pfanenstiel"\n            reponse: "Pfannenstiel"\n',
  );
  remplacer(
    'question: "Warum drehst du den Pfannenstiel nach innen?"\n',
    'question: "Warum drehst du den Pfannenstiel nach innen?"\n            reponse: "Damit niemand daran hängen bleibt."\n',
  );
  writeFileSync(fichier, texte);
}

/** La ligne de la fiche dans la liste d'« Arbeitsblätter ». */
function ligne(page: Page) {
  return page.locator('li.chap', { hasText: TITRE });
}

/**
 * Attend que `texte` soit rangé sur l'appareil. Rien ne le montre à l'écran : une page rechargée
 * dans les millisecondes qui suivent la frappe annule l'écriture, comme le ferait le navigateur
 * tué au même instant.
 */
async function saisieRangee(page: Page, texte: string): Promise<void> {
  const etat = () =>
    page.evaluate(
      () =>
        new Promise<string>((rendre, refuser) => {
          const ouverture = indexedDB.open('ancrage');
          ouverture.onerror = () => refuser(ouverture.error);
          ouverture.onsuccess = () => {
            const base = ouverture.result;
            const lecture = base.transaction('etat').objectStore('etat').getAll();
            lecture.onerror = () => refuser(lecture.error);
            lecture.onsuccess = () => {
              base.close();
              rendre(JSON.stringify(lecture.result));
            };
          };
        }),
    );
  await expect.poll(etat, { message: 'la saisie rangée' }).toContain(JSON.stringify(texte));
}

/** Les champs de la tâche affichée, listes ou textes, se lisent et se touchent sur le téléphone. */
async function champsLisibles(page: Page, libelles: string, champs: string): Promise<void> {
  const element = page.locator('.tache .element');
  await champsSousLeursLibelles(element, element.locator(libelles), element.locator(champs));
  await sansDefilementHorizontal(page);
}

async function weiter(page: Page): Promise<void> {
  await page.getByRole('button', { name: t.suivante, exact: true }).click();
}

let serveur: VersionServie | undefined;

test.afterEach(async () => {
  await serveur?.arreter();
  serveur = undefined;
});

test('une_fiche_remplie_hors_ligne_avant_sa_correction_est_jugee_a_son_arrivee', async ({
  page,
}) => {
  const exemple = copieDeLExemple(test.info().outputPath('exemple'));
  const base = test.info().outputPath('ancrage.sqlite');

  await test.step('1. un compte neuf voit la fiche à venir, hors ligne', async () => {
    serveur = await compteNeufSurHeute(page, base, { exemple });
    await pageControlee(page);
    await ouvrirOnglet(page, 'feuilles');
    await expect(ligne(page)).toContainText(t.feuilles_vor_der_korrektur);
    await page.context().setOffline(true);
  });

  await test.step('2. elle la remplit, sans correction ni réponse', async () => {
    await ligne(page).getByRole('button', { name: t.feuilles_ausfuellen }).click();
    await champsLisibles(page, 'label > span', 'select');
    await page.getByRole('combobox', { name: 'Bratpfanne' }).selectOption('Ein Spiegelei braten');
    await weiter(page);
    await page.getByRole('combobox', { name: 'Muskatnuss' }).selectOption('Gewürz');
    // On revient à l'étape commencée, puis on saute à la troisième : rien n'est perdu.
    await page.getByRole('button', { name: t.feuilles_vorherige, exact: true }).click();
    await expect(page.getByRole('combobox', { name: 'Bratpfanne' })).toHaveValue(
      'Ein Spiegelei braten',
    );
    await sansDefilementHorizontal(page);
    await page.getByRole('button', { name: /^Schritt 3 von/ }).click();
    await page.getByRole('button', { name: /Mit einer Gabel/ }).click();
    await weiter(page);
    await page.getByRole('button', { name: new RegExp(t.feuille_falsch) }).click();
    await weiter(page);
    await page
      .getByRole('group', { name: 'Lücke 1' })
      .getByRole('button', { name: /Deckel/ })
      .click();
    await weiter(page);
    await champsLisibles(page, '.enonce', 'input');
    await page.getByRole('textbox').fill('Pfannenstiel');
    await weiter(page);
    await champsLisibles(page, '.enonce', 'textarea');
    await page.getByRole('textbox').fill('Damit ihn niemand umstösst.');
    await saisieRangee(page, 'Damit ihn niemand umstösst.');
    await expect(page.getByRole('button', { name: /Prüfen/ })).toHaveCount(0);
  });

  await test.step('3. rechargée hors ligne, elle la retrouve, puis la rend', async () => {
    await page.reload();
    await ouvrirOnglet(page, 'feuilles');
    await ligne(page).getByRole('button', { name: t.feuilles_weiter_ausfuellen }).click();
    await expect(page.getByRole('combobox', { name: 'Bratpfanne' })).toHaveValue(
      'Ein Spiegelei braten',
    );
    for (let i = 0; i < 6; i += 1) await weiter(page);
    // La dernière saisie, sans « Weiter » avant le rechargement, est rangée elle aussi.
    await expect(page.getByRole('textbox')).toHaveValue('Damit ihn niemand umstösst.');
    await weiter(page);
    await page.getByRole('button', { name: t.feuilles_abgeben, exact: true }).click();
    await page.getByRole('button', { name: t.feuilles_abgeben_ja }).click();
    await expect(page.getByText(t.feuilles_abgegeben)).toBeVisible();
    await page.getByRole('button', { name: t.feuilles_zurueck }).click();
    await expect(ligne(page).getByRole('button', { name: t.feuilles_ansehen })).toBeVisible();
  });

  await test.step('4. la correction arrive : les saisies sont jugées', async () => {
    await serveur?.arreter();
    corriger(exemple);
    serveur = await servirVersion('a', base, exemple);
    await retourDuReseau(page);
    await page.reload();
    await ouvrirOnglet(page, 'feuilles');
    // Six éléments jugés justes sur dix ; la question ouverte attend l'auto-jugement.
    await expect(ligne(page)).toContainText('6/10 richtig');
    await expect(ligne(page)).not.toContainText(t.feuilles_vor_der_korrektur);
    await ligne(page).getByRole('button', { name: t.feuilles_ergebnis }).click();
    // Le résultat dit les verdicts du jugement, à la date de la saisie ; aucun n'est faux.
    await expect(page.getByText(/^Richtig · /)).toHaveCount(6);
    await expect(page.getByText(/^Falsch · /)).toHaveCount(0);
  });
});
