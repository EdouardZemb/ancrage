/*
 * Le premier retour d'une carte neuve (U1-D6) : dans combien de jours elle revient si elle est
 * réussie le jour où elle est donnée. La prévision des sept jours s'en sert. Il se lit de
 * l'ordonnanceur du cours, sur une réponse d'essai qui n'entre nulle part : ni journal, ni réseau.
 */
import type { CoursPrepare } from '../../domaine/cours/prepare.js';
import { joursEntre } from '../../domaine/journal/temps.js';
import { rejeuDuCours } from './ordonnanceur-du-cours.js';
import { fabriquerEvenement, horodatageLocal } from './useProgression.js';

export function premierRetourDuCours(
  cours: CoursPrepare,
  aujourdhui: string,
): (unite: string) => number | undefined {
  const { ordonnanceur } = rejeuDuCours(cours);
  const instant = new Date(`${aujourdhui}T12:00:00`).getTime();
  const connus = new Map<string, number | undefined>();
  return (unite) => {
    if (!connus.has(unite)) {
      const essai = fabriquerEvenement(
        cours.cours.id,
        { type: 'reponse', unite, resultat: { juste: true, mode: 'retournee' } },
        horodatageLocal(instant),
        instant,
      );
      const echeance = ordonnanceur([essai]).get(unite)?.echeance;
      connus.set(
        unite,
        echeance === null || echeance === undefined
          ? undefined
          : Math.max(1, joursEntre(aujourdhui, echeance)),
      );
    }
    return connus.get(unite);
  };
}
