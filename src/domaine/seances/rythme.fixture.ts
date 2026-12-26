import type { Planning } from '../contenu/modele.js';
import { CHAPITRE_1, CHAPITRE_2, coursServiDeTest } from '../cours/cours.fixture.js';
import { preparerCours } from '../cours/prepare.js';

/* Le cours et les plannings que les tests du rythme et des cartes neuves se partagent. */

/*
 * Le cours de test : CHAPITRE_1 a 15 unités (8 directes, `c1000001` à `c1000008`, et 7 inverses,
 * `c1000001:inverse` à `c1000007:inverse`), CHAPITRE_2 en a 10 (5 directes, `c2000001` à
 * `c2000005`, et 5 inverses). Chaque cours se calcule dans le test (Stryker).
 */
export function leCours(plafond = 15) {
  return preparerCours({
    ...coursServiDeTest(),
    leitner: { intervalles: [0, 1, 2, 4, 8, 16], nouvellesParSeance: plafond },
  });
}

export function etape(
  titre: string,
  quand: { seance: string } | { semaine: number },
  modules: string[],
) {
  return { titre, ...quand, genre: 'cours' as const, modules };
}

/** Un planning d'étapes datées : le jour, les modules, et le genre (`cours` par défaut). */
export function datees(...etapes: [string, string[], ('cours' | 'revision')?][]): Planning {
  return {
    etapes: etapes.map(([seance, modules, genre]) => ({
      ...etape(`Woche ${seance}`, { seance }, modules),
      genre: genre ?? 'cours',
    })),
  };
}

/** Deux étapes relatives : la semaine 1 cite CHAPITRE_1, la semaine 2 cite CHAPITRE_2. */
export const SEMAINES: Planning = {
  etapes: [
    etape('Woche 1', { semaine: 1 }, [CHAPITRE_1]),
    etape('Woche 2', { semaine: 2 }, [CHAPITRE_2]),
  ],
};
