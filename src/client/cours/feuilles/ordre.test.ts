import { expect, it } from 'vitest';
import { enOrdre } from './ordre.js';

it('des_choix_qui_portent_un_rang_se_rangent_par_ce_rang', () => {
  expect(enOrdre(['Rang 3', 'Rang 10', 'Rang 1', 'Rang 2'])).toEqual([
    'Rang 1',
    'Rang 2',
    'Rang 3',
    'Rang 10',
  ]);
  expect(enOrdre(['3.', '1.', '2.'])).toEqual(['1.', '2.', '3.']);
});

it('des_choix_sans_rang_commun_gardent_leur_ordre', () => {
  // Un seul choix sans nombre, ou des libellés différents autour du nombre : rien ne bouge.
  expect(enOrdre(['Rang 3', 'aucun', 'Rang 1'])).toEqual(['Rang 3', 'aucun', 'Rang 1']);
  expect(enOrdre(['Rang 3', 'Palier 1'])).toEqual(['Rang 3', 'Palier 1']);
  expect(enOrdre(['b', 'a'])).toEqual(['b', 'a']);
  expect(enOrdre([])).toEqual([]);
  // Deux fois le même rang : l'ordre ne dirait rien.
  expect(enOrdre(['Rang 2', 'Rang 2', 'Rang 1'])).toEqual(['Rang 2', 'Rang 2', 'Rang 1']);
});
