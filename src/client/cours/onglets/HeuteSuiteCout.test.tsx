// @vitest-environment happy-dom
import { cleanup } from '@testing-library/preact';
import { afterEach, expect, it, vi } from 'vitest';
import { dernieresReponses } from '../../../domaine/feuilles/deroulement.js';
import { rendreDansUnCoursVivant } from '../contexte-cours.fixture.js';
import { Heute } from './Heute.js';
import { contexteVu, finirLaSerie } from './onglets.fixture.js';

/*
 * Le coût de la suite proposée à la fin d'une séance (lot U2, U2-D31) : elle relit le journal pour
 * savoir quelle fiche est à remplir, et ne le fait que sur un écran de fin. Un espion sur la
 * relecture le garde : pendant une série, « Heute » ne l'appelle pas.
 */

vi.mock('../../../domaine/feuilles/deroulement.js', async (importer) => {
  const reel = await importer<typeof import('../../../domaine/feuilles/deroulement.js')>();
  return { ...reel, dernieresReponses: vi.fn(reel.dernieresReponses) };
});

afterEach(cleanup);

it('le_journal_ne_se_relit_pour_la_suite_qu_une_fois_la_serie_finie', () => {
  rendreDansUnCoursVivant(<Heute />, contexteVu(3));
  expect(dernieresReponses).not.toHaveBeenCalled();

  finirLaSerie(() => expect(dernieresReponses, 'pendant la série').not.toHaveBeenCalled());

  expect(dernieresReponses).toHaveBeenCalled();
});
