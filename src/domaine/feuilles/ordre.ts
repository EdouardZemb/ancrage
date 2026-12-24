import type { Planning } from '../contenu/modele.js';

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
