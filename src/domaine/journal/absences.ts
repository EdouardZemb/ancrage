import type { Absence, ReglageDAbsence } from './evenement.js';
import { jourDe, joursEntre } from './temps.js';

/*
 * Les jours sans révision qu'une personne a annoncés (M24, ADR-0018) : un jour libre par semaine, une
 * pause. Le réglage d'un jour est le dernier posé ce jour-là ou avant : un changement ne touche pas les
 * jours passés, et la série de jours non plus. Le domaine ne lit pas l'horloge : le jour est un paramètre.
 */

/** Vrai pour un jour que la personne a annoncé sans révision. */
export type JoursLibres = (jour: string) => boolean;

/** Rien d'annoncé. */
export const SANS_ABSENCE: ReglageDAbsence = Object.freeze({ libre: null, pause: null });
export const AUCUN_JOUR_LIBRE: JoursLibres = () => false;

/** Un lundi, d'où se comptent les jours de la semaine. */
const UN_LUNDI = '2026-01-05';

/** Le jour de la semaine, de 1 (lundi) à 7 (dimanche). */
export function jourDeSemaine(jour: string): number {
  const depuis = joursEntre(UN_LUNDI, jour) % 7;
  return ((depuis + 7) % 7) + 1;
}

/** Le réglage qui vaut le `jour` : le dernier posé ce jour-là ou avant. `absences` est dans l'ordre du journal. */
export function reglageDu(absences: readonly Absence[], jour: string): ReglageDAbsence {
  return absences.findLast(({ repondu_a }) => jourDe(repondu_a) <= jour)?.resultat ?? SANS_ABSENCE;
}

/** Les jours libres et de pause, passés et à venir. */
export function joursLibres(absences: readonly Absence[]): JoursLibres {
  return (jour) => {
    const { libre, pause } = reglageDu(absences, jour);
    return (
      libre === jourDeSemaine(jour) || (pause !== null && pause.du <= jour && jour <= pause.au)
    );
  };
}
