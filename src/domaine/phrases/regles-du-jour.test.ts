import { expect, it } from 'vitest';
import type { FamilleExercices } from '../contenu/modele.js';
import { reponseDeTest } from '../evenements.fixture.js';
import type { Evenement } from '../journal/evenement.js';
import { phrasesDansLOrdre } from './composer.js';
import { famillesComposees, reglesDuJour } from './regles-du-jour.js';

/* Trois familles d'exercices inventées, dont deux composent leurs phrases. */

const jour = (n: number) => `2027-01-${String(n).padStart(2, '0')}`;

const famille = (code: string, composee = true): FamilleExercices => ({
  code,
  libelle: code,
  regle: `Die Regel ${code}.`,
  exercices: [1, 2].map((n) => ({
    id: `${code}-ex${n}`,
    invite: `${n} ___`,
    reponse: 'dem',
    statut: 'source',
  })),
  ...(composee
    ? {
        compose: {
          id: `${code}-regle`,
          invite: 'Satz {n} ___.',
          reponse: 'dem',
          places: [
            {
              nom: 'n',
              mots: Array.from({ length: 12 }, (_, n) => ({ champs: { texte: `${n}` } })),
            },
          ],
          fautes: [
            { code: 'cas', nom: `${code} : falscher Fall`, reponses: ['den'], explication: '' },
          ],
        },
      }
    : {}),
});

const DATIF = famille('datif');
const PLACE = famille('place');
const cours = (...familles: FamilleExercices[]) =>
  ({ exercices: { familles } }) as unknown as Parameters<typeof reglesDuJour>[0];
const COURS = cours(famille('autre', false), DATIF, PLACE);

let rang = 0;
const reponses = (unite: string, le: number, combien = 1, faute?: string): Evenement[] =>
  Array.from({ length: combien }, () => {
    rang += 1;
    const reponse = reponseDeTest(rang, unite, faute === undefined, jour(le));
    return faute === undefined
      ? reponse
      : ({ ...reponse, resultat: { juste: false, mode: 'choix', faute } } as Evenement);
  });
/** Les exercices fixes d'une famille, tous faits au jour `le`. */
const decouverte = (code: string, le: number) => [
  ...reponses(`${code}-ex1`, le),
  ...reponses(`${code}-ex2`, le),
];

const resume = (evenements: Evenement[], le: number, du = COURS) =>
  reglesDuJour(du, evenements, jour(le)).map(({ famille, phrases, faute }) => [
    famille.code,
    phrases.length,
    ...(faute === undefined ? [] : [faute]),
  ]);

it('seules_les_familles_qui_composent_comptent', () => {
  expect(famillesComposees(COURS).map(({ code }) => code)).toEqual(['datif', 'place']);
  expect(famillesComposees({ exercices: undefined } as never)).toEqual([]);
  expect(resume(decouverte('autre', 1), 9, cours(famille('autre', false)))).toEqual([]);
});

it('une_regle_entre_le_lendemain_du_dernier_exercice_fixe', () => {
  const un = reponses('datif-ex2', 4);
  expect(resume(un, 9)).toEqual([]);
  const deux = [...un, ...reponses('datif-ex1', 6), ...reponses('datif-ex2', 8)];
  expect(resume(deux, 6)).toEqual([]);
  // Une seconde réponse, le 8, ne retarde rien.
  expect(resume(deux, 7)).toEqual([['datif', 5]]);
  expect(resume(reponses('datif-ex1', 4), 9)).toEqual([]);
  // L'ordre des exercices n'y change rien.
  expect(resume([...reponses('datif-ex1', 4), ...reponses('datif-ex2', 6)], 6)).toEqual([]);
});

it('une_revision_quittee_au_milieu_reprend_a_la_phrase_suivante', () => {
  const avant = decouverte('datif', 1);
  const ordre = phrasesDansLOrdre(famillesComposees(cours(DATIF))[0].compose);
  const phrases = (evenements: Evenement[], le: number) =>
    reglesDuJour(COURS, evenements, jour(le))[0]?.phrases;
  expect(phrases(avant, 2)).toEqual(ordre.slice(0, 5));
  const deux = [...avant, ...reponses('datif-regle', 2, 2)];
  expect(phrases(deux, 2)).toEqual(ordre.slice(2, 5));
  // Le lendemain, cinq phrases neuves.
  expect(phrases(deux, 3)).toEqual(ordre.slice(2, 7));
  const faite = [...deux, ...reponses('datif-regle', 2, 3)];
  expect(phrases(faite, 2)).toBeUndefined();
  expect(phrases(faite, 3)).toBeUndefined();
  expect(phrases(faite, 4)).toEqual(ordre.slice(5, 10));
  // Toutes passées, elles reviennent.
  expect(phrases([...faite, ...reponses('datif-regle', 4, 5)], 9)).toEqual([
    ...ordre.slice(10),
    ...ordre.slice(0, 3),
  ]);
});

