// @vitest-environment happy-dom
/*
 * Le morceau de gravure qui ne se charge pas (un appareil resté sans réseau avant le précache) : la carte
 * le dit à la place de la portée, et reste une carte.
 */
import { cleanup, waitFor } from '@testing-library/preact';
import { afterEach, expect, it, vi } from 'vitest';
import { contexteDeTest, rendreDansLeCours } from '../contexte-cours.fixture.js';
import { TEXTES_COURS } from '../textes-cours.js';
import { Portee } from './Portee.js';

vi.mock('./gravure.js', () => {
  throw new Error('morceau introuvable');
});

afterEach(cleanup);

it('sans_le_morceau_de_gravure_la_portee_dit_qu_elle_ne_s_affiche_pas', async () => {
  rendreDansLeCours(<Portee extrait={{ portee: 'sol', notes: 'C' }} />, contexteDeTest());
  const portee = document.querySelector('.portee') as HTMLElement;
  await waitFor(() => expect(portee.dataset.etat).toBe('echec'));
  expect(portee.textContent).toBe(TEXTES_COURS.de.musique_echec);
  expect(portee.querySelector('svg')).toBeNull();
});
