import { expect, it } from 'vitest';
import type { Module, Planning } from './contenu/modele.js';
import type { LigneDUsage } from './utilisation.js';
import {
  type CoursCompare,
  comparerLUsage,
  type Mesure,
  periodesComparees,
} from './utilisation-comparee.js';

// Un vendredi. Maintenant : du 30/11 au 27/12 ; avant : du 2/11 au 29/11.
const AUJOURDHUI = '2027-01-01';
const AVANT = '2026-11-10';
const MAINTENANT = '2026-12-10';

const module = (id: string, ...ids: string[]): Module => ({
  type: 'cartes',
  id,
  fichier: `${id}.yaml`,
  numero: 1,
  titre: id,
  cartes: ids.map((carte) => ({
    id: carte,
    type: 't',
    recto: carte,
    verso: carte,
    statut: 'source' as const,
  })),
});
const etape = (seance: string, ...modules: string[]) => ({
  titre: seance,
  seance,
  genre: 'cours' as const,
  modules,
});
const PLANNING: Planning = {
  etapes: [
    etape('2026-10-12', 'm1'),
    etape('2026-12-27', 'm2'),
    { ...etape('2026-10-13', 'm3'), genre: 'revision' },
    etape('2026-12-28', 'm3'),
  ],
};
const COURS: CoursCompare = {
  modules: [module('m1', 'a', 'b'), module('m2', 'c'), module('m3', 'd')],
  planning: PLANNING,
  posables: new Map([
    ['a', 'm1'],
    ['b', 'm1'],
    ['c', 'm2'],
    ['c2', 'm2'],
    ['d', 'm3'],
  ]),
};

const ligne = (reste: Partial<LigneDUsage> = {}): LigneDUsage => {
  const jour = reste.jour ?? MAINTENANT;
  return {
    personne: 'p0',
    unite: 'a',
    type: 'reponse',
    mode: 'retournee',
    niveau: null,
    jour,
    nombre: 1,
    justes: 1,
    premiere: `${jour}T08:00:00.000+01:00`,
    premiereJuste: 1,
    ...reste,
  };
};
/** Les mêmes lignes pour `n` personnes, à partir de la personne `depuis`. */
const pour = (n: number, lignes: Partial<LigneDUsage>[], depuis = 0) =>
  Array.from({ length: n }, (_, i) =>
    lignes.map((reste) => ligne({ ...reste, personne: `p${i + depuis}` })),
  ).flat();

const comparer = (lignes: LigneDUsage[], cours = COURS) =>
  comparerLUsage(lignes, cours, AUJOURDHUI);
const lire = (lignes: LigneDUsage[], mesure: Mesure, cours = COURS) => {
  const trouvee = comparer(lignes, cours).mesures.find((m) => m.mesure === mesure);
  return [trouvee?.avant, trouvee?.maintenant];
};

it('les_periodes_sont_des_semaines_entieres_sans_celle_en_cours', () => {
  const attendues = {
    avant: { debut: '2026-11-02', fin: '2026-11-29' },
    maintenant: { debut: '2026-11-30', fin: '2026-12-27' },
  };
  for (const jour of ['2026-12-28', AUJOURDHUI, '2027-01-03']) {
    expect(periodesComparees(jour), jour).toEqual(attendues);
  }
  expect(periodesComparees('2027-01-04').maintenant).toEqual({
    debut: '2026-12-07',
    fin: '2027-01-03',
  });
});

it('seules_comptent_les_personnes_qui_ont_repondu_dans_les_deux_periodes', () => {
  const deux = pour(5, [{ jour: AVANT }, {}]);
  const unSeulCote = [...pour(3, [{ jour: AVANT }], 10), ...pour(3, [{}], 20)];
  const aCote = pour(
    3,
    [{ jour: '2026-11-01' }, { jour: '2026-12-28' }, { type: 'examen', jour: AVANT }, {}],
    30,
  );
  const lu = comparer([...deux, ...unSeulCote, ...aCote]);
  expect(lu).toMatchObject(periodesComparees(AUJOURDHUI));
  expect(lu.personnes).toBe(5);
  expect(lu.mesures.map(({ mesure }) => mesure)).toEqual([
    'jours',
    'reponses',
    'reussite',
    'difficiles',
    'programme',
  ]);
});

