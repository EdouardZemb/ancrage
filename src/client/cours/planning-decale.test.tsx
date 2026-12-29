// @vitest-environment happy-dom
import { cleanup } from '@testing-library/preact';
import type { ComponentChild } from 'preact';
import { afterEach, describe, expect, it } from 'vitest';
import { CHAPITRE_1, CHAPITRE_2, coursServiDeTest } from '../../domaine/cours/cours.fixture.js';
import type { CoursServi } from '../../domaine/cours/servi.js';
import type { Decalage } from '../../domaine/journal/evenement.js';
import { contexteDeTest, rendreDansLeCours, reponseDeTest } from './contexte-cours.fixture.js';
import { Apercu } from './onglets/Apercu.js';
import { Examen } from './onglets/Examen.js';
import { Heute } from './onglets/Heute.js';
import { Planning } from './onglets/Planning.js';
import { TEXTES_COURS } from './textes-cours.js';

afterEach(cleanup);

/*
 * Les lecteurs du planning (M26-D18) : décalé par la personne, ou écrit d'avance à ces dates-là dans le
 * manifeste, chaque écran rend la même page. Données factices ; le jour de test est le 17/10/2026.
 */

const EVENEMENTS = [reponseDeTest(0, 'zz000000', true, '2026-10-01')];
/** Le 9, la semaine 2 est ouverte ; la semaine 3, du 15, et l'examen du palier, du 15 aussi, reculent. */
const POSES: Decalage[] = [{ depuis: '2026-10-09', semaines: 1 }];

function cours(semaine: number, decalage: boolean): CoursServi {
  return {
    ...coursServiDeTest(),
    memoire: { algorithme: 'fsrs', retention: 0.9, examen: '2026-11-12' },
    planning: {
      decalage,
      paliers: [
        {
          id: 'palier01',
          titre: 'Backstube',
          but: 'Ein Rezept lesen',
          examen: { semaine, taille: 5, barre: 0.6 },
        },
      ],
      etapes: [
        { titre: 'Woche 1', semaine: 1, palier: 'palier01', modules: [] },
        { titre: 'Woche 2', semaine: 2, palier: 'palier01', modules: [CHAPITRE_1] },
        { titre: 'Woche 3', semaine, palier: 'palier01', modules: [CHAPITRE_2] },
      ],
    },
  } as CoursServi;
}

/** L'écran rendu, sans le geste du décalage, qui n'est offert qu'au cours qui le permet. */
function page(ecran: ComponentChild, servi: CoursServi, decalages: Decalage[]): string {
  const contexte = contexteDeTest({ cours: servi, evenements: EVENEMENTS });
  const { container } = rendreDansLeCours(ecran, { ...contexte, decalages });
  for (const repli of container.querySelectorAll('details')) {
    if (repli.textContent?.startsWith(TEXTES_COURS.de.decalage_titre)) repli.remove();
  }
  // Une case cochée n'est pas dans le HTML.
  const cases = [...container.querySelectorAll('input')].map(({ checked }) => checked);
  const html = container.innerHTML + JSON.stringify(cases);
  cleanup();
  return html;
}

describe('un planning décalé', () => {
  it.each([
    ['heute', <Heute key="h" />],
    ['programme', <Planning key="p" />],
    ['apercu', <Apercu key="a" />],
    ['examen', <Examen key="e" />],
  ])('se_lit_comme_un_planning_ecrit_a_ces_dates_%s', (_nom, ecran) => {
    const decale = page(ecran, cours(3, true), POSES);
    expect(decale).toBe(page(ecran, cours(4, false), []));
    expect(decale).not.toBe(page(ecran, cours(3, true), []));
  });

  it('est_ignore_si_le_cours_ne_le_permet_plus', () => {
    expect(page(<Planning />, cours(3, false), POSES)).toBe(page(<Planning />, cours(3, true), []));
  });
});
