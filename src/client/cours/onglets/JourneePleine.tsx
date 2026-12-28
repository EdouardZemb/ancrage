/*
 * Ce que « Heute » dit avant une série, un jour où tout ce qui est dû ne tient pas (M20-D5, M25-D10) :
 * sa raison, combien de révisions attendent, et ce que deviennent les cartes neuves. Dans les trois
 * semaines d'avant l'examen, la raison est l'examen, sans jour où tout serait rattrapé : les dernières
 * révisions s'y rangent, et les prendre pour un retard serait faux. Ailleurs, c'est un retard, avec sa
 * durée, quand ce qui était dû ce matin dépasse l'habitude ; sinon le temps choisi, ou la part de la
 * journée que gardent les cartes de l'étape en cours. Le composant n'est posé que là : la prévision
 * qu'il demande ne se refait pas pendant une série.
 */
import { gardeUnePart, joursDePreparation } from '../../../domaine/seances/journee.js';
import { useCours } from '../contexte-cours.js';
import { usePhraseDuReste, usePlanningLu } from '../planning-du-cours.js';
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
  const { t, preferences, aujourdhui } = useCours();
  const { rattrapage, effort } = usePrevision(journee);
  const lu = usePlanningLu();
  const { reste, prevues } = journee;
  const { temps } = preferences.rythme;
  const leReste = usePhraseDuReste(reste);
  const phrases = [];
  const prepare = joursDePreparation(lu, aujourdhui) !== undefined;
  if (prepare) phrases.push(t.heute_portion_pruefung);
  else if (enRetard) {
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
  // Là où une part se garde, les cartes neuves reviennent avec l'étape suivante, retard ou non : la
  // phrase ne parle que d'aujourd'hui. Les cartes gardées toutes vues, il n'y a plus rien à en dire.
  if (gardees === 0) phrases.push(gardeUnePart(lu) ? t.heute_portion_keine : t.heute_portion_pause);
  else if (prevues.length > 0 && effort !== undefined) {
    phrases.push(formater(t.heute_portion_neues, { etape: effort.etape }));
  }
  // En dernier : juste avant les cartes neuves, « en font partie » se lirait du reste.
  if (prepare) phrases.push(leReste);
  return <p>{phrases.join(' ')}</p>;
}
