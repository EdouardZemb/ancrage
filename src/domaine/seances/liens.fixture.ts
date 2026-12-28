import type { UniteDeCarte } from '../cartes/unites.js';
import type { EtatUnite } from '../progression/etat.js';

/* Des cartes à liens inventées et leurs états, pour les tests de la descente et de l'horizon. */

export function carte(id: string, emploie?: unknown): UniteDeCarte {
  return {
    id,
    carte: id,
    module: 'mc000001',
    numero: 1,
    type: 'k',
    sens: 'direct',
    question: `Terme ${id}`,
    reponse: `Définition ${id}`,
    ...(emploie === undefined ? {} : { emploie: emploie as string[] }),
  };
}

export const inverse = (unite: UniteDeCarte): UniteDeCarte => ({
  ...unite,
  id: `${unite.id}:inverse`,
  sens: 'inverse',
});

export const boites = (paires: Record<string, number>): Map<string, EtatUnite> =>
  new Map(
    Object.entries(paires).map(([id, boite]) => [
      id,
      { boite, echeance: '2026-10-17', justes: 1, fausses: 0 },
    ]),
  );
