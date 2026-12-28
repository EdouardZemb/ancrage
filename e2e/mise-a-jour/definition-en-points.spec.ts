/*
 * Une définition en points (lot N6), de bout en bout, sur la carte « rüsten » du cours d'exemple. Réseau
 * coupé : un double toucher la retourne sans rien cocher, les indispensables cochés la valident, un point
 * à ne pas dire l'invalide et dit pourquoi ; seul le jugement entre au journal. Puis au clavier seul, la
 * touche Espace tenue.
 *
 * Puis la place, en allemand et en français, à 360 × 640 et 320 × 568 : dix points de plusieurs lignes,
 * le verdict et son bouton toujours à l'écran.
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`), sur ses comptes et ses bases.
 */
import { expect, type Page } from '@playwright/test';
import { formater, TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { test } from '../aide-csp.js';
import { pageControlee } from '../aide-hors-ligne.js';
import { barreDeReponseAuBas } from '../aide-mise-en-page.js';
import type { VersionServie } from './aide-versions.js';
import { compteNeufSurHeute, exempleRetouche } from './compte-neuf.js';
import { journalEnvoye } from './reponses-passees.js';

type Langue = 'de' | 'fr';

const RUESTEN = 'hvxcj27n';
const LONG =
  'mit einem ausgedachten langen Zusatz, der auf einem kleinen Telefon mehrere Zeilen braucht';

/** Autant de points que le format en admet, longs, la langue du cours passée à `langue`. */
const exempleAuxDixPoints = (dossier: string, langue: Langue): string =>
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
    ['cours.yaml', 'langue: "de"', `langue: "${langue}"`],
  ]);

let serveur: VersionServie | undefined;

test.afterEach(async () => {
  await serveur?.arreter();
  serveur = undefined;
});

const bouton = (page: Page, nom: string) => page.getByRole('button', { name: nom, exact: true });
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

  test('les_indispensables_coches_valident_la_carte_sans_reseau', async ({ page, context }) => {
    serveur = await compteNeufSurHeute(page, test.info().outputPath('ancrage.sqlite'));
    await pageControlee(page);
    await context.setOffline(true);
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

  test('au_clavier_espace_tenue_ne_coche_rien_et_entree_juge', async ({ page, context }) => {
    serveur = await compteNeufSurHeute(page, test.info().outputPath('ancrage.sqlite'));
    await pageControlee(page);
    await context.setOffline(true);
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
    await page.keyboard.press('Enter');
    await expect(page.locator('.points')).toHaveCount(0);

    const reponses = await journalEnvoye(page);
    expect(reponses.map(({ unite, resultat }) => [unite, resultat])).toEqual([
      [RUESTEN, { juste: false, mode: 'retournee' }],
    ]);
  });
});

for (const langue of ['de', 'fr'] as const) {
  test.describe(`la place, en ${langue}`, () => {
    test.use({ locale: langue === 'de' ? 'de-DE' : 'fr-FR' });

    test(`dix_points_longs_gardent_le_verdict_a_l_ecran_en_${langue}`, async ({ page }) => {
      const t = TEXTES_COURS[langue];
      await page.setViewportSize({ width: 360, height: 640 });
      serveur = await compteNeufSurHeute(page, test.info().outputPath('ancrage.sqlite'), {
        langue,
        exemple: exempleAuxDixPoints(test.info().outputPath('exemple'), langue),
      });
      await poserLaCarte(page, langue);
      await bouton(page, t.cartes_retourner).tap();
      await expect(page.locator('.points label')).toHaveCount(10);
      await page.waitForTimeout(450);
      await page.screenshot({ path: test.info().outputPath('haut.png') });
      // Un faux point coché : la phrase la plus longue du verdict, et sa raison.
      await page.getByRole('checkbox', { name: /^falsch eins/ }).tap();
      await expect(page.locator('.pourquoi p')).toHaveCount(1);
      const verdict = page.locator('.compte');
      await expect(verdict).toHaveText(formater(t.definition_manque_et_faux_n, { n: 4 }));

      for (const [width, height] of [
        [320, 568],
        [360, 640],
      ] as const) {
        await page.setViewportSize({ width, height });
        for (const [lieu, y] of [
          ['haut', 0],
          ['bas', 100_000],
        ] as const) {
          await page.evaluate((haut) => window.scrollTo(0, haut), y);
          await barreDeReponseAuBas(page, [t.niveau_continuer]);
          await expect(verdict).toBeInViewport({ ratio: 1 });
          await page.screenshot({ path: test.info().outputPath(`${width}-${lieu}.png`) });
        }
        const barre = await page.locator('.barre-reponse').boundingBox();
        const dernier = await page.locator('.points label').last().boundingBox();
        expect(
          (dernier?.y ?? 0) + (dernier?.height ?? 0),
          'bas du dernier point',
        ).toBeLessThanOrEqual(barre?.y ?? 0);
        for (const label of await page.locator('.points label').all()) {
          expect((await label.boundingBox())?.height).toBeGreaterThanOrEqual(44);
        }
      }
    });
  });
}
