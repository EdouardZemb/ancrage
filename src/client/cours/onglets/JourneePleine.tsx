/*
 * Ce que « Heute » dit avant une série, un jour où tout ce qui est dû ne tient pas (M20-D5, M25-D10) :
 * sa raison, combien de révisions attendent, et ce que deviennent les cartes neuves. La raison est un
 * retard, avec sa durée, quand ce qui était dû ce matin dépasse l'habitude ; sinon le temps choisi, ou
 * la part de la journée que gardent les cartes de l'étape en cours. Le composant n'est posé que là :
 * la prévision qu'il demande ne se refait pas pendant une série.
 */
import { useCours } from '../contexte-cours.js';
import { formater } from '../textes-cours.js';
import { type Journee, usePrevision } from './CeQuiVient.js';

export function JourneePleine({
  enRetard,
  gardees,
  ...journee
}: Journee & {
  /** Ce qui était dû ce matin dépasse l'habitude de la personne. */
  enRetard: boolean;
  /** Le nombre de cartes neuves de l'étape en cours que la journée garde. */
  gardees: number;
}) {
  const { t, preferences } = useCours();
  const { rattrapage, effort } = usePrevision(journee);
  const { reste, prevues } = journee;
  const { temps } = preferences.rythme;
  const phrases = [];
  if (enRetard) {
    phrases.push(formater(t.heute_portion, { n: reste }));
    if (rattrapage === 1) phrases.push(t.heute_portion_tage_1);
    else if (rattrapage !== undefined) {
      phrases.push(formater(t.heute_portion_tage_n, { n: rattrapage }));
    }
  } else {
    phrases.push(
      temps === null
        ? formater(t.heute_portion_voll, { n: reste })
        : formater(t.heute_portion_zeit, { min: temps, n: reste }),
    );
  }
  // Les cartes gardées toutes vues, il n'y a plus rien à en dire.
  if (gardees === 0) phrases.push(t.heute_portion_pause);
  else if (prevues.length > 0 && effort !== undefined) {
    phrases.push(formater(t.heute_portion_neues, { etape: effort.etape }));
  }
  return <p>{phrases.join(' ')}</p>;
}
