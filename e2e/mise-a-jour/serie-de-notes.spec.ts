/*
 * Une série de notes tirées (lot MU2), de bout en bout, en allemand, sur la carte tirée du cours d'exemple
 * (`exemple-contenu/kueche/cartes/04-glocke.yaml`), due dans « Heute ».
 *
 *  - Le réseau est coupé avant la série : son écran et la gravure viennent du précache ;
 *  - la série démarre, chaque réponse change la note, et le nom de la précédente se dit ;
 *  - les deux bouts de l'étendue, le do du milieu et le sol au-dessus de la portée, tiennent à 320 px, en
 *    clair et en sombre, avec les sept noms à toucher ;
 *  - à l'heure, la vitesse s'affiche, la séance avance, et la vue d'ensemble la redit ;
 *  - le réseau revenu, la réponse part avec sa vitesse, et rien d'autre de la série.
 *
 * Le hasard de la page est tenu : il tire tour à tour la note la plus basse et la plus haute.
 */
import { expect, type Page } from '@playwright/test';
import { TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { jugerLaCarteRetournee, ouvrirOnglet } from '../aide-cours.js';
import { test } from '../aide-csp.js';
import { couperLeReseauSurLeCours, pageControlee } from '../aide-hors-ligne.js';
import { sansDefilementHorizontal } from '../aide-mise-en-page.js';
import type { VersionServie } from './aide-versions.js';
import { compteNeufSurHeute } from './compte-neuf.js';
import { journalEnvoye, rangerDesReponsesPassees } from './reponses-passees.js';

test.use({ locale: 'de-DE' });

const t = TEXTES_COURS.de;
const TIREE = '75z72qpv';
/** Les réponses données, toutes justes : douze en trente secondes font vingt-quatre par minute. */
const REPONSES = 12;
const VITESSE = '24 richtige Noten pro Minute';

let serveur: VersionServie | undefined;

test.afterEach(async () => {
  await serveur?.arreter();
  serveur = undefined;
});

/** La portée de la note posée est dessinée, d'une seule note, et tient dans l'écran. */
async function noteLisible(page: Page): Promise<void> {
  const portee = page.locator('.cours .serie .portee');
  await expect(portee).toHaveAttribute('data-etat', 'dessinee');
  await expect(portee).toHaveAttribute('aria-label', t.serie_note);
  await expect(portee.locator('svg .vf-notehead')).toHaveCount(1);
  const boite = await portee.locator('svg').boundingBox();
  expect(boite?.x, 'le bord gauche de la portée').toBeGreaterThanOrEqual(0);
  expect((boite?.x ?? 0) + (boite?.width ?? 0), 'le bord droit de la portée').toBeLessThanOrEqual(
    page.viewportSize()?.width ?? 0,
  );
  await sansDefilementHorizontal(page);
}

test('une_serie_de_notes_se_joue_sans_reseau_et_sa_vitesse_part_au_journal', async ({ page }) => {
  test.setTimeout(120_000);
  // Le hasard de la page : tenu dès que la suite est posée, celui du navigateur sinon.
  await page.addInitScript(() => {
    const fenetre = window as unknown as { tirages?: number[] };
    const duNavigateur = Math.random.bind(Math);
    Math.random = () => {
      const suite = fenetre.tirages;
      if (suite === undefined) return duNavigateur();
      const tire = suite.shift() as number;
      suite.push(tire);
      return tire;
    };
  });
  const base = test.info().outputPath('ancrage.sqlite');
  serveur = await compteNeufSurHeute(page, base);
  // Une réponse d'il y a dix jours : la carte est due, en tête de la séance.
  rangerDesReponsesPassees(base, [{ unite: TIREE, jour: 0 }], 10);
  await page.setViewportSize({ width: 320, height: 640 });
  await page.reload();
  await pageControlee(page);
  const cours = page.locator('.cours');
  await expect(cours.locator('.progressline')).toContainText('1 ');
  await couperLeReseauSurLeCours(page);

  // Avant de commencer : le but, et aucune note.
  const commencer = cours.getByRole('button', { name: t.serie_commencer, exact: true });
  // La séance mêle la carte due aux cartes neuves : on retourne celles qui passent avant elle.
  const retourner = cours.getByRole('button', { name: t.cartes_retourner });
  for (let rang = 0; rang < 5; rang++) {
    await expect(commencer.or(retourner)).toBeVisible();
    if (await commencer.isVisible()) break;
    await retourner.click();
    await jugerLaCarteRetournee(page, true);
  }
  await expect(commencer).toBeVisible();
  await expect(cours.getByText('Glockentöne vom Blatt lesen')).toBeVisible();
  await expect(cours.locator('.portee')).toHaveCount(0);
  await sansDefilementHorizontal(page);
  await page.screenshot({ path: test.info().outputPath('prete-320.png') });

  await page.evaluate(() => {
    (window as unknown as { tirages: number[] }).tirages = [0, 0.999];
  });
  await commencer.click();
  const nom = (lettre: string) => cours.getByRole('button', { name: lettre, exact: true });
  const dessin = () => cours.locator('.serie .portee svg').innerHTML();

  // Le do du milieu, la note la plus basse, sous la portée.
  await noteLisible(page);
  // Les sept noms sont dans l'écran, sans défiler : la série ne laisse pas le temps de les chercher.
  for (const lettre of t.serie_noms.split('|')) {
    await expect(nom(lettre)).toBeInViewport({ ratio: 1 });
    const boite = await nom(lettre).boundingBox();
    expect(
      Math.min(boite?.width ?? 0, boite?.height ?? 0),
      `la cible de ${lettre}`,
    ).toBeGreaterThanOrEqual(44);
  }
  await page.screenshot({ path: test.info().outputPath('do-320.png') });
  const basse = await dessin();
  await nom('C').click();
  await expect(cours.getByText('Richtig: C', { exact: true })).toBeVisible();
  // Le sol le plus haut, au-dessus de la portée, en sombre.
  await expect.poll(dessin).not.toBe(basse);
  await noteLisible(page);
  await page.emulateMedia({ colorScheme: 'dark' });
  await noteLisible(page);
  await page.screenshot({ path: test.info().outputPath('sol-sombre-320.png') });
  await page.emulateMedia({ colorScheme: 'light' });
  const haute = await dessin();
  await nom('G').click();
  await expect(cours.getByText('Richtig: G', { exact: true })).toBeVisible();
  await expect.poll(dessin).not.toBe(haute);
  for (let rang = 2; rang < REPONSES; rang++) {
    const avant = await dessin();
    await nom(rang % 2 === 0 ? 'C' : 'G').click();
    await expect.poll(dessin).not.toBe(avant);
  }

  // À l'heure : le bilan, puis la suite de la séance.
  await expect(cours.getByText(VITESSE, { exact: true })).toBeVisible({ timeout: 40_000 });
  await expect(cours.getByText('100 % richtig', { exact: true })).toBeVisible();
  await expect(cours.getByText('Ziel erreicht (20 pro Minute).', { exact: true })).toBeVisible();
  await sansDefilementHorizontal(page);
  await page.screenshot({ path: test.info().outputPath('bilan-320.png') });
  await cours.getByRole('button', { name: t.suivante, exact: true }).click();
  await expect(cours.getByText(VITESSE, { exact: true })).toHaveCount(0);
  await expect(commencer).toHaveCount(0);

  // La vue d'ensemble redit la vitesse.
  await ouvrirOnglet(page, 'apercu');
  await expect(cours.locator('.vitesses li')).toHaveText(
    'Glockentöne vom Blatt lesen zuletzt 24 pro Minute · Bestwert 24',
  );
  await sansDefilementHorizontal(page);

  // Le réseau revenu, la série part : juste, par choix, avec sa vitesse, et rien de ses notes.
  const envoyes = await journalEnvoye(page);
  expect(envoyes.filter(({ unite }) => unite === TIREE).map(({ resultat }) => resultat)).toEqual([
    { juste: true, mode: 'choix', vitesse: 24 },
  ]);
});
