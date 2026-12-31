/*
 * Voir venir l'examen (lot M27), de bout en bout, sur le cours d'exemple tout en FSRS, l'examen dans
 * quarante jours, et une élève qui a tout vu il y a un mois, sauf un chapitre. « Fortschritt » dit ce
 * qu'elle saura et ce que chaque semaine demande ; la fin d'une séance, à l'étape de révision, invite à
 * un examen blanc : « Pas maintenant » rend la suite d'avant, le bouton ouvre l'examen. À 360 px en
 * allemand, puis à 320 px dans les deux langues.
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`), sur son compte et sa base.
 */
import { expect } from '@playwright/test';
import { formater, TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { preparerCours } from '../../src/domaine/cours/prepare.js';
import type { CoursServi } from '../../src/domaine/cours/servi.js';
import { ajouterJours, jourDe } from '../../src/domaine/journal/temps.js';
import { posablesDuCours } from '../../src/domaine/seances/heute.js';
import { finirUneSeance, ouvrirOnglet } from '../aide-cours.js';
import { test } from '../aide-csp.js';
import { sansDefilementHorizontal } from '../aide-mise-en-page.js';
import { exempleRetouche, pourChaqueEcran } from './compte-neuf.js';
import { rangerDesReponsesPassees } from './reponses-passees.js';

const DANS_QUARANTE_JOURS = ajouterJours(jourDe(new Date().toISOString()), 40);
/** Le début d'une phrase, avant son premier repère. */
const debutDe = (modele: string) => modele.split('{')[0];

pourChaqueEcran((compteNeuf, ecran) => {
  test(`l_estimation_puis_l_invitation_a_un_examen_blanc_${ecran.nom}`, async ({ page }) => {
    test.setTimeout(90_000);
    const t = TEXTES_COURS[ecran.langue];
    await compteNeuf(page, {
      exemple: exempleRetouche(test.info().outputPath('exemple'), [
        ['cours.yaml', 'algorithme: "par-chapitre"', 'algorithme: "fsrs"'],
        ['cours.yaml', '  chapitres: ["n0sq3hfm"]\n', ''],
        ['cours.yaml', 'examen: "2030-06-30"', `examen: "${DANS_QUARANTE_JOURS}"`],
      ]),
    });
    const onglet = page.locator('#onglet-courant');
    await ouvrirOnglet(page, 'progression');
    await expect(onglet, 'trop peu de réponses').toContainText(
      formater(t.projection_trop_tot, { n: 50, reste: 50 }),
    );

    const id = new URL(page.url()).pathname.split('/')[2];
    const servi = (await (await page.request.get(`/api/cours/${id}`)).json()) as CoursServi;
    const vus = posablesDuCours(preparerCours(servi)).filter((_, rang) => rang >= 8);
    expect(vus.length).toBeGreaterThan(50);
    rangerDesReponsesPassees(
      test.info().outputPath('ancrage.sqlite'),
      vus.map((posable) => ({ unite: posable.id, jour: 0 })),
      32,
    );
    await page.reload();

    await ouvrirOnglet(page, 'progression');
    const projection = onglet.locator('.projection');
    await expect(projection).toContainText(debutDe(t.projection_phrase));
    await expect(projection).toContainText(t.charge_titre);
    await sansDefilementHorizontal(page);
    await projection.screenshot({ path: test.info().outputPath('projection.png') });

    await ouvrirOnglet(page, 'heute');
    await finirUneSeance(page, t);
    const versLExamen = onglet.getByRole('button', { name: t.invitation_vers_examen });
    await expect(versLExamen).toBeVisible();
    await sansDefilementHorizontal(page);
    const plusTard = onglet.getByRole('button', { name: t.invitation_pas_maintenant });
    for (const bouton of [versLExamen, plusTard]) {
      expect((await bouton.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    }
    await onglet.screenshot({ path: test.info().outputPath('invitation.png') });
    if (ecran.langue === 'fr') {
      await plusTard.click();
      await expect(versLExamen).toHaveCount(0);
      await expect(onglet.getByRole('button', { name: t.heute_vers_feuilles })).toBeVisible();
    } else {
      await versLExamen.click();
      await expect(page.locator('#onglet-examen')).toHaveAttribute('aria-selected', 'true');
    }
  });
});
