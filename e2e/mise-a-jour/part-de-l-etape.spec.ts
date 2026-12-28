/*
 * La part de la journée que garde l'étape en cours (lot M25), de bout en bout, dans « Heute ». Sur le
 * cours d'exemple, un compte a commencé il y a dix jours : trente éléments, dix par jour, tous à
 * revoir, et la semaine 2 du planning ouverte depuis trois jours, sans aucune de ses cartes vue. Son
 * habitude ne tient que vingt éléments. La journée n'en pose pas plus, et les cartes neuves de la
 * semaine sont dans la première série, au lieu d'attendre la fin du retard. À 360 px en allemand, puis
 * à 320 px dans les deux langues : le message y est le plus long de « Heute ». Le même jour, l'examen
 * du cours dix jours plus tard : ces révisions le préparent, et l'écran ne parle plus de retard.
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`), sur son compte et sa base.
 */
import { expect, type Page } from '@playwright/test';
import { formater, TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { preparerCours } from '../../src/domaine/cours/prepare.js';
import type { CoursServi } from '../../src/domaine/cours/servi.js';
import { ajouterJours, jourDe } from '../../src/domaine/journal/temps.js';
import { posablesDuCours, TAILLE_DE_SEANCE } from '../../src/domaine/seances/heute.js';
import { planningDuCours } from '../../src/domaine/seances/planning.js';
import { test } from '../aide-csp.js';
import { sansDefilementHorizontal } from '../aide-mise-en-page.js';
import type { VersionServie } from './aide-versions.js';
import {
  compteNeufDeLEcran,
  ECRANS_DE_MESURE,
  type EcranDeMesure,
  exempleRetouche,
  reglagesDe,
} from './compte-neuf.js';
import { rangerDesReponsesPassees } from './reponses-passees.js';

const PAR_JOUR = 10;
const JOURS_DE_JOURNAL = 10;
/** La semaine 2 du planning de l'exemple : 8 cartes, dans les deux sens, à voir en quatre jours. */
const SEMAINE_2 = 'Woche 2 – Zutaten';
const NEUVES_PAR_JOUR = 4;

let serveur: VersionServie | undefined;

test.afterEach(async () => {
  await serveur?.arreter();
  serveur = undefined;
});

const REVISIONS = TAILLE_DE_SEANCE - NEUVES_PAR_JOUR;

/** Le jour de l'examen dans la variante de l'exemple, `AAAA-MM-JJ` : dans dix jours. */
const DANS_DIX_JOURS = ajouterJours(jourDe(new Date().toISOString()), 10);

/** Le compte commencé il y a dix jours, sur « Heute », avec ses trente éléments à revoir. */
async function ouvrirUnJourCharge(page: Page, ecran: EcranDeMesure, exemple?: string) {
  serveur = await compteNeufDeLEcran(page, ecran, { exemple });
  const id = new URL(page.url()).pathname.split('/')[2];
  const servi = (await (await page.request.get(`/api/cours/${id}`)).json()) as CoursServi;
  const cours = preparerCours(servi);
  expect(planningDuCours(servi)?.etapes[1]?.titre).toBe(SEMAINE_2);

  // Le premier chapitre, puis ce qui n'est pas une carte : la semaine 2 reste neuve.
  const [premier] = cours.unites;
  const vus = posablesDuCours(cours)
    .filter((p) => p.genre !== 'carte' || p.unite.module === premier.module)
    .slice(0, 3 * PAR_JOUR);
  expect(vus).toHaveLength(3 * PAR_JOUR);
  rangerDesReponsesPassees(
    test.info().outputPath('ancrage.sqlite'),
    vus.map((posable, rang) => ({ unite: posable.id, jour: Math.floor(rang / PAR_JOUR) })),
    JOURS_DE_JOURNAL,
  );
  await page.reload();
}

for (const ecran of ECRANS_DE_MESURE) {
  test.describe(ecran.nom, () => {
    test.use(reglagesDe(ecran));
    const t = TEXTES_COURS[ecran.langue];
    const compte = formater(t.heute_compte, { dues: REVISIONS, neues: NEUVES_PAR_JOUR });
    const neuves = formater(t.heute_portion_neues, { etape: SEMAINE_2 });
    const enAttente = { n: 3 * PAR_JOUR - REVISIONS };

    test(`un_jour_charge_garde_une_part_aux_cartes_de_la_semaine_${ecran.nom}`, async ({
      page,
    }) => {
      await ouvrirUnJourCharge(page, ecran);
      const onglet = page.locator('#onglet-courant');
      await expect(onglet).toContainText(formater(t.heute_portion, enAttente));
      await expect(onglet).toContainText(neuves);
      await expect(onglet).toContainText(compte);
      await sansDefilementHorizontal(page);
      await page.screenshot({ path: test.info().outputPath('jour-charge.png') });
    });

    test(`a_dix_jours_de_l_examen_un_jour_charge_le_prepare_${ecran.nom}`, async ({ page }) => {
      const exemple = exempleRetouche(test.info().outputPath('exemple'), [
        ['cours.yaml', 'examen: "2030-06-30"', `examen: "${DANS_DIX_JOURS}"`],
      ]);
      await ouvrirUnJourCharge(page, ecran, exemple);
      const onglet = page.locator('#onglet-courant');
      const reste = formater(t.heute_portion_rest, enAttente);
      await expect(onglet).toContainText(`${t.heute_portion_pruefung} ${reste} ${neuves}`);
      await expect(onglet).toContainText(compte);
      await expect(onglet).not.toContainText(formater(t.heute_portion, enAttente));
      await sansDefilementHorizontal(page);
      await page.screenshot({ path: test.info().outputPath('avant-l-examen.png') });
    });
  });
}
