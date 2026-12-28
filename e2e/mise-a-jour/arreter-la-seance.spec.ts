/*
 * L'arrêt de la séance du jour (M12), de bout en bout : sur le cours d'exemple, un compte neuf
 * répond à une question de « Heute », puis arrête la séance par le lien sous la question. L'écran
 * de fin dit combien d'éléments restent, et « Nächste Runde » les reprend.
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`) : il lui faut un compte neuf
 * sur une base à lui (`compteNeufSurHeute`).
 */
import { expect } from '@playwright/test';
import { formater, TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { compteDeHeute, repondreALaTete, resultatDeHeute } from '../aide-cours.js';
import { test } from '../aide-csp.js';
import type { VersionServie } from './aide-versions.js';
import { compteNeufSurHeute } from './compte-neuf.js';

// Les écrans en allemand, comme sur le téléphone de l'apprenante.
test.use({ locale: 'de-DE' });

const deCours = TEXTES_COURS.de;

let serveur: VersionServie | undefined;

test.afterEach(async () => {
  await serveur?.arreter();
  serveur = undefined;
});

test('arreter_la_seance_laisse_le_reste_pour_la_suite', async ({ page }) => {
  test.setTimeout(90_000);
  const cours = page.locator('#onglet-courant');
  const arreter = cours.getByRole('button', { name: deCours.heute_arreter });

  await test.step('1. un compte neuf arrive sur « Heute »', async () => {
    serveur = await compteNeufSurHeute(page, test.info().outputPath('ancrage.sqlite'));
    // Avant toute réponse, pas de lien.
    await expect(cours.locator('.card').first()).toBeVisible();
    await expect(arreter).toHaveCount(0);
  });

  let laisses = 0;
  await test.step('2. une réponse, puis le lien d’arrêt', async () => {
    // La réponse, juste ou fausse, et le passage à la question suivante.
    await repondreALaTete(page);
    // La file a avancé : le compte le dit, une fois l'écran redessiné.
    await expect.poll(async () => (await compteDeHeute(page)).faites).toBe(1);
    await expect(arreter).toBeVisible();
    await expect(cours.getByText(deCours.heute_arreter_suite)).toBeVisible();
    // Une faute fait revenir l'élément en fin de file : le nombre laissé se lit juste avant.
    laisses = (await compteDeHeute(page)).restantes;
    expect(laisses, 'des éléments restent').toBeGreaterThan(1);

    await arreter.click();
  });

  await test.step('3. l’écran de fin dit ce qui reste, et rien n’est jugé', async () => {
    await expect(cours.getByRole('heading', { name: deCours.heute_arretee })).toBeVisible();
    // Sous le titre, les jours de suite (U2-D28) : un compte neuf en est à son premier jour.
    await expect(cours.locator('.done h2 + .serie')).toHaveText(deCours.progression_serie_1);
    await expect(cours).toContainText(formater(deCours.heute_laisses_n, { n: laisses }));
    // Le bilan compte l'élément répondu, une fois, même revenu en fin de file.
    expect((await resultatDeHeute(page))?.faites).toBe(1);
  });

  await test.step('4. « Nächste Runde » reprend les éléments laissés', async () => {
    await cours.getByRole('button', { name: deCours.heute_encore }).click();
    await expect(cours.getByRole('heading', { name: deCours.heute_arretee })).toHaveCount(0);
    const compte = await compteDeHeute(page);
    // La ligne garde la réponse de la ronde d'avant : elle compte les réponses du jour (U1, partie D).
    expect(compte.faites, 'réponses du jour').toBe(1);
    expect(compte.restantes, 'la file de la ronde suivante').toBe(laisses);
  });
});
