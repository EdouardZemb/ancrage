import type { CoursPrepare } from '../../../domaine/cours/prepare.js';
import { rangerLesFiches } from '../../../domaine/feuilles/ordre.js';
import { premiereARemplir } from '../../../domaine/feuilles/premier-passage.js';
import { planningDuCours } from '../../../domaine/seances/planning.js';
import type { SaisiesDuCours } from '../useSaisies.js';

/**
 * Les fiches corrigées et les fiches à venir du cours, de la plus récente à la plus ancienne
 * (F4-E9, M17-D6).
 */
export function fichesRangees(cours: CoursPrepare) {
  return rangerLesFiches([...cours.feuilles, ...cours.fichesAVenir], planningDuCours(cours.cours));
}

/**
 * La fiche de la suite (U2-D5, U2-D31) : la première fiche à remplir que la personne n'a pas rendue.
 * La liste des fiches lui donne son bouton plein ; la fin d'une séance pose la même question à la
 * seule fiche de la semaine. Avant la lecture des saisies, aucune : la lecture peut la dire rendue.
 */
export function ficheDeLaSuite<F extends ReturnType<typeof fichesRangees>[number]>(
  fiches: readonly F[],
  repondus: { has(element: string): boolean },
  saisies: Pick<SaisiesDuCours, 'fiches' | 'lues'>,
): F | undefined {
  if (!saisies.lues) return undefined;
  return premiereARemplir(fiches, repondus, (id) => saisies.fiches.get(id)?.rendue === true);
}
