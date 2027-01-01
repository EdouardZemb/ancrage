/*
 * Un examen ouvert n'a rien autour de lui (lot U3, U3-D1 à U3-D4), de bout en bout, à 360 × 640 en
 * allemand, puis à 320 × 568 en allemand et en français, pour une personne qui a deux cours.
 *
 * Pendant l'examen : ni en-tête, ni barre d'onglets, ni retour aux cours ; le haut tient sur un
 * rang, dans la largeur, son bouton pour quitter fait 44 px, et la question commence à moins de
 * 80 px du haut de l'écran (U3-D8). Quitter rend l'onglet, sa barre avec l'onglet choisi en vue, et
 * la proposition de reprise ; un toucher dans les 400 ms qui suivent la reprise ne répond à rien. Le
 * « retour » du navigateur quitte de même, une page rechargée propose la reprise, et après la remise
 * « retour » quitte l'onglet.
 *
 * Puis, à 1 280 × 800 et au clavier, l'ordre des gestes est celui d'avant (U3-D10) : un chiffre
 * choisit une réponse, la touche de validation passe à la suite.
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`), sur son compte et sa base :
 * le lien du propriétaire ne sert qu'une fois.
 */
import { expect, type Locator, type Page } from '@playwright/test';
import { formater, TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { ouvrirOnglet } from '../aide-cours.js';
import { test } from '../aide-csp.js';
import { EXEMPLE, poserLeVoisin } from '../voisin/poser.js';
import type { VersionServie } from './aide-versions.js';
import { compteNeufSurHeute, pourChaqueEcran } from './compte-neuf.js';

/** Le côté d'une cible, en px, pour le pouce (U2-D19). */
const CIBLE = 44;

/** La question commence au plus à cette distance du haut de l'écran, en px (U3-D8). */
const HAUT_DE_LA_QUESTION = 80;

type Textes = (typeof TEXTES_COURS)['de' | 'fr'];

/**
 * Les examens qu'un parcours tire au plus pour en avoir un qui pose une question à taper : vingt
 * questions de l'exemple n'en posent parfois aucune (deux tirages sur huit, mesuré).
 */
const EXAMENS_AU_PLUS = 8;

/** Ouvre l'onglet de l'examen, en commence un de vingt questions, et rend leur nombre. */
async function commencer(page: Page, t: Textes): Promise<number> {
  await ouvrirOnglet(page, 'examen');
  return tirer(page, t);
}

/** Depuis les réglages : commence un examen de vingt questions, et rend leur nombre. */
async function tirer(page: Page, t: Textes): Promise<number> {
  await page.getByRole('combobox', { name: t.examen_fragen }).selectOption('20');
  await page.getByRole('button', { name: t.examen_starten }).click();
  const avancement = page.locator('.cours .avancement');
  await expect(avancement).toHaveText(/ 1 \/ \d+$/);
  return Number(/ \/ (\d+)$/.exec((await avancement.textContent()) ?? '')?.[1]);
}

/** Le milieu de `cible`, où un doigt se pose. */
async function milieu(cible: Locator): Promise<{ x: number; y: number }> {
  const boite = await cible.boundingBox();
  if (boite === null) throw new Error('la cible n’est pas à l’écran');
  return { x: boite.x + boite.width / 2, y: boite.y + boite.height / 2 };
}

pourChaqueEcran((compteNeuf, ecran) => {
  const t = TEXTES_COURS[ecran.langue];

  test('un_examen_ouvert_n_a_rien_autour_se_quitte_et_se_reprend', async ({ page }) => {
    test.setTimeout(90_000);
    await compteNeuf(page, {
      exemple: poserLeVoisin(test.info().outputPath('exemple')),
      arrivee: 'accueil',
    });
    await page.getByTestId('accueil-cours').getByRole('link', { name: EXEMPLE.titre }).click();
    const cours = page.locator('.cours');
    const barre = page.getByRole('tablist');
    const retourAuxCours = page.locator('.retour-cours');
    await expect(retourAuxCours).toBeVisible();
    const total = await commencer(page, t);
    expect(total, 'questions de l’examen').toBeGreaterThan(10);
    const avancement = cours.locator('.avancement');
    const corps = page.locator('body');
    const sauter = page.getByRole('button', { name: t.examen_ueberspringen });
    const quitter = page.getByRole('button', { name: t.examen_verlassen });
    const reprendre = page.getByRole('button', { name: t.examen_weiter_beantworten });
    /** L'entrée courante de l'historique est l'étape d'un examen ouvert (M17-D3). */
    const etape = () =>
      page.evaluate(() => (history.state as { etape?: boolean } | null)?.etape === true);

    await test.step('rien autour, et le haut sur un rang', async () => {
      await expect(barre).toHaveCount(0);
      await expect(cours.locator('header.top')).toHaveCount(0);
      await expect(page.locator('header.app')).toBeHidden();
      await expect(retourAuxCours).toBeHidden();
      for (let rang = 2; rang <= 10; rang++) {
        await sauter.click();
        await expect(avancement).toHaveText(formater(t.examen_frage, { n: rang, total }));
      }
      const [bouton, compte, temps] = await Promise.all(
        [quitter, avancement, cours.locator('.haut-d-examen .timer')].map((partie) =>
          partie.boundingBox(),
        ),
      );
      expect(bouton?.height).toBeGreaterThanOrEqual(CIBLE);
      expect(bouton?.width).toBeGreaterThanOrEqual(CIBLE);
      // Un rang : chacun commence au-dessus du bas du bouton, et le temps finit dans l'écran.
      expect(compte?.y).toBeLessThan((bouton?.y ?? 0) + (bouton?.height ?? 0));
      expect(temps?.y).toBeLessThan((bouton?.y ?? 0) + (bouton?.height ?? 0));
      expect(compte?.x).toBeGreaterThanOrEqual((bouton?.x ?? 0) + (bouton?.width ?? 0));
      expect(temps?.x).toBeGreaterThanOrEqual((compte?.x ?? 0) + (compte?.width ?? 0));
      expect((temps?.x ?? 0) + (temps?.width ?? ecran.largeur + 1)).toBeLessThanOrEqual(
        ecran.largeur,
      );
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(ecran.largeur);
      // La question commence sous cette ligne, près du haut de l'écran.
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
      expect((await cours.locator('.card').boundingBox())?.y).toBeLessThan(HAUT_DE_LA_QUESTION);
    });

    await test.step('quitter rend la barre, l’onglet choisi en vue, et la reprise', async () => {
      // Deux touchers de suite, au même endroit : le second tombe là où le retour aux cours
      // reparaît, et ne l'emprunte pas (U3-D12). Il ôte le focus au bouton de la reprise, comme
      // tout toucher à côté : le focus se lit plus bas, après un « retour ».
      // La question qui vient de paraître écoute de nouveau, sans quoi le premier se perdrait aussi.
      await expect(corps).not.toHaveAttribute('data-cours-sourd', '');
      const { x, y } = await milieu(quitter);
      await page.mouse.click(x, y);
      await page.mouse.click(x, y);
      await expect(reprendre).toBeVisible();
      await expect(page).toHaveURL(/\/examen$/);
      await expect(barre).toBeVisible();
      await expect(cours.locator('header.top')).toBeVisible();
      await expect(retourAuxCours).toBeVisible();
      await expect(page.locator('#onglet-examen')).toHaveAttribute('aria-selected', 'true');
      await expect(page.locator('#onglet-examen')).toBeInViewport({ ratio: 1 });
      await expect(cours.locator('.reprise-d-examen .progressline')).toContainText(
        formater(t.examen_frage, { n: 10, total }),
      );
    });

    await test.step('un toucher juste après la reprise ne répond à rien', async () => {
      await reprendre.click();
      // Aussitôt, là où le doigt passerait à la question suivante. L'examen est tiré au sort : une
      // question longue met ce bouton sous l'écran, où aucun doigt ne se pose.
      await sauter.scrollIntoViewIfNeeded();
      const { x, y } = await milieu(sauter);
      await page.mouse.click(x, y);
      // L'examen qui s'ouvre n'écoute pas le doigt (U3-D12). Sa minuterie est à la page, qu'une
      // machine chargée retarde : le parcours attend que sa marque tombe, pas une durée.
      await expect(corps).toHaveAttribute('data-cours-sourd', '');
      await expect(corps).not.toHaveAttribute('data-cours-sourd', '');
      await expect(avancement).toHaveText(formater(t.examen_frage, { n: 10, total }));
      // La marque tombée, le même toucher répond.
      await page.mouse.click(x, y);
      await expect(avancement).toHaveText(formater(t.examen_frage, { n: 11, total }));
    });

    await test.step('le « retour » du navigateur quitte de même, sans changer d’adresse', async () => {
      const adresse = page.url();
      await page.goBack();
      await expect(reprendre).toBeFocused();
      await expect(barre).toBeVisible();
      expect(page.url()).toBe(adresse);
    });

    await test.step('depuis la reprise, un second « retour » quitte l’onglet', async () => {
      await page.goBack();
      await expect(page).not.toHaveURL(/\/examen$/);
      await page.goForward();
      await expect(page).toHaveURL(/\/examen$/);
      await expect(reprendre).toBeVisible();
    });

    await test.step('rechargée sur un examen ouvert, la page propose la reprise', async () => {
      await reprendre.click();
      await expect(barre).toHaveCount(0);
      await page.reload();
      await expect(reprendre).toBeVisible();
      await expect(reprendre).not.toBeFocused();
      await expect(barre).toBeVisible();
      // L'étape de l'examen, que plus rien n'ouvre, est défaite : « retour » quitte l'onglet du
      // premier coup.
      await expect.poll(etape).not.toBe(true);
      await page.goBack();
      await expect(page).not.toHaveURL(/\/examen$/);
      await page.goForward();
      await reprendre.click();
      await expect(avancement).toHaveText(formater(t.examen_frage, { n: 11, total }));
      await expect(barre).toHaveCount(0);
    });

    await test.step('après la remise, « retour » quitte l’onglet', async () => {
      // Une réponse, sans quoi l'examen ne compterait pas (lot M29). Ce toucher-ci attend de lui-même
      // que l'examen écoute.
      const saisie = cours.locator('form.typed input');
      if (await saisie.isVisible()) {
        await saisie.fill('Murmelkrat');
        await saisie.press('Enter');
      } else {
        await cours.locator('.options button').first().click();
      }
      await expect(avancement).toHaveText(formater(t.examen_frage, { n: 12, total }));
      await avancement.click();
      await cours.locator('.confirm').getByRole('button', { name: t.examen_abgeben }).click();
      await expect(cours.locator('.grade')).toBeVisible();
      await expect(barre).toBeVisible();
      // La remise défait l'étape de l'examen, une fois le journal servi.
      await expect.poll(etape).not.toBe(true);
      await page.goBack();
      await expect(page).not.toHaveURL(/\/examen$/);
    });
  });
});

test.describe('1280_800_de', () => {
  test.use({ viewport: { width: 1280, height: 800 }, locale: 'de-DE' });
  const t = TEXTES_COURS.de;
  let serveur: VersionServie | undefined;
  test.afterEach(async () => {
    await serveur?.arreter();
    serveur = undefined;
  });

  test('au_clavier_et_sur_un_grand_ecran_l_ordre_des_gestes_ne_change_pas', async ({ page }) => {
    serveur = await compteNeufSurHeute(page, test.info().outputPath('ancrage.sqlite'));
    const cours = page.locator('.cours');
    let total = await commencer(page, t);
    const avancement = cours.locator('.avancement');
    const liste = cours.locator('.questions-d-examen');
    await expect(page.getByRole('tablist')).toHaveCount(0);
    // La ligne du haut est la même : quitter, puis l'avancement.
    await expect(cours.locator('.haut-d-examen button')).toHaveText([
      '←',
      formater(t.examen_frage, { n: 1, total }),
    ]);

    // Un chiffre choisit une réponse, la touche de validation passe à la suite d'une saisie.
    const saisie = cours.locator('form.typed input');
    let chiffres = 0;
    let validations = 0;
    const tout = () => chiffres > 0 && validations > 0;
    for (let examen = 1; examen <= EXAMENS_AU_PLUS && !tout(); examen += 1) {
      for (let rang = 1; rang <= total && !tout(); rang += 1) {
        await expect(avancement).toHaveText(formater(t.examen_frage, { n: rang, total }));
        // La suite d'une réponse : la question d'après, ou la liste à la dernière.
        const suite = async (delai: number) =>
          rang < total
            ? await expect(avancement).toHaveText(
                formater(t.examen_frage, { n: rang + 1, total }),
                {
                  timeout: delai,
                },
              )
            : await expect(liste).toBeVisible({ timeout: delai });
        if (await saisie.isVisible()) {
          // Le champ a le focus : la saisie part du clavier, sans le viser.
          await expect(saisie).toBeFocused();
          await page.keyboard.type('Murmelkrat');
          await page.keyboard.press('Enter');
          await suite(5_000);
          validations += 1;
        } else {
          // Après une question à taper, l'écoute des chiffres ne s'ouvre qu'une fois l'écran
          // peint : une touche que le parcours presse avant est perdue, et il la presse encore.
          await expect(async () => {
            await page.keyboard.press('1');
            await suite(1_000);
          }).toPass();
          chiffres += 1;
        }
      }
      if (!tout()) {
        // Aucune question à taper dans ce tirage : il se rend, et un autre se tire.
        await cours.locator('.confirm').getByRole('button', { name: t.examen_abgeben }).click();
        await page.getByRole('button', { name: t.examen_neue }).click();
        total = await tirer(page, t);
      }
    }
    expect(chiffres, 'questions répondues par un chiffre').toBeGreaterThan(0);
    expect(validations, 'questions validées au clavier').toBeGreaterThan(0);
  });
});
