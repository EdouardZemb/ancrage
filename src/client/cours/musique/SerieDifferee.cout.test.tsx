// @vitest-environment happy-dom
/*
 * Le coût de la série (lot MU2) : son écran est un morceau à part, chargé à la première carte tirée
 * posée. Une séance sans carte tirée ne le demande pas.
 */
import { cleanup, waitFor } from '@testing-library/preact';
import { afterEach, expect, it, vi } from 'vitest';
import { coursServiDeTest } from '../../../domaine/cours/cours.fixture.js';
import { rendreDansUnCoursVivant } from '../contexte-cours.fixture.js';
import { Heute } from '../onglets/Heute.js';
import { contexteVu, repondreJuste } from '../onglets/onglets.fixture.js';

const charges = vi.hoisted(() => ({ nombre: 0 }));
vi.mock('./SerieDeNotes.js', () => {
  charges.nombre += 1;
  return { SerieDeNotes: () => <p>série</p> };
});

afterEach(cleanup);

const TIRAGE = { portee: 'sol', de: 'C', a: 'G', secondes: 30, seuil: 20 } as const;

it('une_seance_sans_carte_tiree_ne_charge_pas_la_serie_et_la_premiere_carte_tiree_la_charge', async () => {
  rendreDansUnCoursVivant(<Heute />, contexteVu(3));
  for (let i = 0; i < 3; i++) repondreJuste();
  // Le temps d'un import : rien n'est demandé.
  await new Promise((fini) => setTimeout(fini, 20));
  expect(charges.nombre).toBe(0);
  cleanup();

  const servi = coursServiDeTest();
  const modules = servi.modules.map((module) =>
    module.type === 'cartes'
      ? {
          ...module,
          cartes: module.cartes.map((carte) =>
            carte.id === 'c1000001' ? { ...carte, musique: { tirage: TIRAGE } } : carte,
          ),
        }
      : module,
  );
  rendreDansUnCoursVivant(<Heute />, contexteVu(1, { modules }));
  await waitFor(() => expect(charges.nombre).toBe(1));
});
