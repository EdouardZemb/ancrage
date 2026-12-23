/*
 * Le barème de la Prüfung (lot F2, F2-D6) : deux droites, 0 % → 1, le seuil → 4, 100 % → 6. Le
 * prototype (`swissGrade`, H:1694) n'en avait qu'une, qui est ce barème avec un seuil de 60 %.
 */

/** La part de réponses justes qui donne la note 4, quand le cours ne la dit pas. */
const SEUIL_PAR_DEFAUT = 0.6;

/** Absorbe l'erreur des nombres à virgule : un demi-point exact s'arrondit vers le haut. */
const MARGE = 1e-9;

/** Le seuil servi n'est pas contrôlé avec le cours (F2-D5) : illisible, il vaut 60 %. */
function seuilLisible(seuil: unknown): number {
  return typeof seuil === 'number' && seuil > 0 && seuil < 1 ? seuil : SEUIL_PAR_DEFAUT;
}

/** La note suisse, de 1 à 6 par demi-points ; 1 sans question, rien n'ayant été réussi. */
export function noteSuisse(points: number, questions: number, seuilNote4?: unknown): number {
  if (questions <= 0) return 1;
  const seuil = seuilLisible(seuilNote4);
  const part = points / questions;
  // Stryker disable next-line EqualityOperator: seul `<=` est équivalent, au seuil les deux droites donnent 4. `>=` est tué par `deux_droites_de_part_et_d_autre_du_seuil`
  const note = part < seuil ? 1 + (3 * part) / seuil : 4 + (2 * (part - seuil)) / (1 - seuil);
  return Math.max(1, Math.min(6, Math.round(note * 2 + MARGE) / 2));
}
