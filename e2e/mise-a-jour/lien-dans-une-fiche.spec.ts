/*
 * Le lien d'une tâche de fiche (ancrage#495), de bout en bout, sur le cours d'exemple, dont la
 * dernière tâche de `exemple-contenu/kueche/feuilles/blatt-01.yaml` en porte un : rien ne part vers
 * le site avant le geste ; le lien s'ouvre dans une autre page, et la fiche garde la tâche et la
 * réponse écrite ; hors ligne, il dit qu'il demande une connexion ; la correction le montre aussi.
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`) : il lui faut un compte neuf
 * sur une base à lui (`compteNeufSurHeute`).
 */
import { expect } from '@playwright/test';
import { TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { ouvrirOnglet, rendreLaFicheNeuve } from '../aide-cours.js';
import { test } from '../aide-csp.js';
import { sansDefilementHorizontal } from '../aide-mise-en-page.js';
import type { VersionServie } from './aide-versions.js';
import { compteNeufSurHeute } from './compte-neuf.js';

test.use({ locale: 'de-DE' });

const t = TEXTES_COURS.de;
const ADRESSE = 'https://example.org/gemuese-ruesten';

let serveur: VersionServie | undefined;

test.afterEach(async () => {
  await serveur?.arreter();
  serveur = undefined;
});

test('le_lien_d_une_tache_s_ouvre_a_cote_et_la_fiche_reste_en_cours', async ({ page }) => {
  test.setTimeout(90_000);
  // Le site n'existe pas pour le test : il répond une page vide, et chaque requête est comptée.
  const requetes: string[] = [];
  await page.context().route('https://example.org/**', async (route) => {
    requetes.push(route.request().url());
    await route.fulfill({ contentType: 'text/html', body: '<title>Ruesten</title>' });
  });
  serveur = await compteNeufSurHeute(page, test.info().outputPath('ancrage.sqlite'));
  const tache = page.locator('.cours .tache');
  const lien = tache.getByRole('link', { name: 'Anleitung zum Rüsten ansehen example.org' });

  await ouvrirOnglet(page, 'feuilles');
  const fiche = page.locator('.cours .chap').filter({ hasText: 'Arbeitsblatt 1 – ' });
  await rendreLaFicheNeuve(page, fiche, async () => {
    await expect(lien).toHaveCount(0);
    await page.getByRole('button', { name: /^Schritt 8 von/ }).tap();
    await tache.getByRole('textbox').fill('Wegen der Erde.');

    for (const largeur of [412, 320]) {
      await page.setViewportSize({ width: largeur, height: 700 });
      expect((await lien.boundingBox())?.height).toBeGreaterThanOrEqual(44);
      await sansDefilementHorizontal(page);
    }
    expect(requetes, 'aucune requête avant le geste').toEqual([]);

    const ouverture = page.waitForEvent('popup');
    await lien.tap();
    const autre = await ouverture;
    await expect(autre).toHaveURL(ADRESSE);
    expect(await autre.evaluate(() => [window.opener, document.referrer])).toEqual([null, '']);
    await autre.close();
    expect(requetes).toEqual([ADRESSE]);

    await expect(tache.getByRole('textbox')).toHaveValue('Wegen der Erde.');
    await expect(page.getByText(t.feuilles_lien_hors_ligne)).toHaveCount(0);
    await page.context().setOffline(true);
    await expect(page.getByText(t.feuilles_lien_hors_ligne)).toBeVisible();
    await sansDefilementHorizontal(page);
    await page.context().setOffline(false);
    await expect(page.getByText(t.feuilles_lien_hors_ligne)).toHaveCount(0);
  });

  // La correction le montre sous la consigne de sa tâche, et refaire la fiche aussi.
  await expect(lien).toHaveCount(1);
  await sansDefilementHorizontal(page);
  await page.getByRole('button', { name: t.feuilles_zurueck, exact: true }).first().tap();
  await fiche.getByRole('button', { name: t.feuilles_neu_beginnen, exact: true }).tap();
  await page.getByRole('button', { name: /^Schritt 8 von/ }).tap();
  await expect(lien).toHaveCount(1);
});
