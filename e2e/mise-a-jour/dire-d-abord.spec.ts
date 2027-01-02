/*
 * Dire d'abord la réponse d'une définition manquée (lot M33), de bout en bout : la carte du cours
 * d'exemple, manquée il y a vingt jours, porte l'invitation à la place de l'indice, et se retourne
 * comme les autres. À 360 px en allemand, puis à 320 px dans les deux langues.
 */
import { expect } from '@playwright/test';
import { TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { jugerLaCarteRetournee, ouvrirOnglet } from '../aide-cours.js';
import { test } from '../aide-csp.js';
import { sansDefilementHorizontal } from '../aide-mise-en-page.js';
import { pourChaqueEcran } from './compte-neuf.js';
import { rangerDesReponsesPassees } from './reponses-passees.js';

/** « Schwingbesen », du terme à la définition. */
const DEFINITION = 'xyv4pn7g';

pourChaqueEcran((compteNeuf, ecran) => {
  test(`une_definition_manquee_invite_a_la_dire_${ecran.nom}`, async ({ page }) => {
    const t = TEXTES_COURS[ecran.langue];
    await compteNeuf(page);
    rangerDesReponsesPassees(
      test.info().outputPath('ancrage.sqlite'),
      [{ unite: DEFINITION, jour: 0, faute: 'article' }],
      20,
    );
    await page.reload();
    // Son chapitre, un seul sens : la carte due est mêlée à des neuves, qui se retournent et ne portent que l'indice.
    await ouvrirOnglet(page, 'cartes');
    for (const label of ['1 · Küchengeräte', t.sens_direct]) {
      await page
        .getByRole('combobox')
        .filter({ has: page.getByRole('option', { name: label, exact: true }) })
        .selectOption({ label });
    }
    const carte = page.locator('#onglet-courant .card.flip');
    const indice = carte.locator('.hint');
    await expect(carte).toBeVisible();
    for (let rang = 0; rang < 20; rang++) {
      if ((await carte.innerText()).includes('Schwingbesen')) break;
      await expect(indice).toHaveText(t.cartes_indice);
      await carte.click();
      await jugerLaCarteRetournee(page, true, t);
    }
    await expect(carte).toContainText('Schwingbesen');
    await expect(indice).toHaveText(`${t.cartes_dire_d_abord}${t.cartes_dire_d_abord_suite}`);
    await sansDefilementHorizontal(page);
    await page.screenshot({ path: test.info().outputPath('dire-d-abord.png') });

    // Le geste ne change pas : toucher retourne, et la réponse se juge.
    await carte.click();
    await jugerLaCarteRetournee(page, true, t);
    await expect(page.getByText(t.cartes_dire_d_abord)).toHaveCount(0);
  });
});
