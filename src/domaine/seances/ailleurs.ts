/*
 * Ce qu'une personne a fait aujourd'hui sur un autre appareil (H3-D2) : une série commencée ici ne le lui
 * fait pas refaire, et la ligne du jour le compte.
 */
import { type Evenement, MODE_ECOUTEE } from '../journal/evenement.js';
import { jourDe } from '../journal/temps.js';
import { type EtatUnite, estDue, etatDe, journalDesRevisions } from '../progression/etat.js';

/** Les réponses du `jour`, sur n'importe quel appareil, celles qui comptent aux révisions, dans l'ordre. */
export function reponsesDuJour(evenements: readonly Evenement[], jour: string): Evenement[] {
  return journalDesRevisions(
    evenements.filter((e) => e.type === 'reponse' && jourDe(e.repondu_a) === jour),
  );
}

/**
 * Les unités que la dernière de ces réponses, donnée sur un autre appareil que `appareil`, a rendues non
 * dues : manquée là-bas, une carte reste à revoir ; reprise ici depuis, elle n'est plus faite ailleurs.
 */
export function faitesAilleurs(
  duJour: readonly Evenement[],
  appareil: string,
  etats: ReadonlyMap<string, EtatUnite>,
  jour: string,
): string[] {
  const dernier = new Map(duJour.map((e) => [e.unite, e.appareil]));
  return [...dernier]
    .filter(([id, ou]) => ou !== appareil && !estDue(etatDe(etats, id), jour))
    .map(([id]) => id);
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

/**
 * Le relevé `avant`, avec la carte que la personne vient de manquer ici alors qu'un autre appareil
 * l'avait faite : elle revient dans la série, même tant que le journal n'a pas rangé la faute.
 */
export function avecLaManquee(
  avant: readonly string[],
  faites: readonly string[],
  id: string,
): readonly string[] {
  return faites.includes(id) ? [...avant, id] : avant;
}

/** Une réponse jugée à l'écoute (ADR-0019). */
export const estEcoutee = (evenement: Evenement): boolean =>
  evenement.type === 'reponse' && evenement.resultat.mode === MODE_ECOUTEE;

/**
 * Les unités dont la dernière de ces réponses vient d'une écoute : jugée là, une carte n'est plus posée à
 * l'écran le même jour (M31-D5) ; manquée, elle y revient le lendemain. Avec `appareil`, seulement
 * celles dont cette dernière réponse vient d'un autre.
 */
export function ecoutees(duJour: readonly Evenement[], appareil?: string): string[] {
  const dernier = new Map(duJour.map((e) => [e.unite, e]));
  return [...dernier.values()]
    .filter((e) => estEcoutee(e) && e.appareil !== appareil)
    .map(({ unite }) => unite);
}
