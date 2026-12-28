// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/preact';
import { afterEach, expect, it, vi } from 'vitest';
import { pointsDeDepart } from '../../../domaine/seances/horizon.js';
import {
  contexteDeTest,
  rendreDansUnCoursVivant,
  reponseDeTest,
} from '../contexte-cours.fixture.js';
import { TEXTES_COURS } from '../textes-cours.js';
import { Heute } from './Heute.js';
import {
  cliquer,
  contexteVu,
  coursALiens,
  finirLaSerie,
  repondreJuste,
} from './onglets.fixture.js';

/*
 * Le coût de l'horizon (N4-D5) : il relit le journal, et ne le fait que sur un écran de fin, une fois
 * par état du journal. Un espion sur la relecture le garde.
 */

vi.mock('../../../domaine/seances/horizon.js', async (importer) => {
  const reel = await importer<typeof import('../../../domaine/seances/horizon.js')>();
  return { ...reel, pointsDeDepart: vi.fn(reel.pointsDeDepart) };
});

afterEach(() => {
  cleanup();
  vi.mocked(pointsDeDepart).mockClear();
});

const t = TEXTES_COURS.de;
const journauxLus = () =>
  vi.mocked(pointsDeDepart).mock.calls.map(([, , evenements]) => evenements);

it('le_journal_ne_se_relit_pour_l_horizon_qu_une_fois_la_serie_finie', () => {
  rendreDansUnCoursVivant(<Heute />, contexteVu(3));
  finirLaSerie(() => expect(pointsDeDepart, 'pendant la série').not.toHaveBeenCalled());
  expect(vi.mocked(pointsDeDepart).mock.calls.length).toBeGreaterThan(0);
  expect(new Set(journauxLus()).size).toBe(journauxLus().length);
});

it('ni_la_carte_d_une_notion_ni_le_retour_ne_relisent_le_meme_journal', () => {
  // « Magen » emploie « Herz », solide et due.
  const cours = coursALiens({ c1000005: ['c1000001'] });
  const evenements = ['2026-08-20', '2026-08-21', '2026-08-23', '2026-08-27'].map((jour, i) =>
    reponseDeTest(i, 'c1000001', true, jour),
  );
  const contexte = contexteDeTest({ cours, evenements });
  rendreDansUnCoursVivant(<Heute />, contexte);
  repondreJuste();
  if (screen.queryByRole('button', { name: t.heute_arreter })) cliquer(t.heute_arreter);
  const avant = journauxLus().length;
  expect(avant).toBeGreaterThan(0);
  cliquer('Magen');
  cliquer(t.horizon_retour);
  expect(journauxLus()).toHaveLength(avant);
  cliquer('Magen');
  repondreJuste();
  expect(new Set(journauxLus()).size).toBe(journauxLus().length);
});