it('les_bornes_des_periodes_y_sont', () => {
  for (const [a, m] of [
    ['2026-11-02', '2026-11-30'],
    ['2026-11-29', '2026-12-27'],
  ]) {
    expect(comparer(pour(5, [{ jour: a }, { jour: m }])).personnes).toBe(5);
  }
});

it('sous_cinq_personnes_rien_ne_sort', () => {
  const lu = comparer(pour(4, [{ jour: AVANT }, {}]));
  expect(lu.personnes).toBeNull();
  for (const { avant, maintenant } of lu.mesures) expect([avant, maintenant]).toEqual([null, null]);
  expect(lu.fonctions).toEqual([{ fonction: 'cartes', avant: null, maintenant: null }]);
  expect(comparer([])).toMatchObject({
    personnes: 0,
    fonctions: [{ fonction: 'cartes', avant: 0, maintenant: 0 }],
  });
});

it('les_jours_et_les_reponses_comptent_tout_ce_qui_est_repondu', () => {
  const lignes = pour(5, [
    { jour: AVANT, nombre: 10 },
    { jour: AVANT, unite: 'b', nombre: 5 },
    { jour: '2026-11-11', nombre: 10, mode: 'pretest' },
    { jour: '2026-11-12', nombre: 11, niveau: 'expliquer' },
    { jour: '2026-11-13', type: 'examen', nombre: 50 },
    {},
  ]);
  // Trois jours en quatre semaines, 36 réponses ; puis un jour, une réponse.
  expect(lire(lignes, 'jours')).toEqual([0.8, 0.3]);
  expect(lire(lignes, 'reponses')).toEqual([12, 1]);
});

it('chaque_personne_compte_autant', () => {
  const lignes = [
    ...pour(4, [{ jour: AVANT, nombre: 10 }, {}]),
    ...pour(1, [{ jour: AVANT, nombre: 110 }, {}], 4),
  ];
  expect(lire(lignes, 'reponses')[0]).toBe(30);
});

it('la_reussite_lit_la_premiere_reponse_du_jour_a_une_question_deja_vue', () => {
  const lignes = pour(5, [
    // Découverte ce jour-là, fausse : ne compte pas.
    { jour: AVANT, nombre: 2, justes: 1, premiereJuste: 0 },
    // Déjà vue, juste.
    { jour: '2026-11-12' },
    // Déjà vue, fausse d'abord, puis juste d'une autre manière : fausse, dans les deux ordres.
    {
      jour: '2026-12-01',
      mode: 'tapee',
      premiere: '2026-12-01T09:00:00.000+01:00',
      premiereJuste: 1,
    },
    { jour: '2026-12-01', justes: 0, premiere: '2026-12-01T08:00:00.000+01:00', premiereJuste: 0 },
    { jour: '2026-12-02', justes: 0, premiere: '2026-12-02T08:00:00.000+01:00', premiereJuste: 0 },
    {
      jour: '2026-12-02',
      mode: 'tapee',
      premiere: '2026-12-02T09:00:00.000+01:00',
      premiereJuste: 1,
    },
    { jour: '2026-12-03' },
    { jour: '2026-12-04' },
    // Ni un pré-test ni une fiche à venir ne dit la mémoire.
    { jour: '2026-12-05', mode: 'pretest', justes: 0, premiereJuste: 0 },
    { jour: '2026-12-06', mode: 'anticipee', justes: 0, premiereJuste: 0 },
  ]);
  expect(lire(lignes, 'reussite')).toEqual([100, 50]);
});

it('une_question_vue_avant_les_deux_periodes_est_deja_vue', () => {
  const lignes = pour(5, [
    { jour: AVANT, justes: 0, premiereJuste: 0 },
    {},
    { jour: '2026-10-15' },
  ]);
  expect(lire(lignes, 'reussite')).toEqual([0, 100]);
});

