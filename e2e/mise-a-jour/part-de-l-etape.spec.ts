/*
 * La part de la journée que garde l'étape en cours (lot M25), de bout en bout, dans « Heute ». Sur le
 * cours d'exemple, un compte a commencé il y a dix jours : trente éléments, dix par jour, tous à
 * revoir, et la semaine 2 du planning ouverte depuis trois jours, sans aucune de ses cartes vue. Son
 * habitude ne tient que vingt éléments. La journée n'en pose pas plus, et les cartes neuves de la
 * semaine sont dans la première série, au lieu d'attendre la fin du retard. À 360 px en allemand, puis
 * à 320 px dans les deux langues : le message y est le plus long de « Heute ».
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`), sur son compte et sa base.
 */
import { expect } from '@playwright/test';
import { formater, TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { preparerCours } from '../../src/domaine/cours/prepare.js';
import type { CoursServi } from '../../src/domaine/cours/servi.js';
import { posablesDuCours, TAILLE_DE_SEANCE } from '../../src/domaine/seances/heute.js';
import { planningDuCours } from '../../src/domaine/seances/planning.js';
import { test } from '../aide-csp.js';
import { sansDefilementHorizontal } from '../aide-mise-en-page.js';
import type { VersionServie } from './aide-versions.js';
import { compteNeufDeLEcran, ECRANS_DE_MESURE, reglagesDe } from './compte-neuf.js';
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

for (const ecran of ECRANS_DE_MESURE) {
  test.describe(ecran.nom, () => {
    test.use(reglagesDe(ecran));

    test(`un_jour_charge_garde_une_part_aux_cartes_de_la_semaine_${ecran.nom}`, async ({
      page,
    }) => {
      const t = TEXTES_COURS[ecran.langue];
      serveur = await compteNeufDeLEcran(page, ecran);
      const base = test.info().outputPath('ancrage.sqlite');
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
        base,
        vus.map((posable, rang) => ({ unite: posable.id, jour: Math.floor(rang / PAR_JOUR) })),
        JOURS_DE_JOURNAL,
      );
      await page.reload();

      const revisions = TAILLE_DE_SEANCE - NEUVES_PAR_JOUR;
      const onglet = page.locator('#onglet-courant');
      await expect(onglet).toContainText(
        formater(t.heute_portion, { n: 3 * PAR_JOUR - revisions }),
      );
      await expect(onglet).toContainText(formater(t.heute_portion_neues, { etape: SEMAINE_2 }));
      await expect(onglet).toContainText(
        formater(t.heute_compte, { dues: revisions, neues: NEUVES_PAR_JOUR }),
      );
      await sansDefilementHorizontal(page);
      await page.screenshot({ path: test.info().outputPath('jour-charge.png') });
    });
  });
}
