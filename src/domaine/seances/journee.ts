import { JOURS_DE_DERNIERE_REVISION } from '../progression/fsrs.js';
import { joursAvantExamen } from './planning.js';
import type { PlanningDuJour } from './semestre.js';

/*
 * La taille d'une journée et le partage de ses places (M25-D4, M25-D5) : une part gardée aux cartes
 * neuves de l'étape en cours, et le reste aux révisions. « Heute », la prévision des jours à venir et
 * la durée d'un rattrapage passent par cette seule fonction : ce que l'écran annonce est ce que la
 * séance donne (M25-D11). Le domaine ne lit ni l'horloge ni le hasard.
 */

/**
 * Une part se garde dans un cours qui a un planning et une date d'examen (M25-D2). Ailleurs, la
 * journée est celle d'avant : la portion de M20, et un temps choisi qui ne borne que les cartes neuves.
 */
export function gardeUnePart(lu: PlanningDuJour | undefined): boolean {
  return lu?.examen !== undefined;
}

/**
 * Les jours qui restent avant l'examen, tant que les dernières révisions s'y rangent : de 21 au jour
 * même, 0. Un jour qui déborde alors prépare l'examen, et ce n'est pas un retard (M25-D10).
 * `undefined` avant ces jours, l'examen passé, et là où aucune part ne se garde (`gardeUnePart`).
 */
export function joursDePreparation(
  lu: PlanningDuJour | undefined,
  jour: string,
): number | undefined {
  const jours = joursAvantExamen(lu?.examen, jour) ?? Number.POSITIVE_INFINITY;
  return jours <= JOURS_DE_DERNIERE_REVISION ? jours : undefined;
}

/** Un tiers, arrondi vers le haut : ce que les cartes neuves de l'étape prennent au plus. */
export function tiersDe(places: number): number {
  return Math.ceil(places / 3);
}

/** Le nombre d'éléments d'une journée, que rend `tailleDuJour` (`portion.ts`). */
export interface Taille {
  /** Quand ce qui était dû le matin tient dans `chargee`. */
  ordinaire: number;
  /** Quand ce qui était dû le matin la dépasse : la portion de l'habitude, ou le temps choisi. */
  chargee: number;
  /** Les cartes neuves de l'étape y gardent une part (`gardeUnePart`). */
  garde: boolean;
}

/** Le partage d'une journée, compté du matin : il ne bouge pas quand on répond. */
export interface Journee {
  /** Le nombre de révisions qu'elle peut poser : elle déborde si plus étaient dues. */
  revisions: number;
  /** Le nombre de cartes neuves de l'étape en cours qu'elle garde. */
  gardees: number;
}

/**
 * Le partage d'une journée où `dues` éléments étaient dus le matin, et où l'étape en cours demande
 * `rythme` cartes neuves (`rythmeDeLEtape`) : cette part, un tiers de la taille au plus, puis les
 * révisions dans les autres places.
 */
export function journeeDuMatin(dues: number, rythme: number, taille: Taille): Journee {
  const places = dues > taille.chargee ? taille.chargee : taille.ordinaire;
  const gardees = taille.garde ? Math.min(rythme, tiersDe(places)) : 0;
  return { revisions: places - gardees, gardees };
}
