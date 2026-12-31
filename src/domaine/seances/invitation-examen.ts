/*
 * L'invitation à un examen blanc (M27-D9) : quand la fin d'une série en propose un. Une étape de
 * révision l'appelle tant qu'aucun examen n'a été rendu depuis son ouverture ; sinon, quatre semaines
 * sans examen, comptées du dernier, ou de la première réponse. Un examen de palier est un examen.
 */
import type { Evenement } from '../journal/evenement.js';
import { ajouterJours, jourDe, joursEntre } from '../journal/temps.js';
import { departDuPlanning, ouvertureDe } from './planning.js';
import { etapeEnCours, type PlanningDuJour } from './semestre.js';

const JOURS_ENTRE_EXAMENS = 28;
/** « Pas maintenant » la retire pour ce nombre de jours, sur l'appareil (M27-D10). */
const JOURS_DE_REPIT = 7;

/** Un examen blanc à proposer, avec le titre de l'étape de révision qui l'appelle, s'il y en a une. */
export interface InvitationExamen {
  etape?: string;
}

/** `refusee` : le jour du dernier « Pas maintenant » ; `examen` : le jour de l'examen du cours. */
export function invitationAExamen(
  evenements: readonly Evenement[],
  aujourdhui: string,
  {
    examen,
    refusee,
    lu,
  }: { examen: string | undefined; refusee: string | null; lu: PlanningDuJour | undefined },
): InvitationExamen | undefined {
  // Des dates `AAAA-MM-JJ` se classent comme des chaînes.
  // Stryker disable next-line ConditionalExpression: équivalent pour la condition, qui garde le typage : aucune date n'est après `undefined`
  if (examen !== undefined && aujourdhui >= examen) return undefined;
  if (refusee !== null && aujourdhui < ajouterJours(refusee, JOURS_DE_REPIT)) return undefined;
  const dernier = evenements.findLast(({ type }) => type === 'examen');
  const jour = dernier && jourDe(dernier.repondu_a);
  const etape = lu && etapeEnCours(lu, aujourdhui);
  // Stryker disable next-line ConditionalExpression: équivalent pour `lu`, qui garde le typage : sans lui, il n'y a pas d'étape
  if (lu !== undefined && etape?.genre === 'revision') {
    if (jour === undefined || jour < ouvertureDe(etape, lu.depart)) return { etape: etape.titre };
  }
  const depuis = jour ?? departDuPlanning(evenements, aujourdhui);
  return joursEntre(depuis, aujourdhui) >= JOURS_ENTRE_EXAMENS ? {} : undefined;
}
