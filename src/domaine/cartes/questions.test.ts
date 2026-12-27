import { expect, it } from 'vitest';
import { assezDePoints, cransDesUnites, lireQuestions } from './questions.js';
import type { UniteDeCarte } from './unites.js';

const TRANCHER = {
  id: 'q1',
  niveau: 'discerner',
  question: 'Rührei: gebraten?',
  reponse: 'Ja',
} as const;
const EXPLIQUER = {
  id: 'q2',
  niveau: 'expliquer',
  question: 'Warum stockt das Ei?',
  points: ['Hitze', 'Eiweiss'],
  aide: 'Denk an die Pfanne.',
  emploie: ['ei'],
} as const;
const TRANSFERER = {
  id: 'q3',
  niveau: 'transferer',
  question: 'Und ohne Herd?',
  points: ['Ofen'],
} as const;

it('les_questions_lisibles_restent_dans_leur_ordre', () => {
  expect(lireQuestions([TRANSFERER, TRANCHER, EXPLIQUER])).toEqual([
    TRANSFERER,
    TRANCHER,
    EXPLIQUER,
  ]);
});

it('une_question_illisible_est_ignoree_et_les_autres_restent', () => {
  const illisibles = [
    null,
    'x',
    { ...TRANCHER, id: 1 },
    { ...TRANCHER, question: undefined },
    { ...TRANCHER, reponse: undefined },
    { ...TRANCHER, niveau: 'retenir' },
    { ...EXPLIQUER, points: 'Hitze' },
    { ...EXPLIQUER, points: [] },
    { ...TRANSFERER, points: [1] },
  ];
  for (const illisible of illisibles) {
    expect(lireQuestions([illisible, TRANCHER]), JSON.stringify(illisible)).toEqual([TRANCHER]);
  }
  for (const lues of [undefined, null, 'x', { 0: TRANCHER }])
    expect(lireQuestions(lues)).toEqual([]);
});

it('une_aide_ou_des_liens_illisibles_ne_retirent_pas_la_question', () => {
  const [lue] = lireQuestions([{ ...EXPLIQUER, aide: 4, emploie: 'ei' }]);
  expect(lue).toMatchObject({ id: 'q2', points: ['Hitze', 'Eiweiss'] });
  expect(lue?.aide).toBeUndefined();
  expect(lue?.emploie).toBeUndefined();
});

it('les_crans_d_une_unite_sont_ceux_de_ses_questions', () => {
  const unite = (id: string, questions?: unknown): UniteDeCarte =>
    ({ id, ...(questions === undefined ? {} : { questions }) }) as UniteDeCarte;
  const cransDe = cransDesUnites([unite('a', [TRANSFERER, TRANCHER]), unite('b')]);
  expect(cransDe('a')).toEqual(['discerner', 'transferer']);
  expect(cransDe('b')).toEqual([]);
  expect(cransDe('inconnue')).toEqual([]);
});

it('deux_tiers_des_points_font_une_reponse_juste', () => {
  const justes = (total: number) =>
    Array.from({ length: total + 1 }, (_, coches) => coches).filter((n) => assezDePoints(n, total));
  expect(justes(2)).toEqual([2]);
  expect(justes(3)).toEqual([2, 3]);
  expect(justes(4)).toEqual([3, 4]);
  expect(justes(6)).toEqual([4, 5, 6]);
});