it('la_plus_en_retard_passe_d_abord_et_a_egalite_celle_du_cours', () => {
  const place = decouverte('place', 1);
  expect(resume([...place, ...decouverte('datif', 2)], 5)).toEqual([
    ['place', 5],
    ['datif', 5],
  ]);
  expect(resume([...decouverte('datif', 1), ...decouverte('place', 2)], 5)).toEqual([
    ['datif', 5],
    ['place', 5],
  ]);
  expect(resume([...place, ...decouverte('datif', 1)], 5)).toEqual([
    ['datif', 5],
    ['place', 5],
  ]);
});

it('une_faute_qui_revient_appelle_dix_phrases_a_la_place_de_la_revision', () => {
  const avant = [...decouverte('datif', 1), ...decouverte('place', 1)];
  const ratee = [
    ...avant,
    ...reponses('place-regle', 2, 2),
    ...reponses('place-regle', 2, 3, 'cas'),
  ];
  // Le jour même, les cinq phrases déjà faites comptent dans les dix.
  expect(resume(ratee, 2)).toEqual([
    ['datif', 5],
    ['place', 5, 'place : falscher Fall'],
  ]);
  expect(resume(ratee, 3)).toEqual([
    ['datif', 5],
    ['place', 10, 'place : falscher Fall'],
  ]);
  const bilan = [...ratee, ...reponses('place-regle', 3, 10)];
  expect(resume(bilan, 3)).toEqual([['datif', 5]]);
  expect(resume(bilan, 5)).toEqual([
    ['datif', 5],
    ['place', 5],
  ]);
});

it('deux_regles_a_bilan_n_en_font_qu_un_par_jour', () => {
  const ratees = ['datif', 'place'].flatMap((code) => [
    ...decouverte(code, 1),
    ...reponses(`${code}-regle`, 2, 5, 'cas'),
  ]);
  expect(resume(ratees, 3)).toEqual([
    ['place', 5],
    ['datif', 10, 'datif : falscher Fall'],
  ]);
  // Commencé, il continue ; fini, il laisse l'autre au lendemain, et sa révision au jour même.
  expect(resume([...ratees, ...reponses('datif-regle', 3, 9)], 3)).toEqual([
    ['place', 5],
    ['datif', 1, 'datif : falscher Fall'],
  ]);
  const fini = [...ratees, ...reponses('datif-regle', 3, 10)];
  expect(resume(fini, 3)).toEqual([['place', 5]]);
  expect(resume(fini, 4)).toEqual([['place', 10, 'place : falscher Fall']]);
});

it('une_faute_que_le_cours_n_a_plus_n_appelle_rien', () => {
  const ratee = [...decouverte('datif', 1), ...reponses('datif-regle', 2, 5, 'ancienne')];
  expect(resume(ratee, 3)).toEqual([['datif', 5]]);
});

it('une_famille_sans_exercice_fixe_n_est_jamais_decouverte', () => {
  expect(resume(decouverte('datif', 1), 9, cours({ ...DATIF, exercices: [] }))).toEqual([]);
});

it('sans_regle_composee_le_journal_ne_se_lit_pas', () => {
  const journal = new Proxy<Evenement[]>([], {
    get() {
      throw new Error('le journal est lu');
    },
  });
  expect(reglesDuJour(cours(famille('autre', false)), journal, jour(1))).toEqual([]);
});

it('une_regle_attend_le_dernier_de_ses_trois_exercices', () => {
  const troisieme = { id: 'datif-ex3', invite: '3 ___', reponse: 'dem', statut: 'source' as const };
  const trois = cours({ ...DATIF, exercices: [...DATIF.exercices, troisieme] });
  const faits = [1, 2, 3].flatMap((n) => reponses(`datif-ex${n}`, 2 * n));
  expect(resume(faits, 6, trois)).toEqual([]);
  expect(resume(faits, 7, trois)).toEqual([['datif', 5]]);
});
