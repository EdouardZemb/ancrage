/*
 * Les points de schéma d'un cours, étalés sur les jours (lot M31, `points-etales.ts`). L'écran du cours,
 * l'accueil, l'état du matin et les contextes de test passent par ici : la journée, les sept jours à venir
 * et l'estimation de l'examen lisent les mêmes échéances.
 */
import type { CoursPrepare } from '../../domaine/cours/prepare.js';
import { memoireDuCours } from '../../domaine/cours/servi.js';
import type { Evenement } from '../../domaine/journal/evenement.js';
import type { EtatUnite } from '../../domaine/progression/etat.js';
import {
  avecLesEntrees,
  type Entree,
  entreesDesPoints,
} from '../../domaine/seances/points-etales.js';

/** L'entrée de chaque point du cours déjà répondu. */
export function entreesDuCours(
  cours: CoursPrepare,
  evenements: readonly Evenement[],
): ReadonlyMap<string, Entree> {
  const points = new Set(cours.schemas.flatMap((schema) => schema.points.map(({ id }) => id)));
  return entreesDesPoints(points, evenements);
}

/** Les `etats` que lit l'application : ceux du rejeu de `evenements`, les points étalés. */
export function etatsEtales(
  cours: CoursPrepare,
  etats: ReadonlyMap<string, EtatUnite>,
  evenements: readonly Evenement[],
): ReadonlyMap<string, EtatUnite> {
  const examen = memoireDuCours(cours.cours)?.examen;
  return avecLesEntrees(etats, entreesDuCours(cours, evenements), examen);
}
