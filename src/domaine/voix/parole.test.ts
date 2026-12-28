import { expect, it } from 'vitest';
import { parole } from './parole.js';

/** Un son de tranches de 20 ms, chacune à un niveau constant. */
const son = (...tranches: (readonly [nombre: number, niveau: number])[]) =>
  Float32Array.from(
    tranches.flatMap(([nombre, niveau]) =>
      Array.from({ length: nombre * 320 }, (_, i) => (i % 2 === 0 ? niveau : -niveau)),
    ),
  );

it('un_silence_n_a_pas_de_parole', () => {
  expect(parole(son([100, 0]))).toBeUndefined();
  expect(parole(son([50, 0], [20, 0.004], [50, 0]))).toBeUndefined();
  expect(parole(new Float32Array(0))).toBeUndefined();
});

it('un_fond_regulier_n_est_pas_une_parole', () => {
  expect(parole(son([100, 0.1]))).toBeUndefined();
  expect(parole(son([50, 0.1], [20, 0.29], [50, 0.1]))).toBeUndefined();
  // Trois fois le fond, tout juste.
  expect(parole(son([50, 0.25], [20, 0.75], [50, 0.25]))).toBeUndefined();
  expect(parole(son([50, 0.1], [20, 0.31], [50, 0.1]))).toBeDefined();
});

it('un_choc_n_est_pas_une_parole', () => {
  expect(parole(son([50, 0], [5, 0.5], [50, 0]))).toBeUndefined();
  expect(parole(son([50, 0], [6, 0.5], [50, 0]))).toBeDefined();
});

it('la_parole_garde_une_marge_des_deux_cotes', () => {
  // De 1 s à 1,4 s : 300 ms gardées avant et après.
  expect(parole(son([50, 0], [20, 0.5], [50, 0]))).toHaveLength(16000);
  const dite = parole(son([50, 0], [20, 0.5], [50, 0]));
  expect(dite?.findIndex((v) => v !== 0)).toBe(4800);
});

it('la_marge_s_arrete_aux_bords_du_son', () => {
  expect(parole(son([5, 0], [20, 0.5], [50, 0]))).toHaveLength(25 * 320 + 4800);
  expect(parole(son([50, 0], [20, 0.5], [5, 0]))).toHaveLength(25 * 320 + 4800);
});

it('une_hesitation_au_milieu_reste_dans_la_parole', () => {
  expect(parole(son([50, 0], [10, 0.5], [30, 0], [10, 0.2], [50, 0]))).toHaveLength(
    50 * 320 + 9600,
  );
});
