/*
 * Ce que chaque onglet d'un cours reçoit (`useCours`) : le cours préparé, ses libellés, le journal
 * et l'état qui en dérive, de quoi enregistrer une réponse ou un examen, les préférences, le hasard
 * des tirages et la navigation entre onglets. `EcranCours` le fournit ; un test d'onglet fournit le
 * sien (`contexte-cours.fixture.tsx`).
 */

import { createContext } from 'preact';
import { useCallback, useContext, useLayoutEffect, useState } from 'preact/hooks';
import type { CoursPrepare, ModuleServiDe, Onglet } from '../../domaine/cours/prepare.js';
import type { Hasard } from '../../domaine/hasard.js';
import type { JoursLibres } from '../../domaine/journal/absences.js';
import type {
  Decalage,
  Evenement,
  ModeDeReponse,
  ReglageDAbsence,
  ResultatExamen,
} from '../../domaine/journal/evenement.js';
import type { NiveauHaut } from '../../domaine/niveaux.js';
import type { EtatUnite } from '../../domaine/progression/etat.js';
import type { EtatDeRebelle } from '../../domaine/progression/rebelles.js';
import type { Seance } from '../seance.js';
import type { Langue } from '../textes.js';
import type { CalculsGardes } from './calcul-garde.js';
import type { LireSon } from './ecoute/charger.js';
import type { Preferences } from './preferences.js';
import type { CleTexteCours } from './textes-cours.js';
import type { SaisiesDuCours } from './useSaisies.js';
import type { SignalementsDuCours } from './useSignalements.js';

