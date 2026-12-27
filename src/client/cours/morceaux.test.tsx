// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/preact';
import { afterEach, expect, it } from 'vitest';
import { Morceaux } from './composants-cours.js';

afterEach(cleanup);

/** Les morceaux insécables de la ligne rendue, puis son texte entier. */
function ligne(morceaux: readonly string[]): { insecables: (string | null)[]; texte: string } {
  const { container } = render(
    <span class="progressline">
      <Morceaux morceaux={morceaux} />
    </span>,
  );
  return {
    insecables: [...container.querySelectorAll('.progressline > .morceau')].map(
      (morceau) => morceau.textContent,
    ),
    texte: container.textContent ?? '',
  };
}

it('chaque_morceau_d_une_ligne_est_insecable_et_un_point_les_separe', () => {
  // La ligne ne se coupe qu'entre deux morceaux : le « · » reste hors d'eux (U2-D12).
  const rendue = ligne(['0 / 0 richtig', '0 von 5 Aufgaben gekonnt']);

  expect(rendue.insecables).toStrictEqual(['0 / 0 richtig', '0 von 5 Aufgaben gekonnt']);
  expect(rendue.texte).toBe('0 / 0 richtig · 0 von 5 Aufgaben gekonnt');
});

it('un_morceau_seul_n_a_pas_de_point', () => {
  const rendue = ligne(['2 von 9 Strukturen gekonnt']);

  expect(rendue.insecables).toStrictEqual(['2 von 9 Strukturen gekonnt']);
  expect(rendue.texte).toBe('2 von 9 Strukturen gekonnt');
});

it('trois_morceaux_ont_deux_points', () => {
  expect(ligne(['a b', 'c d', 'e f']).texte).toBe('a b · c d · e f');
});
