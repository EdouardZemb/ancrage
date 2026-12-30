import { expect, it } from 'vitest';
import { creerPlafondDuJour } from './plafond.js';

const DEBUT = new Date('2026-10-18T08:00:00.000Z');
const apres = (ms: number) => new Date(DEBUT.getTime() + ms);
const UN_JOUR = 24 * 60 * 60 * 1000;

it('plafond_atteint_au_nombre_exact_par_personne', () => {
  const plafond = creerPlafondDuJour(10);
  expect(plafond.atteint('a', DEBUT)).toBe(false);

  plafond.compter('a', 6, DEBUT);
  plafond.compter('a', 3, apres(1));
  expect(plafond.atteint('a', apres(2))).toBe(false);
  plafond.compter('a', 1, apres(3));

  expect(plafond.atteint('a', apres(4))).toBe(true);
  expect(plafond.atteint('b', apres(4))).toBe(false);
});

it('plafond_oublie_apres_un_jour', () => {
  const plafond = creerPlafondDuJour(10);
  plafond.compter('a', 10, DEBUT);

  expect(plafond.atteint('a', apres(UN_JOUR - 1))).toBe(true);
  expect(plafond.atteint('a', apres(UN_JOUR))).toBe(false);

  // La fenêtre suivante part de son premier ajout.
  plafond.compter('a', 10, apres(UN_JOUR + 5));
  expect(plafond.atteint('a', apres(2 * UN_JOUR + 4))).toBe(true);
  expect(plafond.atteint('a', apres(2 * UN_JOUR + 5))).toBe(false);
});
