import { expect, it } from 'vitest';
import { reponseDeTest } from '../evenements.fixture.js';
import type { EtatUnite } from '../progression/etat.js';
import {
  avecLesEntrees,
  entreesDesPoints,
  POINTS_NEUFS_PAR_JOUR,
  pointsDuJour,
} from './points-etales.js';

/* Données factices, écrites à la main (invariant 7). */

const points = Array.from({ length: 30 }, (_, n) => `p${n}`);
const TOUS = new Set(points);
const etat = (echeance: string | null): EtatUnite => ({
  boite: 1,
  echeance,
  justes: 1,
  fausses: 0,
});

/** Une réponse juste à chacun de `points[du]` à `points[au - 1]`, le `jour`. */
const repondre = (du: number, au: number, jour: string) =>
  points.slice(du, au).map((unite, n) => reponseDeTest(du + n, unite, true, jour));
const entrees = (evenements: ReturnType<typeof repondre>) =>
  [...entreesDesPoints(TOUS, evenements)].map(([, { entre }]) => entre);
const fois = (n: number, jour: string) => Array.from({ length: n }, () => jour);

it('dix_points_entrent_par_jour_dans_l_ordre_ou_ils_ont_ete_vus', () => {
  expect(POINTS_NEUFS_PAR_JOUR).toBe(10);
  expect(entrees(repondre(0, 25, '2026-10-17'))).toEqual([
    ...fois(10, '2026-10-17'),
    ...fois(10, '2026-10-18'),
    ...fois(5, '2026-10-19'),
  ]);
});

it('un_jour_de_plus_prend_la_suite_de_la_file_et_un_jour_plus_loin_repart_de_dix', () => {
  // Douze le 17, puis douze le 18 : la file du 17 a pris deux des places du 18.
  const suite = [...repondre(0, 12, '2026-10-17'), ...repondre(12, 24, '2026-10-18')];
  expect(entrees(suite)).toEqual([
    ...fois(10, '2026-10-17'),
    ...fois(10, '2026-10-18'),
    ...fois(4, '2026-10-19'),
  ]);
  const plusLoin = [...repondre(0, 12, '2026-10-17'), ...repondre(12, 24, '2026-10-20')];
  expect(entrees(plusLoin).slice(12)).toEqual([
    ...fois(10, '2026-10-20'),
    ...fois(2, '2026-10-21'),
  ]);
});

it('seules_comptent_les_reponses_aux_points_hors_pre_test', () => {
  const journal = [
    reponseDeTest(0, 'une-carte', true, '2026-10-17'),
    { ...reponseDeTest(1, 'p0', true, '2026-10-17'), resultat: { juste: true, mode: 'pretest' } },
    reponseDeTest(2, 'p1', true, '2026-10-17'),
    { ...reponseDeTest(3, 'p2', true, '2026-10-17'), type: 'examen' },
  ] as ReturnType<typeof repondre>;
  expect([...entreesDesPoints(TOUS, journal).keys()]).toEqual(['p1']);
});

it('un_point_revu_un_autre_jour_est_deja_en_revision', () => {
  const journal = [
    ...repondre(0, 3, '2026-10-17'),
    reponseDeTest(50, 'p0', false, '2026-10-17'),
    reponseDeTest(51, 'p1', true, '2026-10-18'),
  ];
  const lues = entreesDesPoints(TOUS, journal);
  expect(points.slice(0, 3).map((id) => lues.get(id)?.revu)).toEqual([false, true, false]);
});

it('l_echeance_d_un_point_en_attente_recule_d_autant_de_jours', () => {
  const journal = repondre(0, 22, '2026-10-17');
  const etats = new Map([
    ...points.slice(0, 22).map((id) => [id, etat('2026-10-19')] as const),
    ['une-carte', etat('2026-10-18')] as const,
  ]);
  const lues = avecLesEntrees(etats, entreesDesPoints(TOUS, journal));
  expect(['p0', 'p9', 'p10', 'p20', 'une-carte'].map((id) => lues.get(id)?.echeance)).toEqual([
    '2026-10-19',
    '2026-10-19',
    '2026-10-20',
    '2026-10-21',
    '2026-10-18',
  ]);
  // Rien d'autre ne change, pas même l'ordre des unités.
  expect(lues.get('p10')).toEqual(etat('2026-10-20'));
  expect([...lues.keys()]).toEqual([...etats.keys()]);
});

it('revu_neuf_ou_rendu_apres_l_examen_un_point_garde_son_echeance', () => {
  const journal = [...repondre(0, 13, '2026-10-17'), reponseDeTest(51, 'p10', true, '2026-10-18')];
  const etats = new Map([
    ['p10', etat('2026-10-25')],
    ['p11', etat(null)],
    ['p12', etat('2026-10-19')],
  ]);
  const entrees = entreesDesPoints(TOUS, journal);
  // Le 20 est le jour de l'examen : reculé jusque-là, le point ne reviendrait pas à temps.
  expect(avecLesEntrees(etats, entrees, '2026-10-20')).toBe(etats);
  const laVeille = avecLesEntrees(etats, entrees, '2026-10-21');
  expect([...laVeille.values()].map(({ echeance }) => echeance)).toEqual([
    '2026-10-25',
    null,
    '2026-10-20',
  ]);
});

it('rien_ne_bouge_pour_un_point_entre_le_jour_meme_revu_ou_sans_etat', () => {
  const journal = [...repondre(0, 12, '2026-10-17'), reponseDeTest(51, 'p10', true, '2026-10-18')];
  // `p11` attend, mais n'a pas d'état.
  const etats = new Map(['p0', 'p10'].map((id) => [id, etat('2026-10-25')]));
  expect(avecLesEntrees(etats, entreesDesPoints(TOUS, journal))).toBe(etats);
});

it('l_ecran_dit_les_points_du_jour_et_ceux_qui_attendent', () => {
  const journal = repondre(0, 25, '2026-10-17');
  const le = (jour: string, plus = journal) => pointsDuJour(entreesDesPoints(TOUS, plus), jour);
  expect(le('2026-10-17')).toEqual({ entres: 10, enAttente: 15 });
  expect(le('2026-10-19')).toEqual({ entres: 5, enAttente: 0 });
  expect(le('2026-10-20')).toEqual({ entres: 0, enAttente: 0 });
  // Revu avant son tour, un point n'attend plus.
  const revu = [...journal, reponseDeTest(51, 'p24', true, '2026-10-18')];
  expect(le('2026-10-18', revu)).toEqual({ entres: 10, enAttente: 4 });
});
