/*
 * Les écrans peu vus (lot U5), de bout en bout, à 360 × 640 en allemand, puis à 320 × 568 en
 * allemand et en français : la page du compte en trois blocs (U5-D7, U5-D8), une adresse fausse
 * (U5-D9) et la notice de confidentialité avec son sommaire (U5-D10). Chaque écran tient dans la
 * largeur, en clair comme en sombre, et ce qui s'y touche fait 44 px de haut.
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`) : il lui faut un compte neuf
 * sur une base à lui (`compteNeufSurHeute`).
 */
import { expect, type Locator, type Page } from '@playwright/test';
import { textes } from '../../src/client/textes.js';
import { GABARIT_DE_NOTICE } from '../../src/domaine/notice-gabarit.js';
import { test } from '../aide-csp.js';
import { sansDefilementHorizontal } from '../aide-mise-en-page.js';
import { pourChaqueEcran } from './compte-neuf.js';

/** Une zone à toucher, en px (U2-D19). */
const CIBLE = 44;

async function hautDUneCible(cible: Locator, quoi: string): Promise<void> {
  await expect(cible, quoi).toBeVisible();
  expect((await cible.boundingBox())?.height, quoi).toBeGreaterThanOrEqual(CIBLE);
}

/** L'écran tient dans la largeur, dans les deux apparences. */
async function tientEnClairEtEnSombre(page: Page): Promise<void> {
  for (const theme of ['light', 'dark'] as const) {
    await page.evaluate((choisi) => {
      document.documentElement.dataset.theme = choisi;
    }, theme);
    await sansDefilementHorizontal(page);
  }
  await page.evaluate(() => {
    delete document.documentElement.dataset.theme;
  });
}

pourChaqueEcran((compteNeuf, ecran) => {
  const t = textes[ecran.langue];

  test('le_compte_la_notice_et_une_adresse_fausse_tiennent_dans_l_ecran', async ({ page }) => {
    test.setTimeout(90_000);
    await compteNeuf(page);
    // Le compte neuf arrive sur « Heute » de son cours : son adresse dit lequel.
    const [, cours = ''] = /\/cours\/([^/]+)/.exec(page.url()) ?? [];
    expect(cours, 'identifiant du cours').not.toBe('');

    await test.step('1. le compte : trois blocs, la déconnexion en dernier', async () => {
      await page.goto('/compte');
      const titres = page.getByRole('heading', { level: 3 });
      await expect(titres).toHaveText([
        t.compte_bloc_personne,
        t.compte_bloc_apparence,
        t.compte_bloc_donnees,
      ]);
      // Dans l'en-tête, le compte n'est pas un lien vers lui-même.
      await expect(page.locator('header.app [aria-current="page"]')).toHaveText(t.compte_lien);
      await expect(page.locator('header.app a')).toHaveCount(0);
      await hautDUneCible(page.getByRole('link', { name: `← ${t.cours_titre}` }), 'vers les cours');
      // Le dernier geste de la page est la déconnexion, sur toute la zone d'un doigt.
      const dernier = page.locator('main').locator('a, button').last();
      await expect(dernier).toHaveText(t.deconnexion);
      await hautDUneCible(dernier, 'la déconnexion');
      // Les nouveautés : la plus récente ouverte sous son jour, les autres repliées.
      await page.getByText(t.nouveautes_titre).tap();
      const jours = page.locator('details.toutes-les-nouveautes details > summary');
      await hautDUneCible(jours.first(), 'le jour d’une nouveauté');
      await hautDUneCible(jours.nth(1), 'le jour d’une nouveauté repliée');
      await tientEnClairEtEnSombre(page);
    });

    await test.step('2. une adresse fausse : la ligne, sur l’écran le plus proche', async () => {
      await page.goto(`/cours/${cours}/nimporte`);
      const ligne = page.getByTestId('adresse-fausse');
      await expect(ligne).toHaveText(t.adresse_fausse);
      // L'aperçu du cours, à son adresse.
      await expect(page.getByRole('tablist')).toBeVisible();
      expect(new URL(page.url()).pathname).toBe(`/cours/${cours}`);
      await tientEnClairEtEnSombre(page);
      // Le premier pas de la personne l'efface.
      await page.getByRole('link', { name: t.compte_lien, exact: true }).tap();
      await expect(page.getByRole('heading', { level: 3 }).first()).toBeVisible();
      await expect(ligne).toHaveCount(0);
    });

    await test.step('3. la notice : son sommaire, et le retour à l’écran d’avant', async () => {
      await page.getByRole('contentinfo').getByRole('link', { name: t.notice_lien }).tap();
      const notice = page.getByRole('article');
      const titres = GABARIT_DE_NOTICE[ecran.langue].sections.map((section) => section.titre);
      const sommaire = notice.getByRole('navigation', { name: t.notice_sommaire });
      await expect(sommaire.getByRole('link')).toHaveText(titres);
      for (const lien of await sommaire.getByRole('link').all()) {
        await hautDUneCible(lien, 'un titre du sommaire');
      }
      await tientEnClairEtEnSombre(page);
      const dernier = titres.at(-1) as string;
      await sommaire.getByRole('link', { name: dernier }).tap();
      await expect(notice.getByRole('heading', { name: dernier })).toBeInViewport();
      await expect(page).toHaveURL(/\/confidentialite$/);
      // Le retour ramène au compte, d'où l'on vient.
      const retour = page.getByRole('link', { name: t.retour });
      await hautDUneCible(retour, 'le retour');
      await retour.tap();
      await expect(page).toHaveURL(/\/compte$/);
    });
  });
});
