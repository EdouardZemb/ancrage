import { expect, it } from 'vitest';
import { BANDES, FREQUENCE, spectre } from './spectre.js';

/** Un sifflement qui monte de 300 à 3 300 Hz en une demi-seconde, sur un fond léger. */
const sifflement = Float32Array.from({ length: 8000 }, (_, i) => {
  const t = i / FREQUENCE;
  const force = 0.4 * Math.sin((Math.PI * i) / 8000);
  const fond = 0.01 * (((i * 7919) % 101) / 50 - 1);
  return force * Math.sin(2 * Math.PI * (300 + 3000 * t) * t) + fond;
});

it('le_spectre_est_celui_qu_attend_le_modele', () => {
  const { trames, valeurs } = spectre(sifflement);
  expect(trames).toBe(51);
  expect(valeurs).toHaveLength(BANDES * trames);
  // Calculé à part, avec librosa et les réglages du modèle : trames 0, 1, 10, 25, 40 et 50.
  const reference: readonly (readonly [bande: number, valeurs: readonly number[]])[] = [
    [0, [-0.07, -0.1, -0.09, -0.16, -0.18, 6.97]],
    [5, [4.52, 3.12, -0.29, -0.38, -0.35, 3.6]],
    [20, [-0.52, -0.43, 2.25, -0.4, -0.41, -0.01]],
    [40, [-0.58, -0.46, -0.45, 2.84, -0.45, -0.59]],
    [60, [-0.86, -0.01, -0.12, -0.11, -0.14, 6.96]],
    [79, [-5.12, 0.19, 0.2, 0.2, 0.2, -4.67]],
  ];
  for (const [bande, attendues] of reference) {
    const lues = [0, 1, 10, 25, 40, 50].map((t) => valeurs[bande * trames + t]);
    attendues.forEach((attendue, i) => {
      expect(Math.abs(lues[i] - attendue), `bande ${bande}, ${i}`).toBeLessThan(0.006);
    });
  }
});

it('chaque_bande_a_une_moyenne_nulle_et_un_ecart_de_un', () => {
  const { trames, valeurs } = spectre(sifflement);
  for (const bande of [0, 33, 79]) {
    const siennes = [...valeurs.subarray(bande * trames, (bande + 1) * trames)];
    const moyenne = siennes.reduce((a, b) => a + b) / trames;
    expect(moyenne).toBeCloseTo(0, 5);
    expect(siennes.reduce((a, b) => a + (b - moyenne) ** 2, 0) / (trames - 1)).toBeCloseTo(1, 3);
  }
});

it('un_silence_donne_des_zeros', () => {
  expect(spectre(new Float32Array(1600)).valeurs.every((v) => Object.is(v, 0))).toBe(true);
});

it('une_trame_tous_les_dix_millisecondes', () => {
  expect(spectre(new Float32Array(1599)).trames).toBe(10);
  expect(spectre(new Float32Array(1600)).trames).toBe(11);
});
