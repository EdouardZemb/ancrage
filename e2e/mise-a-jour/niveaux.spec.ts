/*
 * La carte qui grandit (lot N3), de bout en bout, dans « Heute ». Sur le cours d'exemple, un compte
 * dont le journal porte déjà des semaines de réponses inventées a deux notions solides : l'une attend
 * une explication, l'autre un cas à trancher. Réseau coupé, il tranche le cas et monte, manque
 * l'explication et descend ; ses réponses partent au retour du réseau, avec leur niveau.
 *
 * Puis la place, en allemand et en français, à 360 × 640 : une question longue comme celles d'un vrai
 * cours et quatre points de deux lignes.
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`), sur ses comptes et ses bases.
 */
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, type Page } from '@playwright/test';
import Database from 'better-sqlite3';
import { formater, TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { creerIdEvenement } from '../../src/domaine/journal/evenement.js';
import type { NiveauHaut } from '../../src/domaine/niveaux.js';
import { TAILLE_DE_SEANCE } from '../../src/domaine/seances/heute.js';
import { repondreALaTete } from '../aide-cours.js';
import { test } from '../aide-csp.js';
import { pageControlee, retourDuReseau } from '../aide-hors-ligne.js';
import { barreDeReponseAuBas } from '../aide-mise-en-page.js';
import { DOSSIER_DU_DEPOT, type VersionServie } from './aide-versions.js';
import { compteNeufSurHeute, exempleRetouche } from './compte-neuf.js';

type Langue = 'de' | 'fr';

const COURS = 'kueche';
const SCHMOREN = 'jhv7tnjb';
const DUENSTEN = 'jdd4axcc';
const POURQUOI = 'Warum wird ein zähes Stück Fleisch beim Schmoren zart?';
const CAS = 'Die Rüebli schwimmen in sprudelndem Wasser. Dünstest du sie?';

/** Inventées, longues comme les plus longues d'un vrai cours. */
const QUESTION_LONGUE =
  'Ausgedacht: Du kochst für zwanzig Gäste, der Ofen fällt aus, und es gibt nur eine Pfanne ohne ' +
  'Deckel. Das Fleisch ist zäh. Wie wird es bis am Abend zart?';
const POINTS_LONGS = [
  'zuerst alles portionenweise kräftig anbraten, nicht zu eng',
  'dann etwas Flüssigkeit zugeben und den Satz gut lösen',
  'die Pfanne mit einem Blech oder mit Alufolie schliessen',
  'bei ganz kleiner Hitze lange garen und selten umrühren',
];

const JOUR_MS = 24 * 60 * 60 * 1000;
/** Les rendez-vous de Leitner d'une notion toujours sue, puis ceux de ses niveaux, en jours. */
const RENDEZ_VOUS = [0, 1, 3, 7];
const PREMIER_CAS = 15;
const PREMIERE_EXPLICATION = 31;

interface Passee {
  unite: string;
  jour: number;
  niveau?: NiveauHaut;
}

/** Range au serveur des réponses justes d'il y a deux mois : la page les reçoit au rechargement. */
function rangerDesReponsesPassees(base: string, passees: readonly Passee[]): void {
  const cours = /^id: "(\w+)"/m.exec(
    readFileSync(path.join(DOSSIER_DU_DEPOT, 'exemple-contenu', COURS, 'cours.yaml'), 'utf8'),
  )?.[1];
  const ouverte = new Database(base);
  const { id: personne } = ouverte.prepare('SELECT id FROM personne').get() as { id: string };
  const ranger = ouverte.prepare(
    `INSERT INTO evenement (id, personne, cours, numero, unite, type, resultat, repondu_a, appareil, v, recu_a)
     VALUES (?, ?, ?, ?, ?, 'reponse', ?, ?, 'e2e', 1, ?)`,
  );
  const depart = Date.now() - 60 * JOUR_MS;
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

const solide = (unite: string): Passee[] => RENDEZ_VOUS.map((jour) => ({ unite, jour }));

/**
 * Une seule carte neuve, le moins que le format admette. Mêlées à quinze neuves, dont les fausses
 * reviennent, les notions dues arrivaient parfois après la vingtième réponse.
 */
const UNE_SEULE_NEUVE = [
  'cours.yaml',
  'nouvelles_par_seance: 15',
  'nouvelles_par_seance: 1',
] as const;

/** Le cours d'exemple dans `langue`, la situation neuve de « schmoren » allongée. */
function exempleAuxPointsLongs(dossier: string, langue: Langue): string {
  return exempleRetouche(dossier, [
    [
      'cartes/03-zubereitung.yaml',
      /question: "Du hast nur eine Pfanne[^"]*"\n {8}points:\n(?: {10}- "[^"]*"\n)+/,
      `question: "${QUESTION_LONGUE}"\n        points:\n${POINTS_LONGS.map((p) => `          - "${p}"\n`).join('')}`,
    ],
    UNE_SEULE_NEUVE,
    ['cours.yaml', 'langue: "de"', `langue: "${langue}"`],
  ]);
}

/**
 * Répond à la carte neuve, puis attend qu'elle ait quitté l'écran : la réponse s'écrit avant que la
 * suivante vienne, et un énoncé lu entre les deux est encore celui d'avant.
 */
async function passerLaNeuve(page: Page, langue: Langue): Promise<void> {
  const enonce = page.locator('.cours .card .front');
  const avant = (await enonce.textContent()) ?? '';
  await repondreALaTete(page, TEXTES_COURS[langue]);
  await expect(enonce).not.toHaveText(avant);
}

/** Répond à la séance jusqu'à ce que `question` vienne en tête. */
async function jusquA(page: Page, langue: Langue, question: string): Promise<void> {
  const enonce = page.locator('.cours .card .front');
  for (let rang = 0; rang < TAILLE_DE_SEANCE; rang++) {
    await expect(enonce).toBeVisible();
    if ((await enonce.textContent()) === question) return;
    await passerLaNeuve(page, langue);
  }
  throw new Error(`« ${question} » n’est pas venue`);
}

let serveur: VersionServie | undefined;

test.afterEach(async () => {
  await serveur?.arreter();
  serveur = undefined;
});

test.describe('les niveaux du cours d’exemple', () => {
  test.use({ locale: 'de-DE' });

  test('un_cas_tranche_monte_une_explication_manquee_descend_sans_reseau', async ({
    page,
    context,
  }) => {
    test.setTimeout(60_000);
    const t = TEXTES_COURS.de;
    const base = test.info().outputPath('ancrage.sqlite');
    serveur = await compteNeufSurHeute(page, base, {
      exemple: exempleRetouche(test.info().outputPath('exemple'), [UNE_SEULE_NEUVE]),
    });
    rangerDesReponsesPassees(base, [
      ...solide(DUENSTEN),
      ...solide(SCHMOREN),
      { unite: SCHMOREN, jour: PREMIER_CAS, niveau: 'discerner' },
    ]);
    await page.reload();
    await pageControlee(page);
    const cours = page.locator('.cours');
    const bouton = (nom: string) => cours.getByRole('button', { name: nom, exact: true });
    const enonce = cours.locator('.card .front');
    // Les deux notions sont dues : la page a reçu le journal.
    await expect(cours.locator('.progressline')).toContainText('2 ');
    await context.setOffline(true);

    const faites = new Set<string>();
    for (let rang = 0; rang < TAILLE_DE_SEANCE && faites.size < 2; rang++) {
      await expect(enonce).toBeVisible();
      const question = (await enonce.textContent()) ?? '';
      if (question === CAS) {
        await expect(cours.locator('.card .kind')).toContainText(t.niveau_discerner);
        await bouton(t.cartes_retourner).tap();
        await bouton(t.cartes_su).tap();
        await expect(enonce).not.toHaveText(CAS);
        faites.add(question);
      } else if (question === POURQUOI) {
        // Au clavier : Entrée, tenue après avoir retourné la carte, ne range pas une réponse vide.
        // La carte écoute ses touches juste après s'être dessinée : une frappe trop tôt se refait.
        await expect(async () => {
          for (let frappe = 0; frappe < 4; frappe++) await page.keyboard.down('Enter');
          await page.keyboard.up('Enter');
          await expect(cours.getByRole('checkbox').first()).toBeFocused({ timeout: 500 });
        }).toPass({ timeout: 5_000 });
        await page.keyboard.press('Space');
        await expect(cours.getByRole('checkbox', { checked: true })).toHaveCount(1);
        await expect(cours.locator('.compte')).toHaveText(
          formater(t.niveau_compte_pas_su, { n: 1, total: 2 }),
        );
        await page.keyboard.press('Enter');
        // La halte relit la question et ses points, puis la séance reprend.
        await expect(cours.locator('.card.halte')).toContainText(POURQUOI);
        await expect(cours.locator('.card.halte').getByRole('listitem')).toHaveCount(2);
        await bouton(t.descente_weiter).tap();
        faites.add(question);
      } else {
        await passerLaNeuve(page, 'de');
      }
    }
    expect([...faites].sort()).toEqual([CAS, POURQUOI].sort());

    await bouton(t.heute_arreter).tap();
    await expect(cours.getByText(t.niveau_montee_1)).toBeVisible();
    await expect(cours.locator('ul.rebelles')).toContainText(POURQUOI);

    const envoi = page.waitForRequest(
      (requete) => requete.method() === 'POST' && requete.url().endsWith('/journal'),
    );
    await retourDuReseau(page);
    const { evenements } = (await envoi).postDataJSON() as {
      evenements: { unite: string; resultat: object }[];
    };
    const de = (id: string) =>
      evenements.filter(({ unite }) => unite === id).map(({ resultat }) => resultat);
    expect(de(DUENSTEN)).toEqual([{ juste: true, mode: 'retournee', niveau: 'discerner' }]);
    expect(de(SCHMOREN)).toEqual([{ juste: false, mode: 'montree', niveau: 'expliquer' }]);
  });
});

for (const [langue, locale] of [
  ['de', 'de-DE'],
  ['fr', 'fr-FR'],
] as const) {
  test.describe(`la place, en ${langue}`, () => {
    test.use({ locale });

    test(`les_points_se_cochent_sur_un_petit_ecran_en_${langue}`, async ({ page }) => {
      const t = TEXTES_COURS[langue];
      const base = test.info().outputPath('ancrage.sqlite');
      serveur = await compteNeufSurHeute(page, base, {
        langue,
        exemple: exempleAuxPointsLongs(test.info().outputPath('exemple'), langue),
      });
      rangerDesReponsesPassees(base, [
        ...solide(SCHMOREN),
        { unite: SCHMOREN, jour: PREMIER_CAS, niveau: 'discerner' },
        { unite: SCHMOREN, jour: PREMIERE_EXPLICATION, niveau: 'expliquer' },
      ]);
      await page.setViewportSize({ width: 360, height: 640 });
      await page.reload();
      await expect(page.locator('.cours .progressline')).toContainText('1 ');
      await jusquA(page, langue, QUESTION_LONGUE);
      await page.screenshot({ path: test.info().outputPath('question.png') });
      await page.getByRole('button', { name: t.cartes_retourner, exact: true }).tap();

      const { haut } = await barreDeReponseAuBas(page, [t.niveau_continuer]);
      const points = page.locator('.points label');
      await expect(points).toHaveText(POINTS_LONGS);
      const mesure = await page.evaluate(() => {
        const boite = (selecteur: string) =>
          [...document.querySelectorAll(selecteur)].map((e) => {
            const { top, bottom } = e.getBoundingClientRect();
            return { haut: top, bas: bottom };
          });
        return {
          defilement: window.scrollY,
          points: boite('.points label'),
          compte: boite('.compte')[0],
          carte: boite('.card')[0],
        };
      });
      test.info().annotations.push({
        type: `les points à 360 × 640, en ${langue}`,
        description: JSON.stringify({ haut, ...mesure }),
      });
      await page.screenshot({ path: test.info().outputPath('points.png') });
      for (const place of mesure.points) {
        expect(place.bas - place.haut, 'hauteur d’un point').toBeGreaterThanOrEqual(44);
      }
      expect(mesure.carte?.haut, 'haut de la question').toBeGreaterThanOrEqual(0);
      expect(mesure.compte?.bas, 'bas du compte').toBeLessThanOrEqual(haut);
      await points.nth(0).tap();
      await expect(page.locator('.compte')).toHaveText(
        formater(t.niveau_compte_pas_su, { n: 1, total: 4 }),
      );
    });
  });
}
