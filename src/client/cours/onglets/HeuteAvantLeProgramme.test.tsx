// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/preact';
import { afterEach, expect, it } from 'vitest';
import { CHAPITRE_1, CHAPITRE_2, coursServiDeTest } from '../../../domaine/cours/cours.fixture.js';
import { contexteDeTest, rendreDansLeCours } from '../contexte-cours.fixture.js';
import { TEXTES_COURS } from '../textes-cours.js';
import { Heute } from './Heute.js';

/*
 * Un cours ouvert avant la première étape de son planning (nous sommes le 17/10/2026). Données
 * factices, écrites à la main (invariant 7).
 */

afterEach(cleanup);

const page = () => document.body.textContent ?? '';

function ouvrir(premiere: string, langue: 'de' | 'fr' = 'de') {
  const planning = {
    etapes: [
      { titre: 'Woche 1', seance: premiere, genre: 'cours', modules: [CHAPITRE_1] },
      { titre: 'Woche 2', seance: '2026-10-26', genre: 'cours', modules: [CHAPITRE_2] },
    ],
  };
  const cours = { ...coursServiDeTest(), langue, planning };
  rendreDansLeCours(<Heute />, contexteDeTest({ cours }));
}

it('avant_la_premiere_etape_heute_dit_quand_le_programme_commence', () => {
  ouvrir('2026-10-19');
  expect(screen.getByRole('heading', { name: TEXTES_COURS.de.heute_rien })).toBeTruthy();
  expect(page()).toContain('Der «Lernplan» beginnt am 19.10.2026.');
});

it('en_francais_aussi', () => {
  ouvrir('2026-10-19', 'fr');
  expect(page()).toMatch(/Le « Programme » commence le 19.*2026\./);
});

it('le_jour_de_la_premiere_etape_la_seance_commence_sans_cette_phrase', () => {
  ouvrir('2026-10-17');
  expect(screen.queryByRole('heading', { name: TEXTES_COURS.de.heute_rien })).toBeNull();
  expect(page()).not.toContain('beginnt am');
});
