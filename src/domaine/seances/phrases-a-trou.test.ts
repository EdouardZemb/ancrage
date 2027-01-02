import { expect, it } from 'vitest';
import { coursAvecChampsDElement, coursServiDeTest } from '../cours/cours.fixture.js';
import { preparerCours } from '../cours/prepare.js';
import type { CoursServi } from '../cours/servi.js';
import { type Posable, posablesDuCours } from './heute.js';
import { modulesDesPosables } from './semestre.js';

/*
 * Les phrases à un trou des fiches, qui reviennent en révision dans un cours de langue (LG5-D12).
 * Données factices, écrites à la main (invariant 7).
 */

/** Le cours de test, dont la phrase à deux trous n'en garde qu'un, pris dans une liste. */
function leCours(langueApprise?: string) {
  const servi = coursAvecChampsDElement(coursServiDeTest(), 'fb000010', {
    texte: 'Das ___ hat vier Kammern.',
    reponses: ['Herz'],
    explication: 'Vier Kammern: das Herz.',
  });
  return preparerCours({
    ...servi,
    ...(langueApprise === undefined ? {} : { langueApprise }),
  } as CoursServi);
}

const phrases = (posables: readonly Posable[]) =>
  posables.filter((p) => p.genre === 'exercice' && p.phrase !== undefined);

it('une_phrase_a_trou_se_pose_comme_un_exercice_dans_un_cours_de_langue', () => {
  const cours = leCours('en');
  const [avecListe, tapee] = phrases(posablesDuCours(cours));

  expect(avecListe).toMatchObject({
    genre: 'exercice',
    id: 'fb000010',
    famille: { libelle: cours.feuilles[0].titre },
    exercice: {
      id: 'fb000010',
      invite: 'Das ___ hat vier Kammern.',
      reponse: 'Herz',
      options: ['Herz', 'Leber', 'Niere'],
      regle: 'Vier Kammern: das Herz.',
    },
    phrase: { genre: 'trous' },
  });
  // Sans liste, elle se tape ; sans explication, elle n'a pas de règle.
  expect(tapee).toMatchObject({ id: 'fb000011', exercice: { reponse: 'tachy-' } });
  const { exercice } = tapee as Extract<Posable, { genre: 'exercice' }>;
  expect(exercice).not.toHaveProperty('options');
  expect(exercice).not.toHaveProperty('regle');
});

it('elle_ne_change_rien_aux_autres_elements_et_suit_sa_fiche', () => {
  const cours = leCours('en');
  const avec = posablesDuCours(cours);
  const sans = posablesDuCours(leCours());

  expect(avec.slice(0, sans.length).map(({ id }) => id)).toEqual(sans.map(({ id }) => id));
  expect(avec).toHaveLength(sans.length + 2);
  for (const { id } of phrases(avec)) {
    expect(modulesDesPosables(cours).get(id)).toBe(cours.feuilles[0].id);
  }
});

it('aucune_dans_un_cours_qui_n_apprend_pas_une_langue', () => {
  expect(phrases(posablesDuCours(leCours()))).toEqual([]);
  // Une langue que ce client ne connaît pas compte comme absente.
  expect(phrases(posablesDuCours(leCours('xx')))).toEqual([]);
});

it('une_phrase_a_deux_trous_ne_revient_pas', () => {
  const cours = preparerCours({ ...coursServiDeTest(), langueApprise: 'en' });
  expect(phrases(posablesDuCours(cours)).map(({ id }) => id)).toEqual(['fb000011']);
});
