/*
 * Des signalements factices, écrits à la main (invariant 7). Exclu de la construction, comme tout
 * `*.fixture.ts`.
 */
import type { Signalement } from '../../domaine/signalements.js';

/** Le signalement `n`, d'un élément qu'aucun cours ne porte. */
export function signalementDeTest(n: number): Signalement {
  return {
    id: `3f0c1b52-6a1e-4c55-9d5e-${String(n).padStart(12, '0')}`,
    element: 'zzzzzzz1',
    motif: 'reponse_fausse',
  };
}
