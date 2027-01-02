import { expect, it } from 'vitest';
import type { Planning } from '../contenu/modele.js';
import { fichesOuvertes, rangerLesFiches } from './ordre.js';

const fiche = (numero: number) => ({ id: `f${numero}`, numero });
const etape = (...modules: string[]) => ({ titre: 'Étape', genre: 'cours' as const, modules });
const numeros = (planning: Planning | undefined, ...fiches: number[]) =>
  rangerLesFiches(fiches.map(fiche), planning).map(({ numero }) => numero);

it('sans_planning_le_numero_range_seul', () => {
  expect(numeros(undefined, 1, 107, 9)).toEqual([107, 9, 1]);
});

it('une_fiche_se_range_a_l_etape_qui_la_cite_et_par_numero_dans_l_etape', () => {
  const planning = { etapes: [etape('c1', 'f7', 'f107'), etape('f8'), etape('f9')] };

  expect(numeros(planning, 107, 9, 7, 8)).toEqual([9, 8, 107, 7]);
});

it('la_premiere_etape_qui_cite_une_fiche_compte_et_non_une_revision', () => {
  const planning = { etapes: [etape('f1'), etape('f2'), etape('f1', 'f2')] };

  expect(numeros(planning, 1, 2)).toEqual([2, 1]);
});

it('une_fiche_sans_etape_suit_l_etape_des_fiches_de_numero_inferieur', () => {
  const planning = { etapes: [etape('f4'), etape('f7', 'f107'), etape('f9')] };

  // 5 et 6 ne sont dans aucune étape : elles restent entre 4 et 7. Rien ne précède 1.
  expect(numeros(planning, 107, 6, 1, 9, 4, 5, 7)).toEqual([9, 107, 7, 6, 5, 4, 1]);
});

it('une_fiche_sans_etape_suit_aussi_une_fiche_de_meme_numero', () => {
  const planning = { etapes: [etape('a'), etape('b')] };
  const fiches = [
    { id: 'c', numero: 2 },
    { id: 'a', numero: 3 },
    { id: 'd', numero: 1 },
    { id: 'b', numero: 2 },
  ];

  // `c`, sans étape, suit `b`, du même numéro, et non `d`, que rien ne cite non plus.
  expect(rangerLesFiches(fiches, planning).map(({ id }) => id)).toEqual(['c', 'b', 'a', 'd']);
});

it('la_liste_d_entree_ne_change_pas', () => {
  const fiches = [fiche(1), fiche(2)];

  rangerLesFiches(fiches, undefined);

  expect(fiches.map(({ numero }) => numero)).toEqual([1, 2]);
});

it('un_cours_de_trois_semaines_ouvre_ses_fiches_une_a_une', () => {
  const planning = {
    etapes: [1, 2, 3].map((semaine) => ({ ...etape(`f${semaine}`), semaine })),
  };
  const rangees = [3, 2, 1].map(fiche);
  const ouvertes = (jour: string) =>
    fichesOuvertes(rangees, planning, '2027-01-11', jour).map(({ numero }) => numero);

  expect(ouvertes('2027-01-11'), 'le premier jour').toEqual([1]);
  expect(ouvertes('2027-01-17'), 'la veille de la semaine 2').toEqual([1]);
  expect(ouvertes('2027-01-18'), 'au milieu').toEqual([2, 1]);
  expect(ouvertes('2027-01-25'), 'à la fin').toEqual([3, 2, 1]);
});

it('une_fiche_d_une_semaine_ouverte_le_reste_si_une_revision_a_venir_la_cite', () => {
  const planning = {
    etapes: [
      { ...etape('f1'), seance: '2027-01-11' },
      { ...etape('f1', 'f2'), seance: '2027-02-11' },
    ],
  };

  const ouvertes = fichesOuvertes([fiche(2), fiche(1)], planning, '2027-01-11', '2027-01-12');

  expect(ouvertes.map(({ numero }) => numero)).toEqual([1]);
});

it('sans_planning_ou_hors_de_lui_une_fiche_est_ouverte', () => {
  const planning = { etapes: [{ ...etape('f1'), seance: '2027-02-11' }] };
  const rangees = [fiche(2), fiche(1)];

  expect(fichesOuvertes(rangees, undefined, '2027-01-11', '2027-01-11')).toEqual(rangees);
  expect(fichesOuvertes(rangees, planning, '2027-01-11', '2027-01-11')).toEqual([fiche(2)]);
});
