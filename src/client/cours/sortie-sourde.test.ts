// @vitest-environment happy-dom
/*
 * Ce qui reparaît quand un écran sans rien autour se quitte (l'en-tête du cours, le retour aux
 * cours) n'écoute pas le doigt pendant 400 ms (U3-D3) : le second de deux touchers sur le bouton
 * pour quitter tombe là où le retour aux cours revient.
 */
import { afterEach, expect, it, vi } from 'vitest';
import { assourdirCeQuiRevient } from './composants-cours.js';

/** La marque de `body` que lit la feuille de style. */
const sourd = () => document.body.hasAttribute('data-retour-sourd');

afterEach(() => {
  vi.useRealTimers();
  delete document.body.dataset.retourSourd;
});

it('ce_qui_revient_n_ecoute_pas_le_doigt_400_ms', () => {
  vi.useFakeTimers();
  expect(sourd()).toBe(false);

  assourdirCeQuiRevient();

  expect(sourd()).toBe(true);
  vi.advanceTimersByTime(399);
  expect(sourd()).toBe(true);
  vi.advanceTimersByTime(1);
  expect(sourd()).toBe(false);
  expect(vi.getTimerCount()).toBe(0);
});

it('une_seconde_sortie_pendant_le_delai_le_fait_repartir', () => {
  vi.useFakeTimers();
  assourdirCeQuiRevient();
  vi.advanceTimersByTime(300);
  assourdirCeQuiRevient();

  vi.advanceTimersByTime(399);
  expect(sourd()).toBe(true);
  vi.advanceTimersByTime(1);
  expect(sourd()).toBe(false);
  expect(vi.getTimerCount()).toBe(0);
});
