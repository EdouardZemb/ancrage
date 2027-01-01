import { expect, it, vi } from 'vitest';
import { COURS_A_VERIFIER, COURS_SOURCE } from '../cours-factices.fixture.js';
import { creerCatalogue, tireDe } from './catalogue.js';

it('remplacer_un_cours_garde_sa_place_et_les_autres', () => {
  const catalogue = creerCatalogue([COURS_A_VERIFIER, COURS_SOURCE]);
  const neuf = { ...COURS_A_VERIFIER, titre: 'Neu' };

  catalogue.remplacer(neuf);

  expect(catalogue.cours()).toStrictEqual([neuf, COURS_SOURCE]);
  expect(catalogue.cours()[1]).toBe(COURS_SOURCE);
});

it('ce_qui_se_tire_des_cours_ne_se_recalcule_qu_apres_un_remplacement', () => {
  const catalogue = creerCatalogue([COURS_A_VERIFIER]);
  const titres = vi.fn((cours: readonly { titre: string }[]) => cours.map(({ titre }) => titre));
  const lire = tireDe(catalogue, titres);

  expect([lire(), lire()]).toStrictEqual([['Übungskurs'], ['Übungskurs']]);
  expect(titres).toHaveBeenCalledTimes(1);
  catalogue.remplacer({ ...COURS_A_VERIFIER, titre: 'Neu' });
  expect(lire()).toStrictEqual(['Neu']);
});
