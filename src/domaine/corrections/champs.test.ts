import { expect, it } from 'vitest';
import type { Carte } from '../contenu/modele.js';
import { avecLesValeurs, CHAMPS, carteModifiable, memeValeur, valeursDe } from './champs.js';
import { schemaDeCorrection } from './proposition.js';

// Pas de `describe` : la mutation relance un test par son nom (voir `acces.test.ts`).

const NUE: Carte = { id: 'a', type: 't', recto: 'Topf', verso: 'zum Kochen', statut: 'source' };
const PLEINE: Carte = {
  ...NUE,
  aide: 'rund',
  reponses: ['der Topf'],
  emploie: ['b'],
  definition: {
    indispensables: ['rund', 'tief'],
    enPlus: ['mit Deckel'],
    aNePasDire: [{ texte: 'flach', pourquoi: 'Das ist die Pfanne.' }, { texte: 'eckig' }],
  },
  distracteurs: { recto: ['Pfanne'], verso: ['zum Braten', 'zum Essen'] },
};

it('valeurs_d_une_carte_nue_tous_les_champs_et_null_pour_ce_qu_elle_n_a_pas', () => {
  const valeurs = valeursDe(NUE);
  expect(valeurs).toStrictEqual({
    recto: 'Topf',
    verso: 'zum Kochen',
    aide: null,
    reponses: null,
    definition: null,
    distracteurs: null,
  });
  expect(Object.keys(valeurs)).toEqual([...CHAMPS]);
});

it('valeurs_d_une_carte_pleine_sans_ce_qui_ne_se_corrige_pas', () => {
  expect(valeursDe(PLEINE)).toStrictEqual({
    recto: 'Topf',
    verso: 'zum Kochen',
    aide: 'rund',
    reponses: ['der Topf'],
    definition: PLEINE.definition,
    distracteurs: PLEINE.distracteurs,
  });
});

it('valeurs_partielles_d_une_definition_et_de_distracteurs_sans_cles_vides', () => {
  const carte: Carte = {
    ...NUE,
    definition: { indispensables: ['rund', 'tief'] },
    distracteurs: { verso: ['zum Essen'] },
  };
  expect(valeursDe(carte).definition).toStrictEqual({ indispensables: ['rund', 'tief'] });
  expect(valeursDe(carte).distracteurs).toStrictEqual({ verso: ['zum Essen'] });
  expect(valeursDe({ ...NUE, distracteurs: { recto: ['x'] } }).distracteurs).toStrictEqual({
    recto: ['x'],
  });
});

it('les_valeurs_sont_des_copies_que_modifier_ne_touche_pas_la_carte', () => {
  const valeurs = valeursDe(PLEINE);
  valeurs.reponses?.push('x');
  valeurs.definition?.indispensables.push('x');
  valeurs.distracteurs?.recto?.push('x');
  expect(PLEINE.reponses).toEqual(['der Topf']);
  expect(PLEINE.definition?.indispensables).toEqual(['rund', 'tief']);
  expect(PLEINE.distracteurs?.recto).toEqual(['Pfanne']);
});

it('une_carte_reprend_ses_valeurs_et_perd_celles_qui_sont_nulles', () => {
  expect(avecLesValeurs(PLEINE, valeursDe(PLEINE))).toStrictEqual(PLEINE);
  expect(avecLesValeurs(NUE, valeursDe(NUE))).toStrictEqual(NUE);
  expect(
    avecLesValeurs(PLEINE, { aide: null, reponses: null, definition: null, distracteurs: null }),
  ).toStrictEqual({ ...NUE, emploie: ['b'] });
  expect(avecLesValeurs(NUE, { recto: 'Kessel' })).toStrictEqual({ ...NUE, recto: 'Kessel' });
});

it('deux_valeurs_se_comparent_par_leur_contenu', () => {
  expect(memeValeur(['a', 'b'], ['a', 'b'])).toBe(true);
  expect(memeValeur(['a', 'b'], ['b', 'a'])).toBe(false);
  expect(memeValeur(null, null)).toBe(true);
  expect(memeValeur(null, 'null')).toBe(false);
});

it('une_carte_a_explication_ne_se_corrige_pas', () => {
  expect(carteModifiable(NUE)).toBe(true);
  expect(carteModifiable({ explication: { idee: [{ texte: 'x' }] } })).toBe(false);
});

const proposer = (champs: unknown) => schemaDeCorrection.safeParse({ champs });

it('une_proposition_garde_l_ordre_des_cles_de_valeursDe', () => {
  const definition = { aNePasDire: [{ texte: 'flach' }], indispensables: ['rund', 'tief'] };
  const lue = proposer({ definition: { avant: null, apres: definition } });
  expect(JSON.stringify(lue.data?.champs.definition?.apres)).toBe(
    '{"indispensables":["rund","tief"],"aNePasDire":[{"texte":"flach"}]}',
  );
});

it.each<[string, unknown]>([
  ['aucun_champ', {}],
  ['champ_inconnu', { type: { avant: 't', apres: 'b' } }],
  ['recto_vide', { recto: { avant: 'a', apres: '' } }],
  ['recto_nul', { recto: { avant: 'a', apres: null } }],
  ['espace_au_bord', { recto: { avant: 'a', apres: ' a' } }],
  ['saut_de_ligne', { verso: { avant: 'a', apres: 'a\nb' } }],
  ['texte_trop_long', { verso: { avant: 'a', apres: 'a'.repeat(2001) } }],
  ['aide_trop_longue', { aide: { avant: null, apres: 'a'.repeat(301) } }],
  ['liste_vide', { reponses: { avant: null, apres: [] } }],
  ['liste_trop_longue', { reponses: { avant: null, apres: Array(21).fill('a') } }],
  ['un_seul_point', { definition: { avant: null, apres: { indispensables: ['a'] } } }],
  ['choix_sans_cote', { distracteurs: { avant: null, apres: {} } }],
  ['cle_de_trop', { recto: { avant: 'a', apres: 'b', force: true } }],
])('proposition_refusee_%s', (_nom, champs) => {
  expect(proposer(champs).success).toBe(false);
});

it.each<[string, unknown]>([
  ['texte_a_la_limite', { verso: { avant: 'a', apres: 'a'.repeat(2000) } }],
  ['aide_a_la_limite', { aide: { avant: null, apres: 'a'.repeat(300) } }],
  ['aide_retiree', { aide: { avant: 'a', apres: null } }],
  ['liste_a_la_limite', { reponses: { avant: null, apres: Array(20).fill('a') } }],
  ['choix_d_un_cote', { distracteurs: { avant: null, apres: { recto: ['a'] } } }],
  ['choix_de_l_autre', { distracteurs: { avant: null, apres: { verso: ['a'] } } }],
])('proposition_admise_%s', (_nom, champs) => {
  expect(proposer(champs).success).toBe(true);
});