export interface ContexteCours {
  cours: CoursPrepare;
  /** Les libellés dans la langue du cours (décision 3). */
  t: Record<CleTexteCours, string>;
  /**
   * La langue de la personne, qui peut ne pas être celle du cours : celle de ce qui tient à
   * l'application et non au cours, comme l'invitation à l'installer (U2-D29).
   */
  langueDeLaPersonne: Langue;
  /** Le journal de la personne dans ce cours, sans doublon, dans l'ordre du journal. */
  evenements: readonly Evenement[];
  etats: ReadonlyMap<string, EtatUnite>;
  /** Le jour local de l'appareil, `AAAA-MM-JJ`. */
  aujourdhui: string;
  /** L'identifiant de cet appareil : ce qui se répond sur un autre s'en distingue (H3-D2). */
  appareil: string;
  /** L'appareil n'a jamais reçu l'historique de la personne, et l'attend (H3-D7). */
  historiqueAttendu: boolean;
  /** Les fautes de chaque unité du journal, sans seuil (M6). */
  fautes: ReadonlyMap<string, EtatDeRebelle>;
  /** Les éléments rebelles du cours, au seuil du cours (T2-D2). */
  rebelles: ReadonlySet<string>;
  /** Les rebelles déjà répondus aujourd'hui : « Heute » ne les pose plus le jour même (T2-D3). */
  ecartes: ReadonlySet<string>;
  /**
   * Journalise une réponse à une unité (décision 8), avec le niveau de la question s'il est haut
   * (N3-D3). Elle ne rejette jamais : `false` si
   * l'appareil n'a pas pu la ranger (l'écran le signale), et l'onglet continue comme si de rien
   * n'était.
   */
  enregistrer(
    unite: string,
    juste: boolean,
    mode: ModeDeReponse,
    niveau?: NiveauHaut,
    /** La vitesse d'une série de notes tirées (ADR-0026), bornée à ce que le journal admet. */
    vitesse?: number,
    /** Le code de la faute prévue, pour une phrase composée (ADR-0027). */
    faute?: string,
  ): Promise<boolean>;
  /**
   * Annule la réponse que désigne `rangee`, la promesse que `enregistrer` a rendue pour elle
   * (ADR-0021) : attend qu'elle soit rangée, puis range son annulation. `false` si l'appareil n'a pas
   * pu ranger l'annulation (l'écran le signale) ; vrai sans rien écrire si la réponse elle-même
   * n'avait pas pu l'être. Comme `enregistrer`, ne rejette jamais.
   */
  annuler(rangee: Promise<boolean>): Promise<boolean>;
  /**
   * Journalise un examen remis : une réponse par question, puis l'examen (décision 8). Comme
   * `enregistrer`, `false` si le rangement a échoué.
   */
  enregistrerExamen(
    resultat: ResultatExamen,
    reponses: readonly { unite: string; juste: boolean; mode: ModeDeReponse }[],
  ): Promise<boolean>;
  /**
   * « Abgeben » au premier passage d'une fiche corrigée (ancrage#241) : juge toutes ses saisies et
   * journalise une réponse par élément, d'un seul tenant. `false` si l'appareil n'a rien pu ranger :
   * les saisies restent.
   */
  rendreLaFiche(feuille: ModuleServiDe<'feuille'>): Promise<boolean>;
  /** La fin d'une série de cartes, la remise d'un examen : déclenche une synchronisation (décision 15). */
  finDeSeance(): void;
  /** Les jours que la personne a annoncés sans révision, passés et à venir (M24). */
  joursLibres: JoursLibres;
  /** Le jour libre et la pause qui valent aujourd'hui, une pause passée comprise. */
  absence: ReglageDAbsence;
  /** Annonce le réglage entier, à partir d'aujourd'hui (ADR-0018). Comme `enregistrer`, ne rejette jamais. */
  changerAbsence(reglage: ReglageDAbsence): Promise<boolean>;
  /** Les objectifs du programme que la personne a cochés (M26-D6), par leur identifiant. */
  objectifsAtteints: ReadonlySet<string>;
  /** Coche ou décoche un objectif (ADR-0022). Comme `enregistrer`, ne rejette jamais. */
  cocherObjectif(objectif: string, atteint: boolean): Promise<boolean>;
  /** Les décalages du programme que la personne a choisis (M26-D7), dans l'ordre où ils s'appliquent. */
  decalages: readonly Decalage[];
  /** Pose la liste entière des décalages (ADR-0022). Comme `enregistrer`, ne rejette jamais. */
  decalerLeProgramme(decalages: readonly Decalage[]): Promise<boolean>;
  preferences: Preferences;
  changerPreferences(p: Preferences): void;
  hasard: Hasard;
  /** Ouvre un autre onglet du cours. */
  aller(onglet: Onglet): void;
  /** Les saisies des fiches remplies avant leur correction, et leurs gestes (F4-E8). */
  saisies: SaisiesDuCours;
  /**
   * Les notes manquées à la dernière série d'une carte tirée, gardées sur l'appareil (MU2-D4). Ni la
   * lecture ni l'écriture ne rejettent : un appareil qui ne se lit pas ne pèse rien.
   */
  notesManquees: {
    lire(carte: string): Promise<readonly string[]>;
    garder(carte: string, notes: readonly string[]): Promise<void>;
  };
  /** Les erreurs de contenu que la personne signale (ADR-0016). */
  signalements: SignalementsDuCours;
  /** Corriger une carte (ADR-0024) ; absent pour qui n'en a pas le droit. */
  corriger?: { cartes: ReadonlySet<string>; ouvrir(carte: string): void };
  /** Un son du cours, lu du serveur : `undefined` s'il n'existe pas ; rejette sans réseau (E1). */
  lireSon: LireSon;
  /**
   * L'état d'un onglet (sa série, sa question, son examen en cours), qui survit au changement
   * d'onglet comme les variables du prototype (`session`, `quiz`, H:1699) : la valeur de `cle`
   * est gardée par l'écran du cours, `initial` ne sert qu'à la première fois. Une clé par onglet.
   * L'écran du cours remet la mémoire à zéro quand le cours ou son contenu change ; les réglages
   * et les préférences, eux, ne passent pas par là. `enCours`, s'il est donné, dit si l'état est
   * une séance en cours (2a-D3) : l'écran du cours le déclare tant qu'il est vrai, du genre
   * `seance` (`journalisee` par défaut ; `retenue` si ses réponses ne vont au journal qu'à la fin).
   */
  useEtatDOnglet<T>(
    cle: string,
    initial: () => T,
    enCours?: (etat: T) => boolean,
    seance?: Seance,
  ): [T, (suivant: T) => void];
  /**
   * Oublie l'état gardé sous `cle` : l'onglet qui s'ouvre ensuite repart de son `initial`. Les
   * actions du prototype qui remettaient `session` ou `quiz` à `null` (« Lernen », H:1738, et
   * « Zum Quiz », H:1766) l'appellent avant d'ouvrir l'onglet. Les sous-clés de `cle` (`cle/…`)
   * sont oubliées avec elle.
   */
  oublierEtatDOnglet(cle: string): void;
  /**
   * L'état gardé sous `cle`, ou sous une de ses sous-clés, est une séance en cours (`enCours` de
   * `useEtatDOnglet`) : l'oublier perdrait quelque chose (U3-D7).
   */
  seanceSousCle(cle: string): boolean;
  /**
   * Une série neuve va commencer : si un contenu neuf attendait la fin de la précédente, il prend effet,
   * la mémoire des onglets repart de zéro, et l'onglet se compose avec lui (H1-D5). Rend `false` sans
   * contenu en attente, ou si un autre onglet garde une séance qui s'y perdrait : l'onglet compose alors
   * sa série lui-même.
   */
  prendreLeContenuNeuf(): boolean;
  /**
   * Ce que les onglets se partagent sans le recalculer (`useCalculGarde`, H2-D6). Jamais lu ailleurs.
   */
  readonly calculsGardes: CalculsGardes;
  /**
   * L'encart des nouveautés est ouvert, sous la barre d'onglets (U2-D3). Tant qu'il l'est, un champ
   * à taper (une carte, un exercice, l'examen, la recherche) ne prend pas le focus en apparaissant,
   * à l'arrivée comme à la question suivante, et le plan ne défile pas jusqu'à l'étape en cours. Un
   * bouton qui prend le focus après un geste de la personne (« Weiter » sous un verdict) le garde.
   */
  encartOuvert: boolean;
  /**
   * L'écran monté dit qu'il n'a rien autour (U3-D1) : tant qu'il le dit, l'écran du cours ne rend
   * ni son en-tête, ni la barre d'onglets, ni l'encart des nouveautés, et la page est ramenée en
   * haut. Rend ce qui défait la déclaration. Un onglet l'appelle par `useSansRienAutour`.
   */
  sansRienAutour(): () => void;
}

