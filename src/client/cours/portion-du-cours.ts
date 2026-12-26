import { useMemo } from 'preact/hooks';
import { posablesDuCours } from '../../domaine/seances/heute.js';
import {
  type JourActif,
  joursActifs,
  plafondDuJour,
  portionDuJour,
} from '../../domaine/seances/portion.js';
import { useCours } from './contexte-cours.js';
import { ordonnanceurDuCours } from './ordonnanceur-du-cours.js';

/**
 * Les jours actifs de la personne et la portion du jour (M20), que « Heute » et « Fortschritt » se
 * partagent. `portion` est absente quand tout ce qui était dû ce matin tient dans la journée.
 */
export function usePortionDuCours(): {
  jours: readonly JourActif[];
  portion: ReadonlySet<string> | undefined;
} {
  const { cours, etats, evenements, aujourdhui } = useCours();
  const ordonnanceur = useMemo(() => ordonnanceurDuCours(cours), [cours]);
  const jours = useMemo(() => joursActifs(evenements, aujourdhui), [evenements, aujourdhui]);
  // Les posables entiers : un rebelle écarté pour aujourd'hui était dû ce matin comme les autres.
  const portion = useMemo(
    () =>
      portionDuJour(
        posablesDuCours(cours),
        { etats, evenements, aujourdhui },
        ordonnanceur,
        plafondDuJour(jours),
      ),
    [cours, etats, evenements, aujourdhui, ordonnanceur, jours],
  );
  return { jours, portion };
}
