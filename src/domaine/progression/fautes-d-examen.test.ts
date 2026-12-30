import { expect, it, vi } from 'vitest';
import type { Evenement } from '../journal/evenement.js';
import { examensRelus } from './fautes-d-examen.js';

/* Données factices, écrites à la main (invariant 7). */

const A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

let compteur = 0;
function commun(reponduA: string, appareil: string) {
  const id = `01929f3a-5b3c-7000-8000-${String(++compteur).padStart(12, '0')}`;
  return { id, cours: 'cm5r8t23', repondu_a: reponduA, appareil, v: 1 as const };
}
const rep = (unite: string, juste: boolean, reponduA: string, appareil = A): Evenement => ({
  ...commun(reponduA, appareil),
  type: 'reponse',
  unite,
  resultat: { juste },
});
const exam = (questions: number, reponduA: string, appareil = A): Evenement => ({
  ...commun(reponduA, appareil),
  type: 'examen',
  unite: 'exam0001',
  resultat: { points: 1, questions, note: 2, minutes: 3, chapitres: 1 },
});
const a = (ms: number): string => `2026-10-17T09:00:00.${String(ms).padStart(3, '0')}+02:00`;

const manquees = (evenements: Evenement[]) => examensRelus(evenements).map((e) => e.manquees);

it('les_fautes_d_un_examen_sont_les_reponses_fausses_de_sa_remise_dans_l_ordre', () => {
  const journal = [
    rep('u1', false, a(100)),
    rep('u2', true, a(101)),
    rep('u3', false, a(102)),
    exam(3, a(103)),
  ];

  expect(examensRelus(journal)).toEqual([
    {
      jour: '2026-10-17',
      resultat: expect.objectContaining({ questions: 3 }),
      manquees: ['u1', 'u3'],
    },
  ]);
  // L'ordre d'arrivée ne compte pas.
  expect(manquees([...journal].reverse())).toEqual([['u1', 'u3']]);
});

it('une_milliseconde_vide_arrete_la_suite', () => {
  expect(manquees([rep('u1', false, a(100)), rep('u2', false, a(102)), exam(3, a(103))])).toEqual([
    ['u2'],
  ]);
});

it('la_suite_ne_depasse_pas_le_nombre_de_questions', () => {
  expect(manquees([rep('u1', false, a(100)), rep('u2', false, a(101)), exam(1, a(102))])).toEqual([
    ['u2'],
  ]);
});

it('la_reponse_d_un_autre_appareil_au_meme_instant_n_en_est_pas', () => {
  expect(
    manquees([
      rep('u1', false, a(100)),
      rep('u2', false, a(101)),
      rep('autre', false, a(101), B),
      exam(2, a(102)),
    ]),
  ).toEqual([['u1', 'u2']]);
  expect(manquees([rep('autre', false, a(101), B), exam(2, a(102))])).toEqual([[]]);
});

it('deux_examens_de_suite_gardent_chacun_leurs_fautes', () => {
  expect(
    manquees([
      rep('u1', false, a(100)),
      exam(2, a(101)),
      rep('u2', false, a(102)),
      exam(2, a(103)),
    ]),
  ).toEqual([['u1'], ['u2']]);
});

it('le_changement_d_heure_ne_coupe_pas_la_suite', () => {
  // La réponse à +02:00, l'examen une milliseconde après, à +01:00.
  expect(
    manquees([
      rep('u1', false, '2026-10-25T02:59:59.999+02:00'),
      exam(1, '2026-10-25T02:00:00.000+01:00'),
    ]),
  ).toEqual([['u1']]);
});

it('sans_examen_rien', () => {
  // Sans examen, aucune réponse n'est rangée dans la table (H2-D8).
  const horloge = vi.spyOn(Date, 'parse');
  expect(examensRelus([rep('u1', false, a(100))])).toEqual([]);
  expect(horloge).not.toHaveBeenCalled();
  horloge.mockRestore();
});
