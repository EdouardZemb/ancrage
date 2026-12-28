/*
 * La part de la journée que garde l'étape en cours (lot M25), de bout en bout, dans « Heute ». Sur le
 * cours d'exemple, un compte a commencé il y a dix jours : trente éléments, dix par jour, tous à
 * revoir, et la semaine 2 du planning ouverte depuis trois jours, sans aucune de ses cartes vue. Son
 * habitude ne tient que vingt éléments. La journée n'en pose pas plus, et les cartes neuves de la
 * semaine sont dans la première série, mêlées aux révisions, au lieu d'attendre la fin du retard.
 *
 * Il tourne avec les tests des deux versions (`pnpm e2e:mise-a-jour`), sur son compte et sa base.
 */
import { expect } from '@playwright/test';
import { formater, TEXTES_COURS } from '../../src/client/cours/textes-cours.js';
import { preparerCours } from '../../src/domaine/cours/prepare.js';
import type { CoursServi } from '../../src/domaine/cours/servi.js';
import { posablesDuCours, TAILLE_DE_SEANCE } from '../../src/domaine/seances/heute.js';
import { planningDuCours } from '../../src/domaine/seances/planning.js';
import { compteDeHeute } from '../aide-cours.js';
import { test } from '../aide-csp.js';
import type { VersionServie } from './aide-versions.js';
import { compteNeufSurHeute, rangerDesReponsesPassees } from './compte-neuf.js';

test.use({ locale: 'de-DE' });

const t = TEXTES_COURS.de;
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

test('un_jour_charge_garde_une_part_aux_cartes_de_la_semaine', async ({ page }) => {
  const base = test.info().outputPath('ancrage.sqlite');
  serveur = await compteNeufSurHeute(page, base);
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
    JOURS_DE_JOURNAL,
    vus.map((posable, rang) => ({ unite: posable.id, jour: Math.floor(rang / PAR_JOUR) })),
  );
  await page.reload();

  const revisions = TAILLE_DE_SEANCE - NEUVES_PAR_JOUR;
  const onglet = page.locator('#onglet-courant');
  await expect(onglet).toContainText(formater(t.heute_portion, { n: 3 * PAR_JOUR - revisions }));
  await expect(onglet).toContainText(formater(t.heute_portion_neues, { etape: SEMAINE_2 }));
  expect(await compteDeHeute(page)).toEqual({
    dues: revisions,
    neues: NEUVES_PAR_JOUR,
    faites: 0,
    restantes: TAILLE_DE_SEANCE,
  });
});
