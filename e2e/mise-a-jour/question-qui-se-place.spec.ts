/*
 * Une question se tient entre le haut de l'écran et la barre de réponse (lot U2, U2-D17), de bout
 * en bout, sous un doigt, à 360 × 640 puis à 320 × 568 : une carte qui tient ne déplace pas la
 * page ; retournée, avec une aide longue, elle remonte, et son aide finit au-dessus de la barre ;
 * après une faute, le verdict et l'aide d'une carte à saisir aussi, même quand la carte est plus
 * haute que la place. Le dessin d'un schéma à toucher, que la page vient d'amener sous le doigt, ne
 * l'écoute pas un instant (U2-D15).
 *
 * L'exemple est une variante écrite par le test : chaque carte du premier chapitre y porte une aide
 * inventée, de plusieurs lignes. Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`).
 */
import { cpSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, type Locator, type Page } from '@playwright/test';
import { TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { ouvrirOnglet } from '../aide-cours.js';
import { test } from '../aide-csp.js';
import { DOSSIER_DU_DEPOT, type VersionServie } from './aide-versions.js';
import { compteNeufSurHeute } from './compte-neuf.js';

// Les écrans en allemand, comme sur le téléphone de l'apprenante.
test.use({ locale: 'de-DE' });

const t = TEXTES_COURS.de;

const ECRANS = [
  { width: 360, height: 640 },
  { width: 320, height: 568 },
] as const;

/** Une aide inventée, de plusieurs lignes sur un petit écran. */
const AIDE_LONGUE =
  'Ausgedachte Merkhilfe, die hier nur steht, damit die Karte nach dem Umdrehen höher wird als ' +
  'der Platz über den Knöpfen: Wer in der Küche steht, legt zuerst alles bereit, liest dann das ' +
  'Rezept von oben nach unten und räumt am Ende wieder auf, bevor der Teig im Ofen ist.';

/** Le temps pendant lequel un dessin que la page vient d'amener n'écoute pas le doigt (U2-D15). */
const SURDITE_MS = 400;

/** Copie le cours d'exemple dans `dossier`, chaque carte du premier chapitre avec l'aide longue. */
function exempleAuxAidesLongues(dossier: string): string {
  cpSync(path.join(DOSSIER_DU_DEPOT, 'exemple-contenu'), dossier, { recursive: true });
  const chemin = path.join(dossier, 'kueche', 'cartes', '01-geraete.yaml');
  const [tete, ...cartes] = readFileSync(chemin, 'utf8').split('\n  - id:');
  if (cartes.length === 0) throw new Error('le premier chapitre de l’exemple n’a plus de cartes');
  const avecAide = cartes.map((carte) => {
    const sansAide = carte.replace(/\n {4}aide: "[^"\n]*"/, '').trimEnd();
    return `${sansAide}\n    aide: "${AIDE_LONGUE}"\n`;
  });
  writeFileSync(chemin, [tete, ...avecAide].join('\n  - id:'));
  return dossier;
}

/** Le haut de la barre de réponse fixée au bas de l'écran. */
async function hautDeLaBarre(page: Page): Promise<number> {
  const barre = page.locator('.barre-reponse');
  await expect(barre).toHaveCSS('position', 'fixed');
  return (await barre.boundingBox())?.y ?? 0;
}

const defilement = (page: Page): Promise<number> => page.evaluate(() => window.scrollY);

/**
 * `dernier`, le dernier élément du bloc de la question, finit au-dessus de la barre ; `premier`, son
 * premier, reste dans l'écran si le bloc tient dans la place. Sinon, c'est sa fin que le bloc
 * montre, au ras de la barre, et son haut sort de l'écran.
 */
async function blocAuDessusDeLaBarre(page: Page, premier: Locator, dernier: Locator) {
  await expect(async () => {
    const haut = (await premier.boundingBox())?.y ?? -1;
    const fin = await dernier.boundingBox();
    const bas = (fin?.y ?? 0) + (fin?.height ?? 0);
    const barre = await hautDeLaBarre(page);
    expect(bas, 'bas du bloc').toBeLessThanOrEqual(barre + 0.5);
    if (bas - haut <= barre) {
      expect(haut, 'haut du bloc').toBeGreaterThanOrEqual(0);
    } else {
      expect(barre - bas, 'fin d’un bloc plus haut que la place').toBeLessThanOrEqual(1);
    }
  }).toPass({ timeout: 3000 });
}

let serveur: VersionServie | undefined;

test.afterEach(async () => {
  await serveur?.arreter();
  serveur = undefined;
});

for (const ecran of ECRANS) {
  const taille = `${ecran.width}_${ecran.height}`;

  test(`une_question_se_place_au_dessus_de_la_barre_a_${taille}`, async ({ page }) => {
    serveur = await compteNeufSurHeute(page, test.info().outputPath('ancrage.sqlite'), {
      exemple: exempleAuxAidesLongues(test.info().outputPath('exemple')),
    });
    await page.setViewportSize(ecran);
    const cours = page.locator('.cours');
    const carte = cours.getByRole('button', { name: t.cartes_retourner, exact: true });
    const aide = cours.locator('.aide');

    await test.step('à l’arrivée, une carte qui tient ne déplace pas la page', async () => {
      await page.reload();
      await expect(carte).toBeVisible();
      await expect(page.getByTestId('version')).toContainText('·');
      const boite = await carte.boundingBox();
      const bas = (boite?.y ?? 0) + (boite?.height ?? 0);
      if (ecran.height === ECRANS[0].height) {
        // À 360 × 640, la première carte de la séance tient sous la barre d'onglets.
        expect(await defilement(page)).toBe(0);
        expect(bas, 'bas de la carte').toBeLessThanOrEqual(ecran.height);
      } else {
        // Sur le plus petit écran, elle dépasse : la page a défilé juste assez.
        expect(await defilement(page)).toBeGreaterThan(0);
        expect(Math.abs(bas - ecran.height), 'bas de la carte').toBeLessThanOrEqual(1);
      }
    });

    await test.step('retournée, la carte et son aide finissent au-dessus de la barre', async () => {
      await carte.tap();
      await expect(aide).toContainText('Ausgedachte Merkhilfe');
      await blocAuDessusDeLaBarre(page, carte, aide);
      // La page a défilé pour cela : sans elle, l'aide passait sous la barre.
      expect(await defilement(page)).toBeGreaterThan(0);
    });

    await test.step('après une faute, le verdict et l’aide d’une carte à saisir aussi', async () => {
      await ouvrirOnglet(page, 'cartes');
      await page.getByLabel(t.choix_sens, { exact: true }).selectOption('inverse');
      const saisie = page.getByRole('checkbox', { name: t.cartes_saisie });
      if (!(await saisie.isChecked())) await saisie.check();
      await page.getByLabel(t.cartes_saisie_etiquette).fill('x');
      await cours.getByRole('button', { name: t.cartes_verifier, exact: true }).tap();
      await expect(cours.locator('.verdict.ko')).toBeVisible();
      await expect(aide).toContainText('Ausgedachte Merkhilfe');
      // Le bloc est la carte entière : son énoncé, le verdict et l'aide.
      await blocAuDessusDeLaBarre(page, cours.locator('.card'), cours.locator('.card'));
      const verdict = await cours.locator('.verdict.ko').boundingBox();
      expect(verdict?.y ?? -1, 'haut du verdict').toBeGreaterThanOrEqual(0);
    });
  });
}

test('le_dessin_qu_amene_la_page_n_ecoute_pas_le_doigt_un_instant', async ({ page }) => {
  serveur = await compteNeufSurHeute(page, test.info().outputPath('ancrage.sqlite'));
  // Un écran bas : la carte du schéma dépasse, et la page défile à l'arrivée dans l'onglet.
  await page.setViewportSize({ width: 360, height: 420 });
  const cours = page.locator('.cours');
  await ouvrirOnglet(page, 'schemas');
  await page.getByLabel(t.choix_exercice).selectOption('zeigen');
  await expect(cours.locator('.sv.clickable')).toBeVisible();
  await ouvrirOnglet(page, 'apercu');
  await page.locator('#onglet-schemas').scrollIntoViewIfNeeded();
  const onglet = await page.locator('#onglet-schemas').boundingBox();
  if (onglet === null) throw new Error('l’onglet des schémas n’a pas de boîte');

  // Le temps de la page s'arrête : le délai ne passe que quand le parcours le fait passer, et un
  // toucher tombe dedans ou après lui, quelle que soit la lenteur de la machine.
  await page.clock.install();
  await page.clock.pauseAt(Date.now() + 1000);

  /** Touche le milieu du premier repère du dessin, là où il est maintenant. */
  const toucherLePremierRepere = async () => {
    const repere = await cours.locator('.sv.clickable [role="button"]').first().boundingBox();
    if (repere === null) throw new Error('le dessin n’a pas de repère');
    await page.touchscreen.tap(repere.x + repere.width / 2, repere.y + repere.height / 2);
  };

  await page.touchscreen.tap(onglet.x + onglet.width / 2, onglet.y + onglet.height / 2);
  await expect(cours.locator('.sv.clickable')).toBeVisible();
  expect(await defilement(page), 'la page a défilé à l’arrivée').toBeGreaterThan(0);
  await expect(cours.locator('.bloc-question')).toHaveAttribute('data-deplace', '');

  // Pendant le délai, un doigt qui retombe sur un repère ne répond à rien.
  await toucherLePremierRepere();
  await page.clock.runFor(SURDITE_MS - 1);
  await expect(cours.locator('.bloc-question')).toHaveAttribute('data-deplace', '');
  await expect(cours.locator('.verdict')).toHaveCount(0);

  // Le délai passé, le dessin écoute de nouveau : le même toucher répond.
  await page.clock.runFor(1);
  await expect(cours.locator('.bloc-question')).not.toHaveAttribute('data-deplace', '');
  await toucherLePremierRepere();
  await expect(cours.locator('.verdict')).toHaveCount(1);
});
