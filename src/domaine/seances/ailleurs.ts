/*
 * Ce qu'une personne a fait aujourd'hui sur un autre appareil (H3-D2) : une série commencée ici ne le lui
 * fait pas refaire, et la ligne du jour le compte.
 */
import type { Evenement } from '../journal/evenement.js';
import { jourDe } from '../journal/temps.js';
import { type EtatUnite, estDue, etatDe, journalDesRevisions } from '../progression/etat.js';

/** Les réponses du `jour` données sur un autre appareil que `appareil`, celles qui comptent aux révisions. */
export function reponsesDAilleurs(
  evenements: readonly Evenement[],
  jour: string,
  appareil: string,
): Evenement[] {
  return journalDesRevisions(
    evenements.filter(
      (e) => e.type === 'reponse' && e.appareil !== appareil && jourDe(e.repondu_a) === jour,
    ),
  );
}

/** Les unités de ces réponses qui ne sont plus dues : manquée là-bas, une carte reste à revoir. */
export function faitesAilleurs(
  reponses: readonly Evenement[],
  etats: ReadonlyMap<string, EtatUnite>,
  jour: string,
): string[] {
  const unites = new Set(reponses.map(({ unite }) => unite));
  return [...unites].filter((id) => !estDue(etatDe(etats, id), jour));
}

/**
 * La file sans les éléments de `faites` que `avant`, le relevé pris au début de la série, n'avait pas
 * (H3-D3). La tête reste : elle est sous les yeux (H3-D4). La même liste quand rien n'en sort.
 */
export function fileSansLesFaites<U extends { id: string }>(
  file: U[],
  faites: readonly string[],
  avant: readonly string[],
): U[] {
  const neuves = new Set(faites);
  for (const id of avant) neuves.delete(id);
  const reste = file.filter(({ id }, rang) => rang === 0 || !neuves.has(id));
  return reste.length === file.length ? file : reste;
}
