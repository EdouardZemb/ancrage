import type { Carte, Cours } from './modele.js';

/** Les cartes d'un cours, par identifiant. */
export function cartesDuCours(cours: Cours): ReadonlyMap<string, Carte> {
  return new Map(
    cours.modules.flatMap((module) =>
      module.type === 'cartes'
        ? module.cartes.map((carte): [string, Carte] => [carte.id, carte])
        : [],
    ),
  );
}
