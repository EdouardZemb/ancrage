import type { DefinitionEnPoints } from '../contenu/modele.js';

/*
 * Une définition découpée en points (lot N6) : la personne coche ce qu'elle avait dit, et le verdict
 * s'en déduit. Les rangs cochés sont ceux de `pointsDeLaDefinition`.
 */

/** Les sortes de points, dans l'ordre de l'écran. */
export const SORTES_DE_POINT = ['indispensable', 'en_plus', 'a_ne_pas_dire'] as const;
export type SorteDePoint = (typeof SORTES_DE_POINT)[number];

export interface PointDeDefinition {
  sorte: SorteDePoint;
  texte: string;
  /** Pourquoi un point à ne pas dire est faux. */
  pourquoi?: string;
}

/** Tous les points, dans l'ordre de l'écran (N6-D6) : les indispensables, en plus, à ne pas dire. */
export function pointsDeLaDefinition(definition: DefinitionEnPoints): PointDeDefinition[] {
  const { indispensables, enPlus = [], aNePasDire = [] } = definition;
  return [
    ...indispensables.map((texte) => ({ sorte: 'indispensable' as const, texte })),
    ...enPlus.map((texte) => ({ sorte: 'en_plus' as const, texte })),
    ...aNePasDire.map((point) => ({ sorte: 'a_ne_pas_dire' as const, ...point })),
  ];
}

export interface VerdictDeDefinition {
  su: boolean;
  /** Le nombre d'indispensables qui manquent. */
  manquants: number;
  /** Un point à ne pas dire a été dit. */
  faux: boolean;
}

/** La carte est sue si tout l'indispensable est coché, et rien de ce qu'il ne fallait pas dire (N6-D6). */
export function jugerLaDefinition(
  definition: DefinitionEnPoints,
  coches: readonly number[],
): VerdictDeDefinition {
  const points = pointsDeLaDefinition(definition);
  const manquants = points.filter(
    ({ sorte }, rang) => sorte === 'indispensable' && !coches.includes(rang),
  ).length;
  const faux = points.some(({ sorte }, rang) => sorte === 'a_ne_pas_dire' && coches.includes(rang));
  return { su: manquants === 0 && !faux, manquants, faux };
}
