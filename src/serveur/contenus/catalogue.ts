/*
 * Les cours que le serveur sert. Une correction faite dans l'application (ADR-0024) remplace un cours
 * pendant que le serveur tourne : qui lit les cours passe par ici à chaque requête, et ne garde d'eux
 * que ce que `tireDe` recalcule.
 */
import type { Cours } from '../../domaine/contenu/modele.js';

export interface Catalogue {
  /** Dans l'ordre des cours chargés. Une liste neuve à chaque remplacement. */
  cours(): readonly Cours[];
  /** Remplace le cours du même identifiant ; les autres gardent leur objet, et ce qui en est préparé. */
  remplacer(cours: Cours): void;
}

export function creerCatalogue(charges: readonly Cours[]): Catalogue {
  let courants = charges;
  return {
    cours: () => courants,
    remplacer: (neuf) => {
      courants = courants.map((cours) => (cours.id === neuf.id ? neuf : cours));
    },
  };
}

/** Ce que `calculer` tire des cours, gardé tant qu'aucun n'est remplacé. */
export function tireDe<T>(
  catalogue: Pick<Catalogue, 'cours'>,
  calculer: (cours: readonly Cours[]) => T,
): () => T {
  let garde: { cours: readonly Cours[]; valeur: T } | undefined;
  return () => {
    const cours = catalogue.cours();
    if (garde?.cours !== cours) garde = { cours, valeur: calculer(cours) };
    return garde.valeur;
  };
}
