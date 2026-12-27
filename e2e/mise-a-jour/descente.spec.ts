/*
 * La descente vers les notions qu'une carte suppose (lot N2), de bout en bout, dans l'onglet des
 * cartes. Sur le cours d'exemple, dont une carte du troisième chapitre porte une chaîne de deux crans
 * (« schmoren », « dünsten », « Kochtopf »), un compte neuf la manque réseau coupé, descend jusqu'en
 * bas, remonte, et ses réponses partent au retour du réseau.
 *
 * Puis la place, en allemand et en français, à 360 × 640 : une halte de la longueur du vrai contenu,
 * une réponse inventée de 190 caractères et trois termes longs, tient au-dessus de la barre sans
 * défiler.
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`), sur ses comptes et ses bases :
 * le lien du propriétaire ne sert qu'une fois.
 */
import { cpSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, type Page } from '@playwright/test';
import { formater, TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { TAILLE_DE_SEANCE } from '../../src/domaine/seances/heute.js';
import { ouvrirOnglet, repondreALaTete } from '../aide-cours.js';
import { test } from '../aide-csp.js';
import { pageControlee, retourDuReseau } from '../aide-hors-ligne.js';
import { barreDeReponseAuBas } from '../aide-mise-en-page.js';
import { DOSSIER_DU_DEPOT, type VersionServie } from './aide-versions.js';
import { compteNeufSurHeute } from './compte-neuf.js';

type Langue = 'de' | 'fr';

const TROISIEME_CHAPITRE = 'cntctqb2';
const CARTES_DU_CHAPITRE = 8;
const DEPART = 'schmoren';
/** Assez long pour que « Zurück zu … » prenne deux lignes sur un petit écran. */
const DEPART_LONG = 'schmoren im Topf mit Deckel';

/** Une réponse inventée, longue comme les plus longues d'un vrai cours : 190 caractères. */
const REPONSE_LONGUE =
  'Ausgedachte lange Antwort: zuerst kräftig anbraten, dann mit wenig Flüssigkeit im geschlossenen ' +
  'Topf langsam garen, bis alles weich ist, und am Schluss die Sauce kurz einkochen und abschmecken.';
const TERMES_LONGS = {
  Bratpfanne: 'Ausgedachte flache Pfanne mit langem Stiel, dickem Boden und hohem Rand',
  Kochtopf: 'Ausgedachter hoher Topf mit zwei Griffen, schwerem Deckel und Messskala',
  dünsten: 'ausgedachtes langsames Garen im eigenen Saft bei ganz kleiner Hitze',
};

/** Le cours d'exemple dans `langue`, sa carte de départ et ses trois notions allongées. */
function exempleAuxTextesLongs(dossier: string, langue: Langue): string {
  cpSync(path.join(DOSSIER_DU_DEPOT, 'exemple-contenu'), dossier, { recursive: true });
  const remplacer = (fichier: string, avant: string, apres: string) => {
    const chemin = path.join(dossier, 'kueche', fichier);
    const texte = readFileSync(chemin, 'utf8');
    if (!texte.includes(avant)) throw new Error(`« ${avant} » n’est pas dans ${fichier}`);
    writeFileSync(chemin, texte.replace(avant, apres));
  };
  const recto = (fichier: string, terme: keyof typeof TERMES_LONGS) =>
    remplacer(fichier, `recto: "${terme}"`, `recto: "${TERMES_LONGS[terme]}"`);
  recto('cartes/01-geraete.yaml', 'Bratpfanne');
  recto('cartes/01-geraete.yaml', 'Kochtopf');
  recto('cartes/03-zubereitung.yaml', 'dünsten');
  remplacer(
    'cartes/03-zubereitung.yaml',
    'verso: "kräftig anbraten und dann zugedeckt garen"\n    emploie: ["q14fsvzw", "jdd4axcc"]',
    `verso: "${REPONSE_LONGUE}"\n    emploie: ["q14fsvzw", "jdd4axcc", "p2e39sd4"]`,
  );
  // Le premier cran propose trois notions, lui aussi, et son bouton nomme un départ plus long.
  remplacer(
    'cartes/03-zubereitung.yaml',
    'emploie: ["p2e39sd4"]',
    'emploie: ["p2e39sd4", "q14fsvzw", "y41mw8q0"]',
  );
  remplacer('cartes/03-zubereitung.yaml', `recto: "${DEPART}"`, `recto: "${DEPART_LONG}"`);
  remplacer('cours.yaml', 'langue: "de"', `langue: "${langue}"`);
  return dossier;
}

/** L'onglet des cartes sur le troisième chapitre, puis des cartes sues jusqu'à celle de départ. */
async function manquerLaCarteDeDepart(page: Page, langue: Langue, depart: string): Promise<void> {
  const t = TEXTES_COURS[langue];
  await ouvrirOnglet(page, 'cartes');
  await page.getByLabel(t.choix_chapitre, { exact: true }).selectOption(TROISIEME_CHAPITRE);
  await page.getByLabel(t.choix_sens, { exact: true }).selectOption('direct');
  const carte = page.getByRole('button', { name: t.cartes_retourner, exact: true });
  for (let rang = 0; rang < CARTES_DU_CHAPITRE; rang++) {
    // Une série de cartes neuves peut finir avant que la carte ne vienne : la suivante la porte.
    const fin = page.getByRole('button', { name: t.cartes_plus, exact: true });
    await expect(carte.or(fin)).toBeVisible();
    if (await fin.isVisible()) await fin.tap();
    const trouvee = (await carte.locator('.front').textContent()) === depart;
    await carte.tap();
    const reponse = trouvee ? t.cartes_pas_su : t.cartes_su;
    await page.getByRole('button', { name: reponse, exact: true }).tap();
    if (trouvee) return;
  }
  throw new Error(`« ${depart} » n’est pas venue`);
}

/** La halte aux textes longs : ses trois notions au-dessus de la barre, sans que la page défile. */
async function laHalteTient(
  page: Page,
  langue: Langue,
  onglet: string,
  bouton: string,
  termes: readonly string[] = Object.values(TERMES_LONGS),
): Promise<void> {
  const t = TEXTES_COURS[langue];
  const { haut } = await barreDeReponseAuBas(page, [bouton]);
  const notions = page.getByRole('list', { name: t.descente_titre }).getByRole('button');
  await expect(notions).toHaveCount(3);
  // Leur ordre dépend de ce que la série a déjà fait répondre.
  expect((await notions.allTextContents()).sort()).toEqual([...termes].sort());
  expect(REPONSE_LONGUE.length, 'la réponse longue').toBeGreaterThanOrEqual(190);
  const boites = await notions.evaluateAll((boutons) =>
    boutons.map((bouton) => {
      const { top, bottom } = bouton.getBoundingClientRect();
      return { haut: top, bas: bottom };
    }),
  );
  const defilement = await page.evaluate(() => window.scrollY);
  const carte = await page.locator('.card.halte').boundingBox();
  test.info().annotations.push({
    type: `la halte de ${onglet} à 360 × 640, en ${langue}`,
    description: JSON.stringify({ haut, defilement, carte, boites }),
  });
  await page.screenshot({ path: test.info().outputPath(`halte-${onglet}.png`) });
  expect(defilement, 'la page n’a pas défilé').toBe(0);
  expect(boites.at(-1)?.bas, 'bas de la dernière notion').toBeLessThanOrEqual(haut);
  for (const boite of boites) {
    expect(boite.bas - boite.haut, 'hauteur d’une notion').toBeGreaterThanOrEqual(44);
  }
}

let serveur: VersionServie | undefined;

test.afterEach(async () => {
  await serveur?.arreter();
  serveur = undefined;
});

test.describe('la chaîne du cours d’exemple', () => {
  test.use({ locale: 'de-DE' });

  test('une_carte_manquee_descend_de_deux_crans_et_remonte_sans_reseau', async ({
    page,
    context,
  }) => {
    test.setTimeout(60_000);
    const t = TEXTES_COURS.de;
    serveur = await compteNeufSurHeute(page, test.info().outputPath('ancrage.sqlite'));
    await pageControlee(page);
    const cours = page.locator('.cours');
    const bouton = (nom: string) => cours.getByRole('button', { name: nom, exact: true });
    const enonce = cours.locator('.card .front');
    const halte = cours.locator('.card.halte');
    const notions = cours.getByRole('list', { name: t.descente_titre }).getByRole('button');
    await expect(cours).toBeVisible();
    await context.setOffline(true);

    await manquerLaCarteDeDepart(page, 'de', DEPART);
    await expect(halte.locator('.back')).toHaveText('kräftig anbraten und dann zugedeckt garen');
    await expect(notions).toHaveText(['Bratpfanne', 'dünsten']);
    await expect(bouton(t.descente_weiter)).toBeFocused();

    await test.step('un cran plus bas, puis deux', async () => {
      await bouton('dünsten').tap();
      await expect(enonce).toHaveText('dünsten');
      await bouton(t.cartes_retourner).tap();
      await bouton(t.cartes_pas_su).tap();
      await expect(halte).toContainText('in wenig Brühe sanft garen');
      await expect(notions).toHaveText(['Kochtopf']);
      await bouton('Kochtopf').tap();
      await expect(cours.getByText(t.descente_cran_2)).toBeVisible();
      await bouton(t.cartes_retourner).tap();
      await bouton(t.cartes_su).tap();
    });

    await test.step('la remontée, puis la série reprend', async () => {
      // Plus rien à proposer à ce cran : il ne reste que le retour.
      await expect(halte).toContainText('dünsten');
      await expect(notions).toHaveCount(0);
      await bouton(formater(t.descente_zurueck, { carte: DEPART })).tap();
      await expect(halte).toContainText(DEPART);
      await expect(notions).toHaveText(['Bratpfanne']);
      await bouton(t.descente_weiter).tap();
      await expect(halte).toHaveCount(0);
      await expect(bouton(t.cartes_retourner)).toBeVisible();
    });

    await test.step('les réponses partent au retour du réseau, dans leur ordre', async () => {
      const envoi = page.waitForRequest(
        (requete) => requete.method() === 'POST' && requete.url().endsWith('/journal'),
      );
      await retourDuReseau(page);
      const { evenements } = (await envoi).postDataJSON() as {
        evenements: { unite: string; resultat: { juste: boolean; mode: string } }[];
      };
      expect(evenements.slice(-3).map(({ unite, resultat }) => ({ unite, ...resultat }))).toEqual([
        { unite: 'jhv7tnjb', juste: false, mode: 'retournee' },
        { unite: 'jdd4axcc', juste: false, mode: 'retournee' },
        { unite: 'p2e39sd4', juste: true, mode: 'retournee' },
      ]);
    });
  });
});

for (const langue of ['de', 'fr'] as const) {
  const t = TEXTES_COURS[langue];

  test.describe(`la place, en ${langue}`, () => {
    test.use({ locale: langue === 'de' ? 'de-DE' : 'fr-FR' });

    test(`la_halte_tient_sans_defiler_en_${langue}`, async ({ page }) => {
      serveur = await compteNeufSurHeute(page, test.info().outputPath('ancrage.sqlite'), {
        langue,
        exemple: exempleAuxTextesLongs(test.info().outputPath('exemple'), langue),
      });
      await page.setViewportSize({ width: 360, height: 640 });
      await manquerLaCarteDeDepart(page, langue, DEPART_LONG);

      await laHalteTient(page, langue, 'cartes', t.descente_weiter);

      // La carte manquée est due : « Heute » la pose, sous une ligne du jour plus haute que celle des
      // cartes, et la halte y tient de même.
      await page.getByRole('button', { name: t.descente_weiter, exact: true }).tap();
      await ouvrirOnglet(page, 'heute');
      const enonce = page.locator('.cours .card .front');
      for (let rang = 0; rang < TAILLE_DE_SEANCE; rang++) {
        await expect(enonce).toBeVisible();
        if ((await enonce.textContent()) === DEPART_LONG) break;
        await repondreALaTete(page, t);
      }
      await expect(enonce).toHaveText(DEPART_LONG);
      await page.getByRole('button', { name: t.cartes_retourner, exact: true }).tap();
      await page.getByRole('button', { name: t.cartes_pas_su, exact: true }).tap();
      await laHalteTient(page, langue, 'heute', t.descente_weiter);

      // Le premier cran, dont le bouton nomme la carte de départ, sur deux lignes.
      await page.getByRole('button', { name: TERMES_LONGS.dünsten, exact: true }).tap();
      await page.getByRole('button', { name: t.cartes_retourner, exact: true }).tap();
      await page.getByRole('button', { name: t.cartes_pas_su, exact: true }).tap();
      const retour = formater(t.descente_zurueck, { carte: DEPART_LONG });
      await laHalteTient(page, langue, 'cran', retour, [
        TERMES_LONGS.Kochtopf,
        TERMES_LONGS.Bratpfanne,
        'Sieb',
      ]);
    });
  });
}
