// @vitest-environment happy-dom
import { cleanup } from '@testing-library/preact';
import { afterEach, expect, it, vi } from 'vitest';
import { CHAPITRE_1, CHAPITRE_2 } from '../../../domaine/cours/cours.fixture.js';
import { prevision } from '../../../domaine/seances/portion.js';
import { rendreDansUnCoursVivant } from '../contexte-cours.fixture.js';
import { Heute } from './Heute.js';
import { contexteVu, finirLaSerie } from './onglets.fixture.js';

/*
 * Le coût de la ligne du rattrapage (lot M25, M25-D3) : à une étape sans carte qui sert à rattraper,
 * « Heute » calcule la prévision avant la première réponse du jour, pour dire ce qui restera à
 * l'ouverture suivante. La prévision parcourt chaque jour jusqu'à cette ouverture : elle ne se
 * refait pas pendant une série, où rien ne la montre. Un espion le garde. Données factices, écrites
 * à la main (invariant 7).
 */

vi.mock('../../../domaine/seances/portion.js', async (importer) => {
  const reel = await importer<typeof import('../../../domaine/seances/portion.js')>();
  return { ...reel, prevision: vi.fn(reel.prevision) };
});

afterEach(cleanup);

/** L'étape en cours, ouverte le 16 octobre, ne cite que des exercices ; la suivante s'ouvre le 21. */
const A_L_ETAPE = {
  planning: {
    etapes: [
      { titre: 'Woche 1', seance: '2026-10-07', genre: 'cours', modules: [CHAPITRE_1, CHAPITRE_2] },
      { titre: 'Woche 2', seance: '2026-10-16', genre: 'revision', modules: ['ex000001'] },
      { titre: 'Woche 3', seance: '2026-10-21', genre: 'cours', modules: ['sc000001'] },
    ],
  },
  memoire: { algorithme: 'fsrs', retention: 0.9, examen: '2026-12-01' },
};

it.each([
  // La ligne du rattrapage, puis celle d'un jour qui déborde, vingt-trois dues pour vingt places.
  { vues: 5, dit: 'aufzuholen' },
  { vues: 23, dit: 'angestaut' },
])('la_prevision_ne_se_refait_pas_pendant_une_serie_$dit', ({ vues, dit }) => {
  vi.mocked(prevision).mockClear();
  rendreDansUnCoursVivant(<Heute />, contexteVu(vues, A_L_ETAPE));
  expect(document.body.textContent).toContain(dit);
  // La ligne est là : la prévision a servi.
  expect(prevision).toHaveBeenCalled();
  const previsions = vi.mocked(prevision).mock.calls.length;

  let reponses = 0;
  finirLaSerie(() => {
    // Ni à la carte retournée, ni d'une réponse à l'autre, jusqu'à l'écran de fin.
    expect(prevision, 'pendant la série').toHaveBeenCalledTimes(previsions);
    reponses++;
  });
  expect(reponses).toBeGreaterThan(2);

  // L'écran de fin montre ce qui vient : la prévision y sert de nouveau.
  expect(vi.mocked(prevision).mock.calls.length).toBeGreaterThan(previsions);
});
