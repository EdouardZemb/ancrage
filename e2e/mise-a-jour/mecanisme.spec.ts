/*
 * « So funktioniert es » (lot N5), de bout en bout, sur l'explication du cours d'exemple. Réseau coupé :
 * la recherche l'ouvre d'un vrai toucher sur son bouton, sans ouvrir la carte, et retrouve son
 * défilement ; puis la carte retournée l'ouvre au clavier, passe d'un étage à l'autre, déplie une carte à
 * retenir, et revient par « retour », pas encore jugée. Seul le jugement entre au journal.
 *
 * Puis la place, en allemand et en français, à 360 × 640 et 320 × 568 : une formule longue sans un
 * blanc et un tableau de cinq colonnes ; et, en mode sombre, un mot du dessin écrit sans couleur.
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`), sur ses comptes et ses bases.
 */
import { expect, type Page } from '@playwright/test';
import { formater, TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { ouvrirOnglet } from '../aide-cours.js';
import { test } from '../aide-csp.js';
import { couperLeReseauSurLeCours, pageControlee } from '../aide-hors-ligne.js';
import { barreDeReponseAuBas, sansDefilementHorizontal } from '../aide-mise-en-page.js';
import type { VersionServie } from './aide-versions.js';
import { compteNeufSurHeute, exempleRetouche } from './compte-neuf.js';
import { journalEnvoye } from './reponses-passees.js';

type Langue = 'de' | 'fr';

const DUENSTEN = 'jdd4axcc';
const FORMULE = 'Q = m × c × (T₂ − T₁)';
/** Inventée, sans un blanc où se couper. */
const FORMULE_LONGUE = 'Q=m×c×(T₂−T₁)+m×c×(T₂−T₁)+m×c×(T₂−T₁)+m×c×(T₂−T₁)';
const CARTES = 'cartes/03-zubereitung.yaml';

let serveur: VersionServie | undefined;

test.afterEach(async () => {
  await serveur?.arreter();
  serveur = undefined;
});

const bouton = (page: Page, nom: string) => page.getByRole('button', { name: nom, exact: true });
const titre = (page: Page) => page.locator('.mecanisme h2');

/** Cherche `mot`, dont « dünsten » est un résultat. */
async function chercher(page: Page, mot = 'dünsten'): Promise<void> {
  await page.locator('#onglet-recherche').tap();
  await page.getByRole('searchbox').fill(mot);
  await expect(page.locator('.recherche .rebelles b', { hasText: /^dünsten$/ })).toBeVisible();
}

const exemplesLongs = (dossier: string, langue: Langue) =>
  exempleRetouche(dossier, [
    [CARTES, FORMULE, FORMULE_LONGUE],
    ['cartes/03-duensten.svg', ' fill="currentColor">sanfte Hitze', '>sanfte Hitze'],
    [
      CARTES,
      'colonnes: ["Wasser im Topf", "Wärme von 20 auf 100 Grad"]',
      'colonnes: ["Wassermenge", "Anfangstemperatur", "Endtemperatur", "Wärmebedarf", "Kochzeit"]',
    ],
    [
      CARTES,
      '["0,1 Liter", "33,6 Kilojoule"]',
      '["0,1 Liter", "20 Grad", "100 Grad", "33,6 Kilojoule", "eine Minute"]',
    ],
    [
      CARTES,
      '["1 Liter", "336 Kilojoule"]',
      '["1 Liter", "20 Grad", "100 Grad", "336 Kilojoule", "sechs Minuten"]',
    ],
    [
      CARTES,
      '["3 Liter", "1008 Kilojoule"]',
      '["3 Liter", "20 Grad", "100 Grad", "1008 Kilojoule", "zwanzig Minuten"]',
    ],
    ['cours.yaml', 'langue: "de"', `langue: "${langue}"`],
  ]);

test.describe('le mécanisme d’une notion', () => {
  test.use({ locale: 'de-DE' });

  test('il_se_lit_sans_reseau_et_ne_juge_rien', async ({ page }) => {
    test.setTimeout(60_000);
    page.setDefaultTimeout(10_000);
    const t = TEXTES_COURS.de;
    serveur = await compteNeufSurHeute(page, test.info().outputPath('ancrage.sqlite'));
    await pageControlee(page);
    await couperLeReseauSurLeCours(page);

    // La recherche : le bouton passe devant la zone qui ouvre la carte.
    await chercher(page, 'en');
    const adresse = page.url();
    await page.setViewportSize({ width: 412, height: 420 });
    const comment = page.locator('.recherche .mecanisme-ouvrir').first();
    await comment.scrollIntoViewIfNeeded();
    const ouEstLaPage = () => page.evaluate(() => window.scrollY);
    const defilement = await ouEstLaPage();
    expect(defilement, 'la page a défilé jusqu’au bouton').toBeGreaterThan(50);
    await comment.tap();
    await expect(titre(page)).toContainText('dünsten');
    await expect(titre(page)).toBeFocused();
    expect(page.url()).toBe(adresse);
    await expect(bouton(page, t.mecanisme_retour_recherche)).toBeInViewport();
    // Le cours est sourd au second toucher, le temps d'une barre.
    await page.waitForTimeout(450);
    await bouton(page, t.mecanisme_retour_recherche).tap();
    await expect(comment).toBeFocused();
    // Le navigateur rétablit le sien juste après le retour : la place se lit une fois la page posée.
    await page.waitForTimeout(450);
    expect(Math.abs((await ouEstLaPage()) - defilement)).toBeLessThan(2);
    // De même par « retour », après un détour par un autre onglet.
    await comment.tap();
    await expect(titre(page)).toBeFocused();
    await ouvrirOnglet(page, 'apercu');
    await page.locator('#onglet-recherche').tap();
    await expect(titre(page)).toBeFocused();
    // « Retour » depuis un onglet qui a ses propres explications la retrouve ouverte.
    await ouvrirOnglet(page, 'cartes');
    await expect(page.locator('.card .front')).toBeVisible();
    await page.goBack();
    await expect(titre(page)).toBeFocused();
    await page.waitForTimeout(450);
    await expect(titre(page)).toBeVisible();
    await page.goBack();
    await expect(comment).toBeFocused();
    await page.waitForTimeout(450);
    expect(Math.abs((await ouEstLaPage()) - defilement)).toBeLessThan(2);
    await expect(comment).toBeInViewport();
    expect(await page.evaluate(() => history.scrollRestoration)).toBe('auto');
    await page.getByRole('searchbox').fill('dünsten');
    await expect(page.locator('.recherche .rebelles li')).toHaveCount(1);
    await page.setViewportSize({ width: 412, height: 839 });

    // La carte, au clavier.
    await page.waitForTimeout(450);
    await bouton(page, t.apercu_lernen).first().tap();
    await expect(page.locator('.card .front')).toHaveText('dünsten');
    await expect(bouton(page, t.mecanisme_ouvrir)).toHaveCount(0);
    await expect(async () => {
      await page.keyboard.press('Space');
      await expect(bouton(page, t.mecanisme_ouvrir)).toBeVisible({ timeout: 500 });
    }).toPass({ timeout: 5_000 });
    await bouton(page, t.mecanisme_ouvrir).focus();
    await page.keyboard.press('Enter');
    await expect(titre(page)).toBeFocused();
    await expect(page.locator('.mecanisme svg')).toBeVisible();
    await page.screenshot({ path: test.info().outputPath('idee.png'), fullPage: true });
    await bouton(page, formater(t.mecanisme_suite, { etage: t.mecanisme_formule })).focus();
    await page.keyboard.press('Enter');
    await expect(
      page.getByRole('heading', { name: t.mecanisme_formule, exact: true }),
    ).toBeFocused();
    await expect(page.getByText(FORMULE, { exact: true })).toBeVisible();
    await page.screenshot({ path: test.info().outputPath('formule.png'), fullPage: true });
    const retenue = page.locator('.a-retenir details').first();
    await retenue.locator('summary').focus();
    await page.keyboard.press('Enter');
    await expect(retenue.locator('p')).toBeVisible();

    await page.goBack();
    await expect(bouton(page, t.mecanisme_ouvrir)).toBeFocused();
    await expect(page.locator('.card .back')).toBeVisible();
    // La carte revenue écoute ses touches juste après s'être dessinée : une frappe trop tôt se refait.
    await expect(async () => {
      await page.keyboard.press('2');
      await expect(page.locator('.card .front')).not.toHaveText('dünsten', { timeout: 500 });
    }).toPass({ timeout: 5_000 });

    const reponses = (await journalEnvoye(page)).filter(({ unite }) => unite === DUENSTEN);
    expect(reponses.map(({ resultat }) => resultat)).toEqual([{ juste: true, mode: 'retournee' }]);
  });
});

for (const langue of ['de', 'fr'] as const) {
  test.describe(`la place, en ${langue}`, () => {
    test.use({ locale: langue === 'de' ? 'de-DE' : 'fr-FR' });

    test(`une_formule_longue_et_cinq_colonnes_tiennent_en_${langue}`, async ({ page }) => {
      page.setDefaultTimeout(10_000);
      const t = TEXTES_COURS[langue];
      serveur = await compteNeufSurHeute(page, test.info().outputPath('ancrage.sqlite'), {
        langue,
        exemple: exemplesLongs(test.info().outputPath('exemple'), langue),
      });
      await chercher(page);
      await page.locator('.recherche .mecanisme-ouvrir').first().tap();
      await page.waitForTimeout(450);
      // Un mot du dessin sans couleur suit le thème.
      await page.emulateMedia({ colorScheme: 'dark' });
      const couleurs = await page
        .locator('.mecanisme svg text', { hasText: 'sanfte Hitze' })
        .evaluate((mot) => [getComputedStyle(mot).fill, getComputedStyle(document.body).color]);
      expect(couleurs[0]).toBe(couleurs[1]);
      expect(couleurs[0]).not.toBe('rgb(0, 0, 0)');
      await page.emulateMedia({ colorScheme: 'light' });
      for (const [width, height] of [
        [360, 640],
        [320, 568],
      ] as const) {
        await page.setViewportSize({ width, height });
        for (const etage of [t.mecanisme_idee, t.mecanisme_formule, t.mecanisme_theorie]) {
          await bouton(page, etage).tap();
          await expect(page.getByRole('heading', { name: etage, exact: true })).toBeInViewport();
          await sansDefilementHorizontal(page);
          await barreDeReponseAuBas(page, [t.mecanisme_retour_recherche]);
          const depassent = await page.locator('.mecanisme *').evaluateAll((elements) =>
            elements
              .filter((e) => !(e instanceof SVGElement) && !e.classList.contains('hors-ecran'))
              .filter((e) => e.getBoundingClientRect().right > window.innerWidth + 0.5)
              .map((e) => e.outerHTML.slice(0, 80)),
          );
          expect(depassent).toEqual([]);
          for (const cible of await page.locator('.mecanisme button, .mecanisme summary').all()) {
            expect((await cible.boundingBox())?.height).toBeGreaterThanOrEqual(44);
          }
          await page.screenshot({
            path: test.info().outputPath(`${width}-${etage.replace(/\W/g, '')}.png`),
            fullPage: true,
          });
        }
      }
    });
  });
}