it('une_mesure_demande_cinq_personnes_qui_l_ont_des_deux_cotes', () => {
  // La cinquième n'a rien revu avant : sa réussite n'existe pas de ce côté.
  const avecReussite = [{ jour: '2026-10-15' }, { jour: AVANT }, {}];
  const lignes = [...pour(4, avecReussite), ...pour(1, [{ jour: AVANT }, {}], 4)];
  expect(comparer(lignes).personnes).toBe(5);
  expect(lire(lignes, 'reussite')).toEqual([null, null]);
  expect(lire(lignes, 'jours')).toEqual([0.3, 0.3]);
  // Une sixième, à qui elle manque d'un côté ou de l'autre, ne change pas la moyenne des cinq autres.
  const neuve = { unite: 'b', justes: 0, premiereJuste: 0 };
  for (const sixieme of [
    [{ jour: AVANT }, { justes: 0, premiereJuste: 0 }],
    [{ jour: '2026-10-15' }, { jour: AVANT, justes: 0, premiereJuste: 0 }, neuve],
  ]) {
    const six = [...pour(5, avecReussite), ...pour(1, sixieme, 5)];
    expect(comparer(six).personnes).toBe(6);
    expect(lire(six, 'reussite')).toEqual([100, 100]);
  }
});

it('les_questions_difficiles_sont_celles_manquees_trois_fois_dans_la_periode', () => {
  const lignes = pour(5, [
    { jour: AVANT, nombre: 2, justes: 0 },
    { jour: '2026-11-11', nombre: 2, justes: 1, mode: 'tapee' },
    { jour: AVANT, unite: 'b', nombre: 6, justes: 4 },
    // Deux fautes ici, et trois avant : pas difficile dans cette période-ci.
    { nombre: 2, justes: 0 },
    { unite: 'b', nombre: 4, justes: 0, mode: 'pretest' },
  ]);
  expect(lire(lignes, 'difficiles')).toEqual([40, 0]);
});

it('une_periode_sans_revision_n_a_pas_de_part', () => {
  const lignes = pour(5, [{ jour: AVANT, mode: 'pretest' }, {}]);
  expect(lire(lignes, 'difficiles')).toEqual([null, null]);
  expect(lire(lignes, 'jours')).toEqual([0.3, 0.3]);
});

it('le_programme_est_la_part_vue_des_etapes_ouvertes_a_la_fin_de_la_periode', () => {
  const lignes = pour(5, [
    { jour: AVANT },
    { jour: '2026-12-27', unite: 'c' },
    // Vue après la période, ou seulement en pré-test, ou hors d'une étape ouverte.
    { jour: '2026-12-28', unite: 'b' },
    { jour: AVANT, unite: 'c2', mode: 'pretest' },
    { jour: AVANT, unite: 'd' },
  ]);
  // Avant : a sur a et b. Maintenant : a et c, sur a, b, c et c2.
  expect(lire(lignes, 'programme')).toEqual([50, 50]);
  const encore = [...lignes, ...pour(5, [{ jour: '2026-12-01', unite: 'b' }])];
  expect(lire(encore, 'programme')).toEqual([50, 75]);
});

it('sans_programme_date_la_part_vue_n_existe_pas', () => {
  const lignes = pour(5, [{ jour: AVANT }, {}]);
  const semaines: Planning = {
    etapes: [{ titre: 'Semaine 1', semaine: 1, genre: 'cours', modules: ['m1'] }],
  };
  for (const planning of [undefined, semaines]) {
    expect(lire(lignes, 'programme', { ...COURS, planning })).toEqual([null, null]);
  }
});

it('les_fonctions_disent_combien_de_personnes_de_chaque_cote', () => {
  const lignes = [
    ...pour(6, [{ jour: AVANT }]),
    ...pour(5, [{}]),
    ...pour(5, [{ mode: 'ecoutee' }]),
    ...pour(3, [{ jour: AVANT, type: 'examen' }]),
    ...pour(9, [{ jour: '2026-12-28' }]),
    ...pour(9, [{ jour: '2026-11-01' }]),
  ];
  expect(comparer(lignes).fonctions).toEqual([
    { fonction: 'cartes', avant: 6, maintenant: 5 },
    { fonction: 'ecoute', avant: 0, maintenant: 5 },
    { fonction: 'examen', avant: null, maintenant: 0 },
  ]);
});
