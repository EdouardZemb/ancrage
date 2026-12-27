/*
 * L'invitation à poser l'application sur l'écran d'accueil (lot U2, U2-D29 et U2-D30), de bout en
 * bout, à 360 × 640 : à la fin d'une séance faite dans la page, sur le cours d'exemple, la ligne
 * paraît tout en bas ; refermée, l'appareil s'en souvient, même après la déconnexion. Là où le
 * navigateur offre l'installation, un bouton la lance.
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`) : il lui faut un compte neuf
 * sur une base à lui (`compteNeufSurHeute`).
 */
import { expect, type Page } from '@playwright/test';
import { TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { textes } from '../../src/client/textes.js';
import { repondreALaTete } from '../aide-cours.js';
import { test } from '../aide-csp.js';
import type { VersionServie } from './aide-versions.js';
import { compteNeufSurHeute } from './compte-neuf.js';

// Les écrans en allemand, sur un petit téléphone.
test.use({ locale: 'de-DE', viewport: { width: 360, height: 640 } });

const deCours = TEXTES_COURS.de;
const de = textes.de;
const CLE = 'ancrage.installation';

let serveur: VersionServie | undefined;

test.afterEach(async () => {
  await serveur?.arreter();
  serveur = undefined;
});

/**
 * Une réponse à la question du moment, puis la fin de la séance : arrêtée par son lien, ou finie
 * d'elle-même si la réponse était la dernière de la série. Dans les deux cas, l'écran de fin est là.
 */
async function finirUneSeance(page: Page): Promise<void> {
  const cours = page.locator('#onglet-courant');
  await expect(cours.locator('.card').first()).toBeVisible();
  await repondreALaTete(page);
  const arreter = cours.getByRole('button', { name: deCours.heute_arreter });
  const fin = cours.locator('.done');
  await expect(arreter.or(fin).first()).toBeVisible();
  if (await arreter.isVisible()) await arreter.click();
  await expect(fin).toBeVisible();
}

const cleDeLAppareil = (page: Page) => page.evaluate((cle) => localStorage.getItem(cle), CLE);

test('l_invitation_parait_a_la_fin_d_une_seance_et_ne_revient_pas_une_fois_refermee', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const invitation = page.locator('#onglet-courant .installer');
  const fermer = invitation.getByRole('button', { name: de.installer_fermer });

  await test.step('1. à la fin de la séance d’un compte neuf, la ligne est tout en bas', async () => {
    serveur = await compteNeufSurHeute(page, test.info().outputPath('ancrage.sqlite'));
    await expect(page.locator('#onglet-courant .card').first()).toBeVisible();
    await expect(invitation).toHaveCount(0);

    await finirUneSeance(page);

    await expect(invitation).toContainText(de.installer_phrase);
    // Le dernier élément de l'écran de fin.
    expect(
      await invitation.evaluate((ligne) => ligne.parentElement?.lastElementChild === ligne),
    ).toBe(true);
    // De quoi la refermer, sous le doigt.
    const boite = await fermer.boundingBox();
    expect(boite?.height, 'hauteur du bouton de fermeture').toBeGreaterThanOrEqual(44);
    expect(await cleDeLAppareil(page)).toBeNull();
  });

  await test.step('2. au rechargement, l’écran de fin est parti, et l’invitation avec lui', async () => {
    await page.reload();
    await expect(page.locator('#onglet-courant .card').first()).toBeVisible();
    await expect(invitation).toHaveCount(0);
  });

  await test.step('3. refermée, elle ne revient pas à la fin de la série suivante', async () => {
    await finirUneSeance(page);
    await fermer.click();
    await expect(invitation).toHaveCount(0);
    expect(await cleDeLAppareil(page)).toBe('1');

    await page
      .locator('#onglet-courant')
      .getByRole('button', { name: deCours.heute_encore })
      .click();
    await finirUneSeance(page);
    await expect(invitation).toHaveCount(0);
  });

  await test.step('4. la déconnexion garde la clé de l’appareil', async () => {
    await page.goto('/compte');
    await page.getByRole('button', { name: de.deconnexion, exact: true }).click();
    await expect(page.getByRole('button', { name: de.connexion_bouton })).toBeVisible();
    expect(await cleDeLAppareil(page)).toBe('1');
  });
});

test('la_ou_le_navigateur_offre_l_installation_un_bouton_la_lance', async ({ page }) => {
  test.setTimeout(90_000);
  const invitation = page.locator('#onglet-courant .installer');
  serveur = await compteNeufSurHeute(page, test.info().outputPath('ancrage.sqlite'));
  await expect(page.locator('#onglet-courant .card').first()).toBeVisible();

  // L'offre du navigateur, factice : celle de Chromium ne vient pas à la demande.
  await page.evaluate(() => {
    const offre = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt: async () => {
        document.documentElement.dataset.installationLancee = 'oui';
      },
    });
    window.dispatchEvent(offre);
  });
  await finirUneSeance(page);

  const installer = invitation.getByRole('button', { name: de.installer_bouton });
  await expect(installer).toBeVisible();
  expect((await installer.boundingBox())?.height, 'hauteur du bouton').toBeGreaterThanOrEqual(44);
  // Le bouton remplace la phrase du geste.
  await expect(invitation).not.toContainText(de.installer_menu);
  await installer.click();

  await expect(invitation).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.dataset.installationLancee)).toBe(
    'oui',
  );
  expect(await cleDeLAppareil(page)).toBe('1');
});