/**
 * Le `useEtatDOnglet` d'une mémoire : une table par écran de cours. Écrire une valeur la range
 * et redessine l'onglet qui l'a écrite ; `surEcriture` prévient l'écran du cours, qui est autour.
 */
export function etatDOngletSur(
  memoire: Map<string, unknown>,
  predicats: PredicatsDeSeance = new Map(),
  surEcriture?: (cle: string) => void,
): ContexteCours['useEtatDOnglet'] {
  return function useEtatDOnglet<T>(
    cle: string,
    initial: () => T,
    enCours?: (etat: T) => boolean,
    seance: Seance = 'journalisee',
  ): [T, (suivant: T) => void] {
    const [, redessiner] = useState(0);
    if (!memoire.has(cle)) memoire.set(cle, initial());
    // Le prédicat du moment : il ferme sur le cours et le contenu courants.
    if (enCours !== undefined) {
      predicats.set(cle, { enCours: enCours as (etat: unknown) => boolean, seance });
    }
    const ecrire = useCallback(
      (suivant: T) => {
        memoire.set(cle, suivant);
        redessiner((n) => n + 1);
        surEcriture?.(cle);
      },
      [memoire, cle],
    );
    return [memoire.get(cle) as T, ecrire];
  };
}

/** Les prédicats de séance des onglets, par clé de mémoire, avec le genre de leur séance. */
export type PredicatsDeSeance = Map<
  string,
  { enCours: (etat: unknown) => boolean; seance: Seance }
