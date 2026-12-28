// @vitest-environment happy-dom
/*
 * Quand l'écran du cours change sous le doigt (un écran sans rien autour s'ouvre ou se quitte, une
 * étape de fiche s'ouvre), le cours n'écoute pas le doigt pendant 400 ms (U3-D12) : le second de
 * deux touchers tombe là où autre chose vient de paraître.
 */
import { afterEach, expect, it, vi } from 'vitest';
import { assourdirLeCours } from './composants-cours.js';

/** La marque de `body` que lit la feuille de style. */
const sourd = () => document.body.hasAttribute('data-cours-sourd');

afterEach(() => {
  vi.useRealTimers();
  delete document.body.dataset.coursSourd;
});

it('le_cours_n_ecoute_pas_le_doigt_400_ms', () => {
  vi.useFakeTimers();
  expect(sourd()).toBe(false);

  assourdirLeCours();

  expect(sourd()).toBe(true);
  vi.advanceTimersByTime(399);
  expect(sourd()).toBe(true);
  vi.advanceTimersByTime(1);
  expect(sourd()).toBe(false);
  expect(vi.getTimerCount()).toBe(0);
});

it('un_second_changement_pendant_le_delai_le_fait_repartir', () => {
  vi.useFakeTimers();
  assourdirLeCours();
  vi.advanceTimersByTime(300);
  assourdirLeCours();

  vi.advanceTimersByTime(399);
  expect(sourd()).toBe(true);
  vi.advanceTimersByTime(1);
  expect(sourd()).toBe(false);
  expect(vi.getTimerCount()).toBe(0);
});
