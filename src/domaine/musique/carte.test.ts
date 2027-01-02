import { expect, it } from 'vitest';
import { lireMusique } from './carte.js';
import { enTexte } from './extrait.js';

/* Extraits inventés, écrits à la main. Ce fichier est muté : pas de `describe`. */

const DO = { portee: 'sol', notes: 'C' };
const RE = { portee: 'sol', notes: 'D' };

it('une_cle_bien_ecrite_se_lit_telle_quelle', () => {
  const complete = { question: { ...DO, mode: 'oreille' }, reponse: RE, distracteurs: [DO] };
  expect(lireMusique(complete)).toStrictEqual(complete);
  expect(lireMusique({ question: DO })).toStrictEqual({ question: DO });
  expect(lireMusique({ reponse: DO })).toStrictEqual({ reponse: DO });
  expect(lireMusique({ reponse: RE, distracteurs: [DO] })).toStrictEqual({
    reponse: RE,
    distracteurs: [DO],
  });
});

it('ce_qui_n_est_pas_une_cle_musique_ne_se_lit_pas', () => {
  for (const ecrite of [undefined, null, 'C', 12, [], {}, { distracteurs: [DO] }]) {
    expect(lireMusique(ecrite)).toBeUndefined();
  }
});

it('un_extrait_que_ce_client_ne_sait_pas_lire_retire_toute_la_cle', () => {
  const illisibles = [
    null,
    'C',
    12,
    {},
    { portee: 'ut', notes: 'C' },
    { portee: 'sol', notes: 12 },
    { portee: 'sol', notes: 'H' },
    { portee: 'sol', notes: 'C', armure: 2 },
    { portee: 'sol', notes: 'C', mesure: 4 },
    { portee: 'sol', notes: 'C', mode: 'muet' },
    // Une valeur qui n'est pas un texte, même là où l'extrait ne la lit pas.
    { portee: 'sol', notes: 'C', haut: 5 },
    { portee: 'sol', notes: 'C', bas: 5 },
    { portee: 'piano', haut: 'C', bas: 'C,', notes: 5 },
    { portee: 'sol', notes: 'C', armure: ['1#'] },
    { portee: 'sol', notes: 'C', mesure: ['2/4'] },
    { portee: 'sol', notes: 'C', mode: ['vue'] },
    { portee: ['sol'], notes: 'C' },
    { portee: { toString: 1 }, notes: 'C' },
    { portee: 'sol', notes: 'C', armure: { toString: 1 } },
    { portee: 'sol', notes: 'C', mesure: { toString: 1 } },
    { portee: 'sol', notes: 'C', mode: { toString: 1 } },
  ];
  for (const illisible of illisibles) {
    expect(lireMusique({ question: illisible }), JSON.stringify(illisible)).toBeUndefined();
    expect(lireMusique({ question: DO, reponse: illisible })).toBeUndefined();
    expect(
      lireMusique({ question: DO, reponse: RE, distracteurs: [DO, illisible] }),
    ).toBeUndefined();
  }
  expect(lireMusique({ question: DO, reponse: RE, distracteurs: 'C' })).toBeUndefined();
  expect(lireMusique({ question: DO, reponse: RE, distracteurs: [DO, undefined] })).toBeUndefined();
  expect(lireMusique({ question: DO, distracteurs: [RE] })).toBeUndefined();
});

it('un_extrait_s_ecrit_en_une_ligne_pour_qui_le_relit', () => {
  expect(enTexte({ portee: 'sol', notes: ' C  D ' })).toBe('sol : C D');
  expect(enTexte({ portee: 'fa', armure: '2b', mesure: '3/4', notes: 'C, D, E,' })).toBe(
    'fa, 2b, 3/4 : C, D, E,',
  );
  expect(enTexte({ portee: 'sol-8', mesure: '2/4', notes: 'C2', mode: 'oreille' })).toBe(
    'sol-8, 2/4, oreille : C2',
  );
  expect(enTexte({ portee: 'piano', armure: '1#', haut: 'c2 & E2', bas: 'C,2' })).toBe(
    'piano, 1# : c2 & E2 / C,2',
  );
});

const TIRAGE = { portee: 'sol', de: 'C', a: 'g', secondes: 60, seuil: 30 };

it('un_tirage_bien_ecrit_se_lit_tel_quel', () => {
  expect(lireMusique({ tirage: TIRAGE })).toStrictEqual({ tirage: TIRAGE });
  expect(lireMusique({ tirage: { ...TIRAGE, armure: '1#' } })).toStrictEqual({
    tirage: { ...TIRAGE, armure: '1#' },
  });
});

it('un_tirage_que_ce_client_ne_sait_pas_lire_retire_toute_la_cle', () => {
  for (const tirage of [
    null,
    'C',
    12,
    [],
    {},
    { ...TIRAGE, portee: 'piano' },
    { ...TIRAGE, de: 'g', a: 'C' },
    { ...TIRAGE, secondes: 10 },
    { ...TIRAGE, seuil: '30' },
    { ...TIRAGE, armure: 2 },
  ]) {
    expect(lireMusique({ tirage })).toBeUndefined();
  }
});

it('un_tirage_accompagne_d_une_autre_cle_connue_retire_toute_la_cle', () => {
  expect(lireMusique({ tirage: TIRAGE, question: DO })).toBeUndefined();
  expect(lireMusique({ tirage: TIRAGE, reponse: DO })).toBeUndefined();
  expect(lireMusique({ tirage: TIRAGE, distracteurs: [DO] })).toBeUndefined();
});
