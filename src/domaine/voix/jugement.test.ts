import { expect, it } from 'vitest';
import {
  type Ecoutee,
  juger,
  lireVocabulaire,
  ressemblance,
  SEUIL,
  type Vocabulaire,
} from './jugement.js';

const LIGNES = ['▁', 'a', 'b', 'c', 'ab', '▁a', 'A', '<blk>'];
const VOCABULAIRE = lireVocabulaire(LIGNES.map((jeton, i) => `${jeton} ${i}`).join('\n'));

/**
 * Une sortie du modèle : à chaque trame, le poids des jetons nommés ; -20 pour les autres.
 * Un poids est un logarithme : 0 est la certitude.
 */
const ecoutee = (...trames: Readonly<Record<string, number>>[]): Ecoutee => ({
  trames: trames.length,
  jetons: LIGNES.length,
  valeurs: Float32Array.from(trames.flatMap((t) => LIGNES.map((jeton) => t[jeton] ?? -20))),
});
const sur = (jeton: string) => ({ [jeton]: 0 });
const note = (son: Ecoutee, terme: string, vocabulaire: Vocabulaire = VOCABULAIRE) =>
  ressemblance(son, terme, vocabulaire);

it('le_vocabulaire_se_lit_ligne_a_ligne', () => {
  const { rangs, blanc } = lireVocabulaire('<unk> 0\n▁ein 2\n<blk> 7\n\n');
  expect([...rangs]).toEqual([
    ['<unk>', 0],
    ['▁ein', 2],
    ['<blk>', 7],
  ]);
  expect(blanc).toBe(7);
  // Une ligne sans jeton ne compte pas.
  expect(lireVocabulaire(' 4\n5').rangs.size).toBe(0);
  // Un jeton peut contenir une espace : la dernière coupe.
  expect(lireVocabulaire('a b 3').rangs.get('a b')).toBe(3);
});

it('un_son_qui_dit_le_terme_vaut_zero', () => {
  expect(note(ecoutee(sur('▁'), sur('a'), sur('b')), 'ab')).toBe(0);
  // Un jeton tenu, des blancs avant, entre et après.
  expect(
    note(ecoutee(sur('<blk>'), sur('▁a'), sur('▁a'), sur('<blk>'), sur('b'), sur('<blk>')), 'ab'),
  ).toBe(0);
});

it('tout_decoupage_en_jetons_est_permis', () => {
  expect(note(ecoutee(sur('▁'), sur('ab')), 'ab')).toBe(0);
  expect(note(ecoutee(sur('▁a'), sur('b')), 'ab')).toBe(0);
});

it('un_terme_absent_perd_a_chaque_lettre', () => {
  // « c » coûte 20 là où le son dit « b » : 20 pour deux lettres.
  expect(note(ecoutee(sur('▁'), sur('a'), sur('b')), 'ac')).toBe(-10);
  // Le même écart pèse moins dans un terme plus long.
  expect(note(ecoutee(sur('▁'), sur('a'), sur('b'), sur('a'), sur('b')), 'abac')).toBe(-5);
});

it('un_son_trop_court_ne_dit_pas_le_terme', () => {
  expect(note(ecoutee(sur('▁')), 'ab')).toBe(Number.NEGATIVE_INFINITY);
});

it('une_lettre_doublee_se_dit_en_deux_fois', () => {
  // Un même jeton tenu ne vaut qu'une lettre : un blanc sépare deux fois le même.
  const [d, a, b, blanc] = [sur('▁'), sur('a'), sur('b'), sur('<blk>')];
  const simple = ecoutee(d, a, b, b);
  const double = ecoutee(d, a, b, blanc, b);
  expect(note(simple, 'ab')).toBe(0);
  expect(note(simple, 'abb')).toBeLessThan(SEUIL);
  expect(note(double, 'abb')).toBe(0);
  expect(note(double, 'ab')).toBeLessThan(SEUIL);
  expect(juger(simple, ['ab'], ['abb'], VOCABULAIRE)).toBe('juste');
});

