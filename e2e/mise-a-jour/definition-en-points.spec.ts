/*
 * Une définition en points (lot N6), de bout en bout, sur la carte « rüsten » du cours d'exemple. Réseau
 * coupé : un double toucher la retourne sans rien cocher, les indispensables cochés la valident, un point
 * à ne pas dire l'invalide et dit pourquoi ; seul le jugement entre au journal. Puis au clavier seul, la
 * touche Espace tenue.
 *
 * Puis la place, sur chaque écran de mesure : dix points de plusieurs lignes,
 * le verdict et son bouton toujours à l'écran.
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`), sur ses comptes et ses bases.
 */
import { expect, type Page } from '@playwright/test';
import { formater, TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { test } from '../aide-csp.js';
import { couperLeReseauSurLeCours, pageControlee } from '../aide-hors-ligne.js';
import { barreDeReponseAuBas } from '../aide-mise-en-page.js';
import type { VersionServie } from './aide-versions.js';
import { compteNeufSurHeute, exempleRetouche, pourChaqueEcran } from './compte-neuf.js';
import { journalEnvoye } from './reponses-passees.js';

type Langue = 'de' | 'fr';

const bouton = (page: Page, nom: string) => page.getByRole('button', { name: nom, exact: true });

const RUESTEN = 'hvxcj27n';
const LONG =
  'mit einem Ausgedachteküchengerätebeschreibungszusatzwort, das auf einem kleinen Telefon mehrere Zeilen braucht';

/** Autant de points que le format en admet, longs. */
const exempleAuxDixPoints = (dossier: string): string =>
  exempleRetouche(dossier, [
    [
      'cartes/03-zubereitung.yaml',
      /^ {4}definition:\n(?: {6}.*\n)+/m,
      [
        '    definition:',
        '      indispensables:',
        ...['eins', 'zwei', 'drei', 'vier'].map((n) => `        - "nötig ${n}, ${LONG}"`),
        '      en_plus:',
        ...['eins', 'zwei', 'drei'].map((n) => `        - "dazu ${n}, ${LONG}"`),
        '      a_ne_pas_dire:',
        ...['eins', 'zwei', 'drei'].flatMap((n) => [
          `        - texte: "falsch ${n}, ${LONG}"`,
          `          pourquoi: "Grund ${n}, ${LONG}"`,
        ]),
        '',
      ].join('\n'),
    ],
  ]);

let serveur: VersionServie | undefined;

test.afterEach(async () => {
  await serveur?.arreter();
  serveur = undefined;
});

// L'onglet des cartes a sa propre case, la saisie.
const cochees = (page: Page) => page.locator('.points').getByRole('checkbox', { checked: true });

/** Pose la carte « rüsten » par la recherche, sans la retourner. */
async function poserLaCarte(page: Page, langue: Langue): Promise<void> {
  await page.locator('#onglet-recherche').tap();
  await page.getByRole('searchbox').fill('rüsten');
  await page.waitForTimeout(450);
  await bouton(page, TEXTES_COURS[langue].apercu_lernen).first().tap();
  await expect(page.locator('.card .front')).toHaveText('rüsten');
}

test.describe('la définition en points du cours d’exemple', () => {
  test.use({ locale: 'de-DE' });
  const t = TEXTES_COURS.de;

  test('les_indispensables_coches_valident_la_carte_sans_reseau', async ({ page }) => {
    serveur = await compteNeufSurHeute(page, test.info().outputPath('ancrage.sqlite'));
    await pageControlee(page);
    await couperLeReseauSurLeCours(page);
    await poserLaCarte(page, 'de');
    const verdict = page.locator('.compte');
    const point = (nom: string) => page.getByRole('checkbox', { name: nom });

    // Le second toucher d'un double toucher, aussitôt, tombe sur un point.
    await bouton(page, t.cartes_retourner).tap();
    const premier = await page.locator('.points label').first().boundingBox();
    if (premier === null) throw new Error('un point n’a pas de place');
    await page.touchscreen.tap(premier.x + 40, premier.y + premier.height / 2);
    await expect(verdict).toHaveText(formater(t.definition_manque_n, { n: 3 }));
    await expect(cochees(page)).toHaveCount(0);
    await page.waitForTimeout(450);

    await point('das Gemüse waschen').tap();
    await point('es schälen').tap();
    await expect(verdict).toHaveText(t.definition_manque_1);
    await point('es klein schneiden').tap();
    await expect(verdict).toHaveText(t.definition_su);
    const pourquoi = page.getByText('Das Rüsten endet, wo das Kochen beginnt.');
    await expect(pourquoi).toHaveCount(0);
    await point('das Gemüse garen').tap();
    await expect(pourquoi).toBeVisible();
    await expect(verdict).toHaveText(t.definition_faux);
    await page.screenshot({ path: test.info().outputPath('points.png'), fullPage: true });
    await point('das Gemüse garen').tap();
    await expect(verdict).toHaveText(t.definition_su);
    await bouton(page, t.niveau_continuer).tap();
    await expect(page.locator('.card .front')).not.toHaveText('rüsten');

    const reponses = await journalEnvoye(page);
    expect(reponses.map(({ unite, resultat }) => [unite, resultat])).toEqual([
      [RUESTEN, { juste: true, mode: 'retournee' }],
    ]);
  });

  test('au_clavier_espace_tenue_ne_coche_rien_et_entree_juge', async ({ page }) => {
    serveur = await compteNeufSurHeute(page, test.info().outputPath('ancrage.sqlite'));
    await pageControlee(page);
    await couperLeReseauSurLeCours(page);
    await poserLaCarte(page, 'de');
    const premier = page.locator('.points').getByRole('checkbox').first();
    // La carte écoute ses touches juste après s'être dessinée : une frappe trop tôt se refait.
    await expect(async () => {
      await page.keyboard.up('Space');
      await page.keyboard.down('Space');
      await expect(premier).toBeFocused({ timeout: 500 });
    }).toPass({ timeout: 5_000 });
    for (let frappe = 0; frappe < 4; frappe++) await page.keyboard.down('Space');
    await page.keyboard.up('Space');
    await expect(cochees(page)).toHaveCount(0);

    await page.keyboard.press('Space');
    await expect(premier).toBeChecked();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Space');
    await expect(cochees(page)).toHaveCount(2);
    await expect(page.locator('.compte')).toHaveText(t.definition_manque_1);
    // Entrée, tenue, range cette réponse et pas la suivante.
    for (let frappe = 0; frappe < 8; frappe++) {
      await page.keyboard.down('Enter');
      await page.waitForTimeout(40);
    }
    await page.keyboard.up('Enter');
    await expect(page.locator('.points')).toHaveCount(0);

    const reponses = await journalEnvoye(page);
    expect(reponses.map(({ unite, resultat }) => [unite, resultat])).toEqual([
      [RUESTEN, { juste: false, mode: 'retournee' }],
    ]);
  });
});

pourChaqueEcran((compteNeuf, ecran) => {
  test(`dix_points_longs_gardent_le_verdict_a_l_ecran_${ecran.nom}`, async ({ page }) => {
    const t = TEXTES_COURS[ecran.langue];
    await compteNeuf(page, { exemple: exempleAuxDixPoints(test.info().outputPath('exemple')) });
    await poserLaCarte(page, ecran.langue);
    await bouton(page, t.cartes_retourner).tap();
    await expect(page.locator('.points label')).toHaveCount(10);
    await page.waitForTimeout(450);
    // Un faux point coché : la phrase la plus longue du verdict, et sa raison.
    await page.getByRole('checkbox', { name: /^falsch eins/ }).tap();
    await expect(page.locator('.pourquoi p')).toHaveCount(1);
    const verdict = page.locator('.compte');
    await expect(verdict).toHaveText(formater(t.definition_manque_et_faux_n, { n: 4 }));

    for (const [lieu, y] of [
      ['haut', 0],
      ['bas', 100_000],
    ] as const) {
      await page.evaluate((haut) => window.scrollTo(0, haut), y);
      await barreDeReponseAuBas(page, [t.niveau_continuer]);
      await expect(verdict).toBeInViewport({ ratio: 1 });
      await page.screenshot({ path: test.info().outputPath(`${lieu}.png`) });
    }
    const barre = await page.locator('.barre-reponse').boundingBox();
    const dernier = await page.locator('.points label').last().boundingBox();
    if (barre === null || dernier === null)
      throw new Error('la barre ou un point n’a pas de place');
    expect(dernier.y + dernier.height, 'bas du dernier point').toBeLessThanOrEqual(barre.y);
    for (const label of await page.locator('.points label').all()) {
      expect((await label.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    }
  });
});
