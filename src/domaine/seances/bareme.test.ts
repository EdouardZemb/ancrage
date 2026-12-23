import { expect, it } from 'vitest';
import { noteSuisse } from './bareme.js';

/* Ce fichier est muté : pas de `describe`. */

/** La note d'avant le lot F2 : une seule droite, de 1 à 6. */
const ancienneNote = (points: number, questions: number) =>
  Math.max(1, Math.min(6, Math.round(((5 * points) / questions + 1) * 2) / 2));

it('sans_seuil_la_note_est_celle_d_avant', () => {
  for (let questions = 1; questions <= 100; questions++) {
    for (let points = 0; points <= questions; points++) {
      expect(noteSuisse(points, questions), `${points}/${questions}`).toBe(
        ancienneNote(points, questions),
      );
    }
  }
});

it('le_seuil_donne_la_note_4_et_les_bouts_restent_1_et_6', () => {
  expect(noteSuisse(0, 20, 0.55)).toBe(1);
  expect(noteSuisse(11, 20, 0.55)).toBe(4);
  expect(noteSuisse(20, 20, 0.55)).toBe(6);
  expect(noteSuisse(4, 20, 0.2)).toBe(4);
});

it('deux_droites_de_part_et_d_autre_du_seuil', () => {
  // Sous le seuil : 1 + 3 × (0,275 / 0,55) = 2,5. Au-dessus : 4 + 2 × (0,225 / 0,45) = 5.
  expect(noteSuisse(11, 40, 0.55)).toBe(2.5);
  expect(noteSuisse(31, 40, 0.55)).toBe(5);
  // La droite du bas, prolongée, donnerait 5,5.
  expect(noteSuisse(32, 40, 0.55)).toBe(5);
});

it('un_demi_point_exact_s_arrondit_vers_le_haut', () => {
  // 4,25 en théorie, un peu moins en nombres à virgule.
  expect(noteSuisse(13, 20)).toBe(4.5);
  expect(noteSuisse(15, 20)).toBe(5);
  expect(noteSuisse(32, 50)).toBe(4); // 4,2
});

it('la_note_reste_entre_1_et_6', () => {
  expect(noteSuisse(60, 50)).toBe(6);
  expect(noteSuisse(-5, 50)).toBe(1);
  // Rien n'a été réussi : le prototype donnait NaN.
  expect(noteSuisse(0, 0)).toBe(1);
  expect(noteSuisse(3, 0)).toBe(1);
});

it.each([0, 1, -0.5, 1.5, Number.NaN, '0.55', '0.9', null])(
  'un_seuil_illisible_vaut_60_pour_cent : %s',
  (seuil) => {
    expect(noteSuisse(12, 20, seuil)).toBe(4);
    expect(noteSuisse(11, 20, seuil)).toBe(4); // 3,75
    expect(noteSuisse(10, 20, seuil)).toBe(3.5);
  },
);
