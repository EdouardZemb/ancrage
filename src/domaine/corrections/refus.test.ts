import { expect, it } from 'vitest';
import { analyserContenus } from '../contenu/analyse.js';
import { exempleDeCours } from '../contenu/exemple.fixture.js';
import type { ValeursDeCarte } from './champs.js';
import { ecrireCorrections } from './ecrire.js';
import { type Refus, refusDe } from './refus.js';

const FICHIER = 'essai/cartes/01-grundbegriffe.yaml';

/** Ce que dit le vrai contrôle quand la carte `rang` du premier chapitre prend ces valeurs. */
function refus(rang: number, valeurs: Partial<ValeursDeCarte>): Refus[] {
  const carte = ['ed3d8me1', 'zaq3f32b', '586my7a4'][rang];
  const fichiers = ecrireCorrections(exempleDeCours(), [
    { fichier: FICHIER, carte, valeurs, verifieLe: null },
  ]);
  return analyserContenus(fichiers).erreurs.map((e) => refusDe(e, FICHIER, `cartes[${rang}]`));
}

const POINTS = ['gross', 'rund'];

it.each<[string, number, Partial<ValeursDeCarte>, Refus]>([
  [
    'question_deja_posee',
    1,
    { recto: 'Musterorgan' },
    { champ: 'recto', raison: 'question_en_double' },
  ],
  // Le contrôle nomme la seconde des deux cartes : l'autre.
  [
    'question_posee_plus_bas',
    0,
    { recto: 'Probelappen' },
    { champ: 'recto', raison: 'question_en_double' },
  ],
  [
    'choix_recto_en_double',
    0,
    { distracteurs: { recto: ['x', 'x'] } },
    { champ: 'distracteurs', raison: 'doublon' },
  ],
  [
    'choix_verso_en_double',
    0,
    { distracteurs: { verso: ['x', 'x'] } },
    { champ: 'distracteurs', raison: 'doublon' },
  ],
  [
    'choix_recto_juste',
    0,
    { distracteurs: { recto: ['Musterorgan'] } },
    { champ: 'distracteurs', raison: 'choix_juste' },
  ],
  [
    'choix_verso_juste',
    1,
    { distracteurs: { verso: ['Teil des Musterorgans'] } },
    { champ: 'distracteurs', raison: 'choix_juste' },
  ],
  [
    'sens_qui_ne_se_demande_pas',
    2,
    { distracteurs: { recto: ['x'] } },
    { champ: 'distracteurs', raison: 'sens_absent' },
  ],
  [
    'points_en_double',
    0,
    { definition: { indispensables: ['a', 'a'] } },
    { champ: 'definition', raison: 'doublon' },
  ],
  [
    'point_qui_repete_la_question',
    0,
    { definition: { indispensables: ['a', 'Musterorgan'] } },
    { champ: 'definition', raison: 'point_repete' },
  ],
  [
    'point_juste_parmi_les_choix',
    0,
    { definition: { indispensables: POINTS }, distracteurs: { verso: ['rund'] } },
    { champ: 'definition', raison: 'choix_juste' },
  ],
  ['forme_refusee', 0, { aide: '' }, { champ: 'aide', raison: 'autre' }],
])('refus_%s', (_nom, rang, valeurs, attendu) => {
  expect(refus(rang, valeurs)).toEqual([attendu]);
});

it('une_erreur_d_ailleurs_ne_nomme_aucun_champ', () => {
  const erreur = (fichier: string, lieu: string) =>
    refusDe({ fichier, lieu, message: 'x' }, FICHIER, 'cartes[1]');
  const ailleurs = { champ: null, raison: 'autre_carte' };
  expect(erreur('essai/autre.yaml', 'cartes[1].recto')).toEqual(ailleurs);
  expect(erreur(FICHIER, 'cartes[10].recto')).toEqual(ailleurs);
  expect(erreur(FICHIER, 'cartes[1].statut')).toEqual({ champ: null, raison: 'autre' });
});