>;

/**
 * La séance en cours dans la mémoire : celle des états qui satisfont le prédicat de leur clé, `null`
 * s'il n'y en a pas. Une séance `retenue` l'emporte sur une `journalisee`.
 */
export function seanceDansLaMemoire(
  memoire: Map<string, unknown>,
  predicats: PredicatsDeSeance,
): Seance | null {
  let trouvee: Seance | null = null;
  for (const [cle, { enCours, seance }] of predicats) {
    if (!memoire.has(cle) || !enCours(memoire.get(cle))) continue;
    if (seance === 'retenue') return seance;
    trouvee = seance;
  }
  return trouvee;
}

/** Le `seanceSousCle` d'une mémoire : la séance de la clé et de ses sous-clés (`cle/…`), seules. */
export function seanceSousCleSur(
  memoire: Map<string, unknown>,
  predicats: PredicatsDeSeance,
): ContexteCours['seanceSousCle'] {
  return (cle) => {
    const siens = [...predicats].filter(([autre]) => autre === cle || autre.startsWith(`${cle}/`));
    return seanceDansLaMemoire(memoire, new Map(siens)) !== null;
  };
}

export const ContexteDuCours = createContext<ContexteCours | undefined>(undefined);

export function useCours(): ContexteCours {
  const contexte = useContext(ContexteDuCours);
  if (contexte === undefined) {
    throw new Error("useCours : l'onglet est affiché hors d'un cours");
  }
  return contexte;
}

/**
 * Tant que `actif` est vrai, et que l'écran qui l'appelle est monté, le cours n'a rien autour de
 * lui (U3-D1) : un examen ouvert, une fiche ouverte sur ses étapes. Par le montage et non par un
 * état gardé : un onglet quitté par l'adresse, ou dont le rendu échoue, rend l'en-tête et la barre.
 */
export function useSansRienAutour(actif: boolean): void {
  const { sansRienAutour } = useCours();
  useLayoutEffect(() => (actif ? sansRienAutour() : undefined), [actif, sansRienAutour]);
}

/** La clé de la Prüfung : l'en-tête du cours la lit aussi, pour ne pas y proposer « Suchen » (M14-D5). */
export const CLE_EXAMEN = 'examen';

/** La clé de mémoire du texte en cours (`Textes.tsx`), que la fin d'une série regarde (M32-D2). */
export const CLE_TEXTES = 'textes';

/** Le rang du texte ouvert depuis la journée (LG5-D6) : son bilan y ramène. */
export const CLE_DIALOGUE_DU_JOUR = 'textes/du-jour';

/**
 * La clé de la séance de cartes imposée par un examen (« Fehler als Karteikarten üben »). C'est une
 * sous-clé de `'cartes'` : oublier la série des cartes oublie aussi cette séance, si bien que
 * « Lernen » repart du chapitre choisi et non des erreurs du dernier examen.
 */
export const CLE_SEANCE_IMPOSEE = 'cartes/imposee';

/**
 * Le `oublierEtatDOnglet` d'une mémoire : retire la clé, que personne ne l'ait écrite ou non, et
 * ses sous-clés (`cle/…`), qui n'ont de sens qu'avec elle, avec leurs prédicats de séance.
 */
export function oubliDOngletSur(
  memoire: Map<string, unknown>,
  predicats: PredicatsDeSeance = new Map(),
): ContexteCours['oublierEtatDOnglet'] {
  return (cle) => {
    memoire.delete(cle);
    predicats.delete(cle);
    for (const autre of [...memoire.keys(), ...predicats.keys()]) {
      if (autre.startsWith(`${cle}/`)) {
        memoire.delete(autre);
        predicats.delete(autre);
      }
    }
  };
}
