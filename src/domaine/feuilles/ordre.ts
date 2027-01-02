import type { Planning } from '../contenu/modele.js';
import { modulesFermes } from '../seances/planning.js';

/** Ce que l'ordre lit d'une fiche, corrigée ou à venir. */
interface Rangeable {
  id: string;
  numero: number;
}

/**
 * Les fiches de la plus récente à la plus ancienne (M17-D6) : par la première étape du planning qui
 * les cite, la dernière étape d'abord, puis par numéro décroissant. Une fiche que rien ne cite prend
 * l'étape la plus avancée des fiches qui n'ont pas un numéro plus grand. Sans planning, le numéro
 * range seul.
 */
export function rangerLesFiches<F extends Rangeable>(
  fiches: readonly F[],
  planning: Planning | undefined,
): F[] {
  const etapes = planning?.etapes ?? [];
  const citee = ({ id }: Rangeable): number =>
    etapes.findIndex(({ modules }) => modules.includes(id));
  const rang = (fiche: Rangeable): number =>
    citee(fiche) === -1
      ? Math.max(...fiches.filter(({ numero }) => numero <= fiche.numero).map(citee))
      : citee(fiche);
  return fiches
    .map((fiche) => ({ fiche, rang: rang(fiche) }))
    .sort((a, b) => b.rang - a.rang || b.fiche.numero - a.fiche.numero)
    .map(({ fiche }) => fiche);
}

/**
 * Les fiches de `rangees` qui peuvent se proposer (ancrage#484) : toutes, sauf celles que seules des
 * étapes pas encore ouvertes citent. Un cours écrit d'avance porte déjà ses dernières fiches. Une fiche
 * que rien ne cite reste proposable, comme tout module hors planning (A1-D6).
 */
export function fichesOuvertes<F extends Rangeable>(
  rangees: readonly F[],
  planning: Planning | undefined,
  depart: string,
  aujourdhui: string,
): readonly F[] {
  if (planning === undefined) return rangees;
  const fermes = modulesFermes(planning, depart, aujourdhui);
  return rangees.filter(({ id }) => !fermes.has(id));
}
