import { expect, it } from 'vitest';
import { coursServiDeTest } from '../../domaine/cours/cours.fixture.js';
import { preparerCours } from '../../domaine/cours/prepare.js';
import { reponseDeTest, serieDeTest } from '../../domaine/evenements.fixture.js';
import { etatTenu } from '../../domaine/progression/etat-tenu.js';
import { posablesDuCours } from '../../domaine/seances/heute.js';
import { rejeuDuCours } from './ordonnanceur-du-cours.js';
import { rebellesDuCours } from './rebelles-du-cours.js';

/* Une carte tirée n'est jamais rebelle (lot MU2). Données inventées. */

const TIREE = 'c1000001';
const AUTRE = 'c1000002';
const JOUR = '2026-10-17';

it('une_carte_tiree_souvent_manquee_n_est_pas_rebelle_une_autre_l_est', () => {
  const servi = coursServiDeTest();
  const tirage = { portee: 'sol' as const, de: 'C', a: 'G', secondes: 30, seuil: 20 };
  const rebelles = (tiree: boolean) => {
    const cours = preparerCours({
      ...servi,
      modules: servi.modules.map((module) =>
        module.type === 'cartes'
          ? {
              ...module,
              cartes: module.cartes.map((carte) =>
                tiree && carte.id === TIREE ? { ...carte, musique: { tirage } } : carte,
              ),
            }
          : module,
      ),
    });
    // Une faute ne compte qu'après une première réponse juste, et une fois par jour.
    const journal = Array.from({ length: 7 }, (_, i) => [
      serieDeTest(2 * i, TIREE, i === 0, 5, `2026-10-0${i + 1}T10:00:00.000+02:00`),
      reponseDeTest(2 * i + 1, AUTRE, i === 0, `2026-10-0${i + 1}T10:01:00.000+02:00`),
    ]).flat();
    const tenu = etatTenu(journal, rejeuDuCours(cours));
    return [
      ...rebellesDuCours(cours, posablesDuCours(cours), tenu.fautes, tenu.journal, JOUR).rebelles,
    ];
  };
  expect(rebelles(false).sort()).toEqual([TIREE, AUTRE]);
  expect(rebelles(true)).toEqual([AUTRE]);
});
