/*
 * Un cours de langue (lot LG1), de bout en bout, à 360 × 640, sur le cours inventé de
 * `e2e/exemple-langue/` : les libellés nomment les deux langues, une question se demande aussi vers
 * l'allemand, une saisie sans ponctuation est juste, une faute nomme son mot, et un dialogue
 * s'écoute avant de se lire, réplique par réplique. Puis, sur `e2e/exemple-anglais/` (lot LG2), une phrase anglaise se tape
 * en forme longue, une terminaison fausse et une apostrophe oubliée se jugent.
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`), sur son compte et sa base.
 */
import path from 'node:path';
import { expect } from '@playwright/test';
import { textesDuCours } from '../../src/client/cours/textes-cours.js';
import { ouvrirOnglet } from '../aide-cours.js';
import { test } from '../aide-csp.js';
import { blocEtBoutonDansLEcran, sansDefilementHorizontal } from '../aide-mise-en-page.js';
import { DOSSIER_DU_DEPOT, type VersionServie } from './aide-versions.js';
import { compteNeufSurHeute } from './compte-neuf.js';

test.use({ locale: 'fr-FR', viewport: { width: 360, height: 640 } });

const t = textesDuCours('fr', 'de');
const CARTES = 8;
const QUESTION = 'Tu arroses la courge ?';
const PLANTER = 'Je plante un arbre.';

let serveur: VersionServie | undefined;

test.afterEach(async () => {
  await serveur?.arreter();
  serveur = undefined;
});

test('des_phrases_se_tapent_et_un_dialogue_se_lit_dans_un_cours_de_langue', async ({ page }) => {
  test.setTimeout(60_000);
  serveur = await compteNeufSurHeute(page, test.info().outputPath('ancrage.sqlite'), {
    langue: 'fr',
    exemple: path.join(DOSSIER_DU_DEPOT, 'e2e/exemple-langue'),
  });
  const cours = page.locator('.cours');

  await ouvrirOnglet(page, 'cartes');
  const sens = page.getByLabel(t.choix_sens, { exact: true });
  await expect(sens.getByRole('option')).toContainText([t.sens_direct, t.sens_inverse]);
  await sens.selectOption('inverse');
  const saisie = page.getByRole('checkbox', { name: t.cartes_saisie });
  if (!(await saisie.isChecked())) await saisie.check();

  const vues = new Set<string>();
  for (let rang = 0; rang < CARTES && vues.size < 2; rang++) {
    const enonce = (await cours.locator('.card .front').textContent()) ?? '';
    const champ = page.getByLabel(t.cartes_saisie_etiquette, { exact: true });
    const suite = page.getByRole('button', { name: t.cartes_suivante });
    if (enonce === QUESTION) {
      await champ.fill('giesst du den Kurbis');
      await champ.press('Enter');
      await expect(cours.locator('.verdict.ok')).toContainText(t.cartes_frappe);
      vues.add(enonce);
    } else if (enonce === PLANTER) {
      await champ.fill('Ich pflanze eine Baum');
      await champ.press('Enter');
      await expect(cours.locator('.verdict.near small')).toContainText('einen');
      await blocEtBoutonDansLEcran(page, cours.locator('.verdict'), suite, 'le mot en cause');
      await page.screenshot({ path: test.info().outputPath('mot-en-cause.png') });
      vues.add(enonce);
    } else {
      await champ.press('Enter');
    }
    await suite.click();
  }
  expect(vues.size, 'les deux phrases posées vers l’allemand').toBe(2);

  // Le dialogue s'écoute d'abord : sa question se pose sans le texte, qui se montre ensuite.
  await ouvrirOnglet(page, 'textes');
  await expect(cours.locator('.report')).toHaveCount(0);
  await page.getByRole('button', { name: t.textes_ecouter }).click();
  const son = cours.locator('audio');
  await expect
    .poll(() => son.evaluate((audio: HTMLAudioElement) => audio.duration))
    .toBeGreaterThan(5);
  await sansDefilementHorizontal(page);
  await page.screenshot({ path: test.info().outputPath('a-l-oreille.png') });
  await cours.getByRole('button', { name: 'Ein Igel' }).click();
  await expect(cours.locator('.report br')).toHaveCount(3);
  await sansDefilementHorizontal(page);
  await page.screenshot({ path: test.info().outputPath('dialogue.png') });
});

test('des_phrases_se_tapent_en_anglais', async ({ page }) => {
  test.setTimeout(60_000);
  const anglais = textesDuCours('fr', 'en');
  serveur = await compteNeufSurHeute(page, test.info().outputPath('ancrage.sqlite'), {
    langue: 'fr',
    exemple: path.join(DOSSIER_DU_DEPOT, 'e2e/exemple-anglais'),
  });
  const cours = page.locator('.cours');
  await ouvrirOnglet(page, 'cartes');
  const sens = page.getByLabel(anglais.choix_sens, { exact: true });
  await expect(sens.getByRole('option')).toContainText([
    'Anglais → français',
    'Français → anglais',
  ]);
  await sens.selectOption('inverse');
  const saisie = page.getByRole('checkbox', { name: anglais.cartes_saisie });
  if (!(await saisie.isChecked())) await saisie.check();

  const saisies: Record<string, { tape: string; verdict: string; mot?: string }> = {
    'Je peins une grenouille.': { tape: 'I am painting a frog', verdict: '.verdict.ok' },
    'Le hibou a deux cuillères.': {
      tape: 'The owl has two spoon',
      verdict: '.verdict.near small',
      mot: 'spoons',
    },
    'Il pleut sur l’étang.': {
      tape: 'Its raining on the pond',
      verdict: '.verdict.near small',
      mot: 'It’s',
    },
  };
  for (let rang = 0; rang < 3; rang++) {
    const enonce = (await cours.locator('.card .front').textContent()) ?? '';
    const { tape, verdict, mot } = saisies[enonce];
    delete saisies[enonce];
    const champ = page.getByLabel(anglais.cartes_saisie_etiquette, { exact: true });
    await champ.fill(tape);
    await champ.press('Enter');
    await expect(cours.locator(verdict)).toContainText(mot ?? '');
    if (mot !== undefined) {
      await page.screenshot({ path: test.info().outputPath(`anglais-${rang}.png`) });
    }
    await sansDefilementHorizontal(page);
    await page.getByRole('button', { name: anglais.cartes_suivante }).click();
  }
  expect(Object.keys(saisies)).toEqual([]);
});
