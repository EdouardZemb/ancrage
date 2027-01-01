import { useMemo } from 'preact/hooks';
import { jourDe } from '../../domaine/journal/temps.js';
import { etatDe } from '../../domaine/progression/etat.js';
import { unitesDuChoix } from '../../domaine/seances/cartes.js';
import {
  type NeuvesDuJour,
  type Posable,
  posablesDuCours,
  TAILLE_DE_SEANCE,
} from '../../domaine/seances/heute.js';
import { gardeUnePart, journeeDuMatin } from '../../domaine/seances/journee.js';
import { neuvesDuJour, rythmeDeLEtape, unitesDeLEtape } from '../../domaine/seances/neuves.js';
import {
  capaciteDuJour,
  capaciteHabituelle,
  type JourActif,
  joursActifs,
  matinDuJour,
  petitePortion,
  plafondDuJour,
  portionDuJour,
  secondesParElement,
  tailleDuJour,
} from '../../domaine/seances/portion.js';
import { useCalculGarde } from './calcul-garde.js';
import { useCours } from './contexte-cours.js';
import { memoiresDuCours, ordonnanceurDuCours } from './ordonnanceur-du-cours.js';
import { usePlanningLu } from './planning-du-cours.js';
import { etatsEtales } from './points-du-cours.js';

export interface PortionDuCours {
  jours: readonly JourActif[];
  /**
   * Ce que la journée pose de ce qui est dû ; absente quand tout ce qui était dû ce matin y tient. Une
   * carte de l'étape en cours, découverte et manquée aujourd'hui, y est : la journée la reprend.
   */
  portion: ReadonlySet<string> | undefined;
  /** Le nombre de cartes neuves de l'étape en cours que garde un jour de portion (M25-D5). */
  gardees: number;
  /** Ce qui était dû ce matin dépasse l'habitude de la personne (M20-D2). */
  enRetard: boolean;
  /** Le nombre d'éléments qui tiennent aujourd'hui dans le temps choisi (M22-D4). */
  capacite: number;
  /** La personne a peu de temps aujourd'hui : la journée tient en une séance (M22-D6). */
  courte: boolean;
  /** Le choix d'une petite journée vaut pour ce jour, et se perd au rechargement. */
  choisirCourte(oui: boolean): void;
}

/**
 * Les jours actifs de la personne et la portion du jour (M20, M22), que « Heute » et « Fortschritt »
 * se partagent : passer de l'un à l'autre ne refait rien (`useCalculGarde`, H2-D6). Une petite journée est la même portion, au plafond d'une séance et sans carte gardée,
 * dont les places vont aux révisions (`petitePortion`, M22-D6).
 *
 * Là où le lot M25 joue, dans un cours qui a un planning et une date d'examen (`gardeUnePart`), la
 * journée a une taille, que borne le temps choisi, et l'étape en cours y garde une part pour ses
 * cartes neuves (M25-D4, M25-D5) ; la portion d'un cours tout en FSRS prend les plus fragiles d'abord
 * (M25-D6). Ailleurs, et un jour libre, la portion de M20 ; ailleurs, les plus anciennes échéances.
 */
