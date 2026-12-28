// @vitest-environment happy-dom
import { cleanup } from '@testing-library/preact';
import { afterEach, expect, it, vi } from 'vitest';
import { CHAPITRE_1 } from '../../../domaine/cours/cours.fixture.js';
import { memoiresFsrs } from '../../../domaine/progression/fsrs.js';
import { rendreDansUnCoursVivant } from '../contexte-cours.fixture.js';
import { Heute } from './Heute.js';
import { contexteVu, finirLaSerie } from './onglets.fixture.js';

/*
 * Le coût de la portion par fragilité (lot M25, M25-D6) : classer les dues du matin demande de
 * rejouer leur mémoire, ce qui grandit avec le journal. L'état du matin ne change pas de la journée :
 * ce rejeu ne se refait pas d'une réponse à l'autre (M11). Un espion le garde. Données factices,
 * écrites à la main (invariant 7).
 */

vi.mock('../../../domaine/progression/fsrs.js', async (importer) => {
  const reel = await importer<typeof import('../../../domaine/progression/fsrs.js')>();
  return { ...reel, memoiresFsrs: vi.fn(reel.memoiresFsrs) };
});

afterEach(cleanup);

const EN_FSRS = {
  planning: {
    etapes: [{ titre: 'Woche 1', seance: '2026-10-14', genre: 'cours', modules: [CHAPITRE_1] }],
  },
  memoire: { algorithme: 'fsrs', retention: 0.9, examen: '2026-12-01' },
};

it('les_memoires_ne_se_rejouent_pas_pendant_une_serie', () => {
  // Vingt-trois dues pour une portion de vingt : la journée déborde.
  rendreDansUnCoursVivant(<Heute />, contexteVu(23, EN_FSRS));
  expect(document.body.textContent).toContain('angestaut');
  expect(memoiresFsrs).toHaveBeenCalledTimes(1);

  let reponses = 0;
  finirLaSerie(() => {
    reponses++;
  });
  expect(reponses).toBe(20);
  expect(memoiresFsrs).toHaveBeenCalledTimes(1);
});
