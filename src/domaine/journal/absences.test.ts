import { expect, it } from 'vitest';
import { absenceDeTest } from '../evenements.fixture.js';
import {
  AUCUN_JOUR_LIBRE,
  jourDeSemaine,
  joursLibres,
  reglageDu,
  SANS_ABSENCE,
} from './absences.js';
import type { ReglageDAbsence } from './evenement.js';
import { ajouterJours } from './temps.js';

/*
 * NE PAS METTRE DE `describe` DANS CE FICHIER : voir le commentaire de `../acces.test.ts` (Stryker
 * ne retrouve pas un test placé dans une suite). Données factices, écrites à la main (invariant 7).
 */

let rang = 0;
/** Le réglage posé le `jour`, à midi. */
const poser = (jour: string, resultat: ReglageDAbsence) =>
  absenceDeTest('cm5r8t23', ++rang, `${jour}T12:00:00.000+01:00`, resultat);

/** Les jours libres parmi les `n` à partir de `debut`. */
const parmi = (libre: (jour: string) => boolean, debut: string, n: number) =>
  Array.from({ length: n }, (_, i) => ajouterJours(debut, i)).filter(libre);

it('jour_de_semaine_de_lundi_a_dimanche_avant_comme_apres', () => {
  // Le 21/12/2026 est un lundi ; le 29/12/2025 aussi, avant le lundi de référence.
  for (const lundi of ['2026-12-21', '2025-12-29', '2026-01-05']) {
    const semaine = Array.from({ length: 7 }, (_, i) => jourDeSemaine(ajouterJours(lundi, i)));
    expect(semaine, lundi).toEqual([1, 2, 3, 4, 5, 6, 7]);
  }
  expect(jourDeSemaine('2025-12-28')).toBe(7);
});

it('sans_reglage_aucun_jour_n_est_libre', () => {
  expect(reglageDu([], '2026-12-26')).toEqual({ libre: null, pause: null });
  expect(SANS_ABSENCE).toEqual({ libre: null, pause: null });
  expect(parmi(joursLibres([]), '2026-12-21', 14)).toEqual([]);
  expect(AUCUN_JOUR_LIBRE('2026-12-27')).toBe(false);
});

it('un_jour_libre_vaut_du_jour_ou_il_est_pose_et_chaque_semaine', () => {
  // Posé le dimanche 20 : ce dimanche en est un, pas celui d'avant.
  const libre = joursLibres([poser('2026-12-20', { libre: 7, pause: null })]);
  expect(parmi(libre, '2026-12-07', 28)).toEqual(['2026-12-20', '2026-12-27', '2027-01-03']);
});

it('un_changement_ne_touche_pas_les_jours_passes', () => {
  const absences = [
    poser('2026-12-01', { libre: 7, pause: null }),
    poser('2026-12-15', { libre: 3, pause: null }),
    poser('2026-12-22', { libre: null, pause: null }),
  ];
  expect(parmi(joursLibres(absences), '2026-12-01', 31)).toEqual([
    '2026-12-06',
    '2026-12-13',
    '2026-12-16',
  ]);
  expect(reglageDu(absences, '2026-12-14').libre).toBe(7);
  expect(reglageDu(absences, '2026-12-15').libre).toBe(3);
});

it('le_dernier_reglage_du_jour_l_emporte', () => {
  const absences = [
    poser('2026-12-20', { libre: 7, pause: null }),
    poser('2026-12-20', { libre: 1, pause: null }),
  ];
  expect(parmi(joursLibres(absences), '2026-12-20', 9)).toEqual(['2026-12-21', '2026-12-28']);
});

it('une_pause_ses_deux_bouts_compris_et_arretee_avant_sa_fin', () => {
  const pause = { du: '2026-12-24', au: '2026-12-28' };
  const annoncee = poser('2026-12-20', { libre: null, pause });
  expect(parmi(joursLibres([annoncee]), '2026-12-20', 14)).toEqual([
    '2026-12-24',
    '2026-12-25',
    '2026-12-26',
    '2026-12-27',
    '2026-12-28',
  ]);
  const arretee = poser('2026-12-26', { libre: null, pause: null });
  expect(parmi(joursLibres([annoncee, arretee]), '2026-12-20', 14)).toEqual([
    '2026-12-24',
    '2026-12-25',
  ]);
});
