import { expect, it } from 'vitest';
import { reponsesDicibles, voisinesDe } from './dicible.js';

const dicibles = (reponse: string, reponses?: string[]) =>
  reponsesDicibles({ reponse, ...(reponses && { reponses }) });

it('un_a_trois_mots_se_disent', () => {
  expect(dicibles('Gabel')).toEqual(['Gabel']);
  expect(dicibles('kalte Suppe')).toEqual(['kalte Suppe']);
  expect(dicibles('Salz-Butter')).toEqual(['Salz-Butter']);
  expect(dicibles('Salz und Pfeffer')).toEqual(['Salz und Pfeffer']);
  expect(dicibles('Salz und viel Pfeffer')).toEqual([]);
});

it('ce_qui_ne_se_compare_pas_a_un_son_est_ecarte', () => {
  for (const reponse of [
    '',
    'Ei',
    '-lich',
    'ver-',
    'TK',
    'TK-Gemüse',
    'Gemüse-TK',
    '3 Eier',
    'Salz, Pfeffer',
  ]) {
    expect(dicibles(reponse), reponse).toEqual([]);
  }
});

it('chaque_ecriture_acceptee_compte_une_fois', () => {
  expect(dicibles('Möhre (die) / Karotte')).toEqual(['Möhre', 'Karotte']);
  expect(dicibles('Möhre', ['Möhre', 'gelbe Rübe', '3 Rüben'])).toEqual(['Möhre', 'gelbe Rübe']);
  expect(dicibles('Guten Appetit!')).toEqual(['Guten Appetit']);
});

it('les_voisines_sont_les_plus_proches_a_l_ecrit', () => {
  const toutes = ['Pfanne', 'Kanne', 'Zitrone', 'Kante'];
  expect(voisinesDe(['Kanne'], toutes)).toEqual(['Kante', 'Pfanne', 'Zitrone']);
  // La plus proche de l'une des attendues suffit.
  expect(voisinesDe(['Zitrone', 'Kabeljau'], ['Zibela', 'Zitronen'])[0]).toBe('Zitronen');
});

it('une_autre_graphie_de_la_reponse_n_est_pas_une_voisine', () => {
  expect(voisinesDe(['Cacao'], ['Kakao', 'cacao', 'Kabeljau'])).toEqual(['Kabeljau']);
});

it('vingt_voisines_au_plus', () => {
  const toutes = Array.from({ length: 30 }, (_, i) => `Sorte ${String.fromCharCode(97 + i)}`);
  expect(voisinesDe(['Gabel'], toutes)).toHaveLength(20);
});
