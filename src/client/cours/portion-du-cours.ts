import { useMemo } from 'preact/hooks';
import {
  type NeuvesDuJour,
  type Posable,
  posablesDuCours,
  TAILLE_DE_SEANCE,
} from '../../domaine/seances/heute.js';
import { neuvesDuJour } from '../../domaine/seances/neuves.js';
import {
  capaciteDuJour,
  capaciteHabituelle,
  type JourActif,
  joursActifs,
  plafondDuJour,
  portionDuJour,
  secondesParElement,
} from '../../domaine/seances/portion.js';
import { useCours } from './contexte-cours.js';
import { memoiresDuCours, ordonnanceurDuCours } from './ordonnanceur-du-cours.js';
import { usePlanningDuCours } from './planning-du-cours.js';

export interface PortionDuCours {
  jours: readonly JourActif[];
  /** Absente quand tout ce qui était dû ce matin tient dans la journée. */
  portion: ReadonlySet<string> | undefined;
  /** Le nombre d'éléments qui tiennent aujourd'hui dans le temps choisi (M22-D4). */
  capacite: number;
  /** La personne a peu de temps aujourd'hui : la journée tient en une séance (M22-D6). */
  courte: boolean;
  /** Le choix d'une petite journée vaut pour ce jour, et se perd au rechargement. */
  choisirCourte(oui: boolean): void;
}

/**
 * Les jours actifs de la personne et la portion du jour (M20, M22), que « Heute » et « Fortschritt »
 * se partagent. Une petite journée est la même portion, au plafond d'une séance : ses plus anciennes
 * échéances (M22-D6). Qui la finit puis continue ne retrouve que le reste de la portion.
 *
 * Là où le lot M25 joue, dans un cours qui a un planning et une date d'examen, la portion d'un cours
 * tout en FSRS prend les plus fragiles d'abord (M25-D6). Ailleurs, les plus anciennes échéances,
 * comme avant.
 */
export function usePortionDuCours(): PortionDuCours {
  const { cours, etats, evenements, aujourdhui, useEtatDOnglet } = useCours();
  const [jourCourt, setJourCourt] = useEtatDOnglet<string | null>('heute/courte', () => null);
  const courte = jourCourt === aujourdhui;
  const ordonnanceur = useMemo(() => ordonnanceurDuCours(cours), [cours]);
  const memoiresDuTout = useMemo(() => memoiresDuCours(cours), [cours]);
  const { planning, examen } = usePlanningDuCours();
  const leLotJoue = planning !== undefined && examen !== undefined;
  const memoires = leLotJoue ? memoiresDuTout : undefined;
  const jours = useMemo(() => joursActifs(evenements, aujourdhui), [evenements, aujourdhui]);
  const { capacite } = useTempsChoisi(jours);
  const portion = useMemo(() => {
    // Les posables entiers : un rebelle écarté pour aujourd'hui était dû ce matin comme les autres.
    const posables = posablesDuCours(cours);
    const journal = { etats, evenements, aujourdhui };
    const entiere = portionDuJour(posables, journal, ordonnanceur, plafondDuJour(jours), memoires);
    if (!courte) return entiere;
    const siens = entiere === undefined ? posables : posables.filter(({ id }) => entiere.has(id));
    return portionDuJour(siens, journal, ordonnanceur, TAILLE_DE_SEANCE) ?? entiere;
  }, [cours, etats, evenements, aujourdhui, ordonnanceur, jours, courte, memoires]);
  return {
    jours,
    portion,
    capacite: courte ? TAILLE_DE_SEANCE : capacite,
    courte,
    choisirCourte: (oui) => setJourCourt(oui ? aujourdhui : null),
  };
}

/**
 * Le temps choisi, en éléments par jour (M22-D4). `estimee` : le rythme de la personne n'est pas
 * encore connu, un rythme supposé le remplace. Sans choix, la journée habituelle (M22-D9).
 */
export function useTempsChoisi(jours: readonly JourActif[]): {
  capacite: number;
  estimee: boolean;
} {
  const { temps } = useCours().preferences.rythme;
  return useMemo(() => {
    const secondes = secondesParElement(jours);
    return {
      capacite: temps === null ? capaciteHabituelle(jours) : capaciteDuJour(temps, secondes),
      estimee: secondes === undefined,
    };
  }, [jours, temps]);
}

/**
 * Les cartes neuves du jour (M22) : aucune tant que le retard n'est pas rattrapé (M20-D4). Le compte
 * relit le journal : il ne se refait que si le journal, le jour, le cours ou un choix changent.
 */
export function useNeuvesDuCours(
  posables: readonly Posable[],
  capacite: number,
  enRattrapage: boolean,
): NeuvesDuJour {
  const { cours, etats, evenements, aujourdhui, preferences, joursLibres } = useCours();
  const { planning, depart, examen } = usePlanningDuCours();
  const { chapitre, sens } = preferences.cartes;
  const { but } = preferences.rythme;
  return useMemo(
    () =>
      enRattrapage
        ? { candidates: [], quota: 0, aCote: 0 }
        : neuvesDuJour(
            cours,
            posables,
            { etats, evenements, aujourdhui, libre: joursLibres },
            { chapitre, sens },
            { but, capacite },
            planning === undefined ? undefined : { planning, depart, examen },
          ),
    [
      enRattrapage,
      cours,
      posables,
      etats,
      evenements,
      aujourdhui,
      joursLibres,
      planning,
      depart,
      examen,
      chapitre,
      sens,
      but,
      capacite,
    ],
  );
}
