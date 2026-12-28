/*
 * L'horizon (lot N4), de bout en bout, dans « Heute » : sur le cours d'exemple sans son planning, un
 * compte a une notion solide et due. Réseau coupé, il la sait et arrête la séance : l'écran propose ses
 * voisines jamais vues. Il en apprend une au clavier, manque l'autre et descend ; ses réponses partent au
 * retour du réseau, comme les autres.
 *
 * Puis la place, en allemand et en français, à 360 × 640 : trois propositions aux termes longs.
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`), sur ses comptes et ses bases.
 */
import { expect, type Page } from '@playwright/test';
import { TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { test } from '../aide-csp.js';
import { pageControlee } from '../aide-hors-ligne.js';
import { sansDefilementHorizontal } from '../aide-mise-en-page.js';
import type { VersionServie } from './aide-versions.js';
import { compteNeufSurHeute, exempleRetouche } from './compte-neuf.js';
import { journalEnvoye, rangerDesReponsesPassees, solide } from './reponses-passees.js';

type Langue = 'de' | 'fr';

const DUENSTEN = 'jdd4axcc';
const SCHMOREN = 'jhv7tnjb';
const BRATPFANNE = 'p2e39sd4';

const CAS = 'Die Rüebli schwimmen in sprudelndem Wasser. Dünstest du sie?';

const SANS_PLANNING = ['cours.yaml', /^planning:\n(?: {2}.*\n)+/m, ''] as const;

/** Inventés, plus longs que deux lignes de bouton. */
const TERME_LONG =
  'Ausgedacht: ein Begriff, der so lang ist, dass er auf einem kleinen Telefon nicht in zwei Zeilen passt';
const AUTRE_TERME_LONG =
  'Auch ausgedacht: noch ein sehr langer Begriff, der auf einem kleinen Telefon gekürzt werden muss';

let serveur: VersionServie | undefined;

test.afterEach(async () => {
  await serveur?.arreter();
  serveur = undefined;
});

/** Ouvre « Heute » d'un compte neuf dont une notion est solide et due : son cas est la première question. */
async function ouvrirSurLaNotionSolide(
  page: Page,
  langue: Langue,
  retouches: Parameters<typeof exempleRetouche>[1] = [],
): Promise<void> {
  const base = test.info().outputPath('ancrage.sqlite');
  serveur = await compteNeufSurHeute(page, base, {
    langue,
    exemple: exempleRetouche(test.info().outputPath('exemple'), [SANS_PLANNING, ...retouches]),
  });
  rangerDesReponsesPassees(base, solide(DUENSTEN));
  await page.reload();
  await expect(page.locator('.cours .card .front')).toHaveText(CAS);
}

/** Sait la notion due, qui vient avant les cartes neuves, puis arrête la séance. */
async function savoirPuisArreter(page: Page, langue: Langue): Promise<void> {
  const t = TEXTES_COURS[langue];
  const enonce = page.locator('.cours .card .front');
  await page.getByRole('button', { name: t.cartes_retourner, exact: true }).tap();
  await page.getByRole('button', { name: t.cartes_su, exact: true }).tap();
  await expect(enonce).not.toHaveText(CAS);
  await page.getByRole('button', { name: t.heute_arreter, exact: true }).tap();
}

test.describe('l’horizon du cours d’exemple', () => {
  test.use({ locale: 'de-DE' });

  test('la_fin_propose_les_voisines_qu_on_apprend_sans_reseau', async ({ page, context }) => {
    test.setTimeout(60_000);
    const t = TEXTES_COURS.de;
    await ouvrirSurLaNotionSolide(page, 'de');
    await pageControlee(page);
    const cours = page.locator('.cours');
    await context.setOffline(true);
    await savoirPuisArreter(page, 'de');

    const liste = cours.getByRole('list', { name: t.horizon_titre });
    const proposees = liste.getByRole('button');
    // « schmoren » suppose encore une notion jamais vue : elle vient après.
    await expect(proposees).toHaveCount(2);
    await expect(proposees.nth(1)).toHaveAccessibleName('schmoren');
    await expect(proposees.nth(1)).toHaveAccessibleDescription(/dünsten.*Zubereitung/);

    // Au clavier : la première s'ouvre, se retourne et se sait ; le focus revient au titre.
    await proposees.first().press('Enter');
    await expect(cours.locator('.card .front')).toBeVisible();
    await expect(async () => {
      await page.keyboard.press('Space');
      await expect(cours.getByRole('button', { name: t.cartes_su, exact: true })).toBeVisible({
        timeout: 500,
      });
    }).toPass({ timeout: 5_000 });
    await page.keyboard.press('2');
    await expect(cours.getByRole('heading', { name: t.heute_arretee })).toBeFocused();
    await expect(proposees).toHaveCount(1);
    await expect(cours.getByText(t.heute_neues_1)).toBeVisible();

    // La seconde, manquée, mène à ce qu'elle suppose, puis ramène à la fin.
    await proposees.first().tap();
    await cours.getByRole('button', { name: t.cartes_retourner, exact: true }).tap();
    await cours.getByRole('button', { name: t.cartes_pas_su, exact: true }).tap();
    await expect(cours.locator('.card.halte')).toContainText('schmoren');
    await cours.getByRole('button', { name: t.descente_weiter, exact: true }).tap();
    await expect(cours.getByRole('heading', { name: t.heute_arretee })).toBeVisible();
    await expect(liste).toHaveCount(0);

    const evenements = await journalEnvoye(page);
    expect(evenements.map(({ unite, resultat }) => [unite, resultat])).toEqual([
      [DUENSTEN, { juste: true, mode: 'retournee', niveau: 'discerner' }],
      [BRATPFANNE, { juste: true, mode: 'retournee' }],
      [SCHMOREN, { juste: false, mode: 'retournee' }],
    ]);
  });
});

for (const langue of ['de', 'fr'] as const) {
  test.describe(`la place, en ${langue}`, () => {
    test.use({ locale: langue === 'de' ? 'de-DE' : 'fr-FR' });

    test(`trois_propositions_tiennent_sur_un_petit_ecran_en_${langue}`, async ({ page }) => {
      const t = TEXTES_COURS[langue];
      await page.setViewportSize({ width: 360, height: 640 });
      await ouvrirSurLaNotionSolide(page, langue, [
        ['cours.yaml', 'langue: "de"', `langue: "${langue}"`],
        ['cartes/03-zubereitung.yaml', 'recto: "schmoren"', `recto: "${TERME_LONG}"`],
        [
          'cartes/03-zubereitung.yaml',
          'recto: "abschmecken"\n',
          `recto: "${AUTRE_TERME_LONG}"\n    emploie: ["${DUENSTEN}"]\n`,
        ],
      ]);
      await savoirPuisArreter(page, langue);

      const proposees = page.getByRole('list', { name: t.horizon_titre }).getByRole('button');
      await expect(proposees).toHaveCount(3);
      const encore = page.getByRole('button', { name: t.heute_encore, exact: true });
      const boites = [await encore.boundingBox()];
      for (const bouton of await proposees.all()) boites.push(await bouton.boundingBox());
      test.info().annotations.push({
        type: `les propositions à 360 × 640, en ${langue}`,
        description: JSON.stringify(boites),
      });
      await proposees.first().scrollIntoViewIfNeeded();
      await page.screenshot({ path: test.info().outputPath('horizon.png') });
      let dessous = 0;
      for (const boite of boites) {
        if (boite === null) throw new Error('un bouton n’a pas de place');
        expect(boite.height, 'hauteur d’un bouton').toBeGreaterThanOrEqual(44);
        expect(boite.y, 'les boutons ne se touchent pas').toBeGreaterThan(dessous);
        dessous = boite.y + boite.height;
      }
      await sansDefilementHorizontal(page);

      // Un double toucher sur « Su » ne touche rien de l'écran de fin.
      await proposees.first().tap();
      await page.getByRole('button', { name: t.cartes_retourner, exact: true }).tap();
      const su = await page.getByRole('button', { name: t.cartes_su, exact: true }).boundingBox();
      if (su === null) throw new Error('« Su » n’a pas de place');
      const [x, y] = [su.x + su.width / 2, su.y + su.height / 2];
      // Le temps que la barre, neuve, écoute de nouveau.
      await page.waitForTimeout(500);
      await page.touchscreen.tap(x, y);
      await page.touchscreen.tap(x, y);
      await expect(page.getByRole('heading', { name: t.heute_arretee })).toBeVisible();
      await page.waitForTimeout(500);
      await expect(page.getByRole('heading', { name: t.heute_arretee })).toBeVisible();
      await expect(proposees).toHaveCount(2);
    });
  });
}
