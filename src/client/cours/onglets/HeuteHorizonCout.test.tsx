// @vitest-environment happy-dom
import { cleanup } from '@testing-library/preact';
import { afterEach, expect, it, vi } from 'vitest';
import { pointsDeDepart } from '../../../domaine/seances/horizon.js';
import { rendreDansUnCoursVivant } from '../contexte-cours.fixture.js';
import { Heute } from './Heute.js';
import { contexteVu, finirLaSerie } from './onglets.fixture.js';

/*
 * Le coût de l'horizon (N4-D5) : il relit le journal, et ne le fait que sur un écran de fin, une fois
 * par état du journal. Un espion sur la relecture le garde.
 */

vi.mock('../../../domaine/seances/horizon.js', async (importer) => {
  const reel = await importer<typeof import('../../../domaine/seances/horizon.js')>();
  return { ...reel, pointsDeDepart: vi.fn(reel.pointsDeDepart) };
});

afterEach(cleanup);

it('le_journal_ne_se_relit_pour_l_horizon_qu_une_fois_la_serie_finie', () => {
  rendreDansUnCoursVivant(<Heute />, contexteVu(3));
  finirLaSerie(() => expect(pointsDeDepart, 'pendant la série').not.toHaveBeenCalled());
  expect(vi.mocked(pointsDeDepart).mock.calls.length).toBeGreaterThan(0);
  const journaux = vi.mocked(pointsDeDepart).mock.calls.map(([, , evenements]) => evenements);
  expect(new Set(journaux).size).toBe(journaux.length);
});
