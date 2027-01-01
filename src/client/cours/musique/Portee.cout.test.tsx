// @vitest-environment happy-dom
/*
 * Le coût (MU1-D6, MU1-D17) : le morceau de gravure ne se charge qu'à la première portée. Une carte de
 * texte, retournée, ne le demande pas.
 */
import { cleanup, waitFor } from '@testing-library/preact';
import { afterEach, expect, it, vi } from 'vitest';
import { contexteDeTest, rendreDansLeCours } from '../contexte-cours.fixture.js';
import { ETAT_DE_CARTE_NEUF, QuestionCarte } from '../questions/QuestionCarte.js';
import { Portee } from './Portee.js';

const charges = vi.hoisted(() => ({ nombre: 0 }));
vi.mock('./gravure.js', () => {
  charges.nombre += 1;
  return { graver: () => {} };
});

afterEach(cleanup);

it('une_carte_sans_extrait_ne_charge_pas_la_gravure_et_la_premiere_portee_la_charge', async () => {
  const contexte = contexteDeTest();
  const unite = contexte.cours.unites[0];
  rendreDansLeCours(
    <QuestionCarte
      unite={unite}
      saisie={false}
      etat={{ ...ETAT_DE_CARTE_NEUF, retournee: true }}
      onEtat={() => {}}
      onReponse={() => {}}
    />,
    contexte,
  );
  // Le temps d'un import : rien n'est demandé.
  await new Promise((fini) => setTimeout(fini, 20));
  expect(charges.nombre).toBe(0);
  cleanup();

  rendreDansLeCours(<Portee extrait={{ portee: 'sol', notes: 'C' }} />, contexteDeTest());
  await waitFor(() => expect(charges.nombre).toBe(1));
});
