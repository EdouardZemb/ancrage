/*
 * Les points de schéma entrent dix par jour dans les révisions (lot M31). Un schéma en a parfois trente :
 * répondus d'un coup, ils reviendraient ensemble. Ceux qui dépassent attendent leur tour, dans l'ordre où
 * ils ont été vus, et leur échéance recule d'autant. Tout se dérive du journal : rien n'est gardé, et deux
 * appareils donnent la même journée. Le domaine ne lit ni l'horloge ni le hasard.
 */
import type { Evenement } from '../journal/evenement.js';
import { ajouterJours, jourDe, joursEntre } from '../journal/temps.js';
import { type EtatUnite, journalDesRevisions } from '../progression/etat.js';

/** Le nombre de points neufs qui entrent chaque jour dans les révisions, tous schémas confondus (M31-D1). */
export const POINTS_NEUFS_PAR_JOUR = 10;

/** L'entrée d'un point dans les révisions. */
export interface Entree {
  /** Le jour de sa première réponse. */
  vu: string;
  /** Le jour où il entre : celui-là, ou le premier des suivants qui a de la place. */
  entre: string;
  /** Il a reçu une réponse un autre jour : il est déjà en révision, et garde ses échéances. */
  revu: boolean;
}

/** L'entrée de chacun des `points` déjà répondus, dans l'ordre où ils ont été vus. */
export function entreesDesPoints(
  points: ReadonlySet<string>,
  evenements: readonly Evenement[],
): ReadonlyMap<string, Entree> {
  const entrees = new Map<string, Entree>();
  let jour = '';
  let places = 0;
  for (const evenement of journalDesRevisions(evenements)) {
    const { type, unite } = evenement;
    if (type !== 'reponse' || !points.has(unite)) continue;
    const vu = jourDe(evenement.repondu_a);
    const entree = entrees.get(unite);
    if (entree !== undefined) {
      if (vu !== entree.vu) entree.revu = true;
      continue;
    }
    if (vu > jour) {
      jour = vu;
      places = POINTS_NEUFS_PAR_JOUR;
    } else if (places === 0) {
      jour = ajouterJours(jour, 1);
      places = POINTS_NEUFS_PAR_JOUR;
    }
    places--;
    entrees.set(unite, { vu, entre: jour, revu: false });
  }
  return entrees;
}

/**
 * Les états, l'échéance des points qui attendent leur tour reculée d'autant de jours (M31-D2). Un point
 * revu garde la sienne, et aucune ne passe l'`examen`. La même carte quand rien ne bouge.
 */
export function avecLesEntrees(
  etats: ReadonlyMap<string, EtatUnite>,
  entrees: ReadonlyMap<string, Entree>,
  examen?: string,
): ReadonlyMap<string, EtatUnite> {
  const reculees = new Map<string, EtatUnite>();
  for (const [unite, { vu, entre, revu }] of entrees) {
    const etat = etats.get(unite);
    if (revu || entre === vu || etat === undefined || etat.echeance === null) continue;
    const echeance = ajouterJours(etat.echeance, joursEntre(vu, entre));
    // Stryker disable next-line ConditionalExpression: comparer à undefined rend faux, le garde n'est que pour le type
    if (examen !== undefined && echeance >= examen) continue;
    reculees.set(unite, { ...etat, echeance });
  }
  if (reculees.size === 0) return etats;
  return new Map([...etats].map(([unite, etat]) => [unite, reculees.get(unite) ?? etat]));
}

/** Ce que l'écran des schémas dit du jour : les points entrés, et ceux qui viendront plus tard. */
export function pointsDuJour(
  entrees: ReadonlyMap<string, Entree>,
  aujourdhui: string,
): { entres: number; enAttente: number } {
  const toutes = [...entrees.values()];
  return {
    entres: toutes.filter(({ entre }) => entre === aujourdhui).length,
    enAttente: toutes.filter(({ entre, revu }) => entre > aujourdhui && !revu).length,
  };
}