export function usePortionDuCours(): PortionDuCours {
  const { cours, etats, evenements, aujourdhui, preferences, joursLibres, useEtatDOnglet } =
    useCours();
  const [jourCourt, setJourCourt] = useEtatDOnglet<string | null>('heute/courte', () => null);
  const courte = jourCourt === aujourdhui;
  const ordonnanceur = useCalculGarde('ordonnanceur', () => ordonnanceurDuCours(cours), [cours]);
  const memoiresDuTout = useCalculGarde('memoires', () => memoiresDuCours(cours), [cours]);
  const lu = usePlanningLu();
  const memoires = gardeUnePart(lu) ? memoiresDuTout : undefined;
  const { sens } = preferences.cartes;
  const { temps } = preferences.rythme;
  const jours = useCalculGarde('jours', () => joursActifs(evenements, aujourdhui), [
    evenements,
    aujourdhui,
  ]);
  const { capacite } = useTempsChoisi(jours);
  const posables = useCalculGarde('posables', () => posablesDuCours(cours), [cours]);
  // Les posables entiers : un rebelle écarté pour aujourd'hui était dû ce matin comme les autres.
  const matin = useCalculGarde(
    'matin',
    () =>
      matinDuJour(posables, { etats, evenements, aujourdhui }, (avant) =>
        // Les points de schéma répondus aujourd'hui retrouvent aussi leur rang d'attente (M31-D2).
        etatsEtales(
          cours,
          ordonnanceur(avant),
          evenements.filter(({ repondu_a }) => jourDe(repondu_a) < aujourdhui),
        ),
      ),
    [cours, posables, etats, evenements, aujourdhui, ordonnanceur],
  );
  const taille = useCalculGarde(
    'taille',
    () => tailleDuJour(jours, temps, joursLibres(aujourdhui) ? undefined : lu),
    [jours, temps, joursLibres, aujourdhui, lu],
  );
  const { portion, gardees } = useCalculGarde('portion', () => {
    const unites = unitesDuChoix(cours, 'tous', sens);
    const neuveCeMatin = ({ id }: { id: string }) => etatDe(matin.etats, id).boite === 0;
    const partage = lu && unitesDeLEtape(unites, lu, aujourdhui);
    const rythme =
      lu && partage ? rythmeDeLEtape(partage, neuveCeMatin, aujourdhui, lu, joursLibres) : 0;
    const journee = journeeDuMatin(matin.dues.length, rythme, taille);
    const journal = { evenements, aujourdhui };
    const entiere = portionDuJour(matin, journal, journee.revisions, memoires);
    if (courte) {
      const places = Math.min(TAILLE_DE_SEANCE, journee.revisions + journee.gardees);
      return { portion: petitePortion(matin, places, entiere), gardees: 0 };
    }
    if (entiere === undefined || partage === undefined || journee.gardees === 0) {
      return { portion: entiere, gardees: 0 };
    }
    // Les cartes de l'étape vues pour la première fois aujourd'hui sont de la journée, elles aussi.
    const siennes = partage.deLEtape.filter(neuveCeMatin).map(({ id }) => id);
    return { portion: new Set([...entiere, ...siennes]), gardees: journee.gardees };
  }, [cours, evenements, aujourdhui, joursLibres, lu, sens, matin, taille, courte, memoires]);
  return {
    jours,
    portion,
    gardees,
    enRetard: matin.dues.length > plafondDuJour(jours),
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
 * Les cartes neuves du jour (M22). Tant qu'un jour de portion n'a pas tout rattrapé, `gardees` dit ce
 * qu'il en garde à l'étape en cours, et rien d'autre ne vient (M20-D4, M25-D5) ; sans elle, un jour où
 * tout tient. Le compte relit le journal : il ne se refait que si le journal, le jour, le cours ou un
 * choix changent.
 */
export function useNeuvesDuCours(
  posables: readonly Posable[],
  capacite: number,
  gardees: number | undefined,
): NeuvesDuJour {
  const { cours, etats, evenements, aujourdhui, preferences, joursLibres } = useCours();
  const lu = usePlanningLu();
  const { chapitre, sens } = preferences.cartes;
  const { but } = preferences.rythme;
  return useMemo(
    () =>
      neuvesDuJour(
        cours,
        posables,
        { etats, evenements, aujourdhui, libre: joursLibres },
        { chapitre, sens },
        { but, capacite, gardees },
        lu,
      ),
    [
      gardees,
      cours,
      posables,
      etats,
      evenements,
      aujourdhui,
      joursLibres,
      lu,
      chapitre,
      sens,
      but,
      capacite,
    ],
  );
}
