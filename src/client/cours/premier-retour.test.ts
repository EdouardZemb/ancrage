import { expect, it } from 'vitest';
import { coursServiDeTest } from '../../domaine/cours/cours.fixture.js';
import { preparerCours } from '../../domaine/cours/prepare.js';
import { premierRetourDuCours } from './premier-retour.js';

it('le_premier_retour_d_une_carte_reussie_vient_de_l_ordonnanceur_du_cours', () => {
  // En Leitner, une carte neuve réussie passe à la première boîte : son intervalle, en jours.
  const servi = coursServiDeTest();
  const retour = (intervalles: number[]) =>
    premierRetourDuCours(
      preparerCours({ ...servi, leitner: { ...servi.leitner, intervalles } }),
      '2026-10-17',
    );
  const [unite] = preparerCours(servi).unites;
  expect(retour([0, 3, 4, 6, 8, 16])(unite.id)).toBe(3);
  expect(retour([0, 5, 6, 7, 8, 16])(unite.id)).toBe(5);
  // Deux fois la même carte : le même retour.
  const memes = retour([0, 3, 4, 6, 8, 16]);
  expect([memes(unite.id), memes(unite.id)]).toEqual([3, 3]);
});
