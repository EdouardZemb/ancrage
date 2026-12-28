/* Ce que la page et le worker de la voix se disent. */
import type { ADire } from '../../domaine/voix/dicible.js';
import type { Verdict } from '../../domaine/voix/jugement.js';
import type { ModeleGarde } from './modele.js';

export type Entendu = Verdict | 'silence';

export type Demande =
  { genre: 'charger'; modele: ModeleGarde } | { genre: 'juger'; son: Float32Array; aDire: ADire };

/** La réponse à la demande du même rang. */
export type Reponse =
  { rang: number; entendu?: Entendu | undefined } | { rang: number; erreur: string };