it('un_terme_hors_du_vocabulaire_ne_se_dit_pas', () => {
  expect(note(ecoutee(sur('▁'), sur('a')), 'az')).toBe(Number.NEGATIVE_INFINITY);
});

it('la_note_part_de_ce_que_le_son_donne_au_mieux', () => {
  // Un son flou : le mieux y vaut -1 par trame, et le terme aussi.
  const flou = (jeton: string) => ({ [jeton]: -1 });
  expect(note(ecoutee(flou('▁'), flou('a'), flou('b')), 'ab')).toBe(0);
  // Chaque trame se compare à son propre mieux, pas à celui d'une trame plus nette.
  expect(note(ecoutee(sur('▁'), flou('a'), flou('b')), 'ab')).toBe(0);
});

it('la_capitale_du_debut_est_indifferente', () => {
  const minuscule = ecoutee(sur('▁'), sur('a'), sur('b'));
  const capitale = ecoutee(sur('▁'), sur('A'), sur('b'));
  for (const son of [minuscule, capitale]) {
    expect(note(son, 'ab')).toBe(0);
    expect(note(son, 'Ab')).toBe(0);
  }
});

it('une_espace_ou_un_trait_d_union_commence_un_mot', () => {
  const son = ecoutee(sur('▁a'), sur('▁'), sur('b'));
  expect(note(son, 'a b')).toBe(0);
  expect(note(son, 'a-b')).toBe(0);
  expect(note(son, 'a - b')).toBe(0);
});

const DIT_AB = ecoutee(sur('▁'), sur('a'), sur('b'));

it('une_reponse_dite_est_juste', () => {
  expect(juger(DIT_AB, ['ab'], ['ac', 'cb'], VOCABULAIRE)).toBe('juste');
  expect(juger(DIT_AB, ['ab'], [], VOCABULAIRE)).toBe('juste');
  // L'une des réponses acceptées suffit.
  expect(juger(DIT_AB, ['cc', 'ab'], ['ac'], VOCABULAIRE)).toBe('juste');
});

it('une_voisine_dite_est_une_autre_reponse', () => {
  expect(juger(DIT_AB, ['ac'], ['cb', 'ab'], VOCABULAIRE)).toBe('autre');
});

it('un_son_qui_ne_ressemble_a_rien_est_un_doute', () => {
  expect(juger(DIT_AB, ['cc'], ['ca'], VOCABULAIRE)).toBe('doute');
  expect(juger(DIT_AB, ['cc'], [], VOCABULAIRE)).toBe('doute');
});

it('a_egalite_c_est_un_doute', () => {
  expect(juger(DIT_AB, ['ab'], ['Ab'], VOCABULAIRE)).toBe('doute');
});

it('le_seuil_est_celui_de_l_etude', () => {
  expect(SEUIL).toBe(-3.4);
  const penche = (perte: number) => ecoutee(sur('▁'), sur('a'), { b: -perte, '<blk>': 0 });
  // Deux lettres : une perte de 6,7 donne -3,35, une perte de 6,9 donne -3,45.
  expect(juger(penche(6.7), ['ab'], [], VOCABULAIRE)).toBe('juste');
  expect(juger(penche(6.9), ['ab'], [], VOCABULAIRE)).toBe('doute');
  expect(juger(penche(6.7), ['cc'], ['ab'], VOCABULAIRE)).toBe('autre');
  expect(juger(penche(6.9), ['cc'], ['ab'], VOCABULAIRE)).toBe('doute');
  // Au seuil même, 17 pour cinq lettres, c'est encore un doute.
  const [a, b] = [sur('a'), sur('b')];
  const auSeuil = ecoutee(sur('▁'), a, b, a, b, { a: -17, '<blk>': 0 });
  expect(note(auSeuil, 'ababa')).toBe(SEUIL);
  expect(juger(auSeuil, ['ababa'], [], VOCABULAIRE)).toBe('doute');
  expect(juger(auSeuil, ['ccccc'], ['ababa'], VOCABULAIRE)).toBe('doute');
});
