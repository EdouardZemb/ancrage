/*
 * Les préférences d'un cours : les derniers choix de chaque onglet (chapitre, sens, mode…). Elles
 * sont propres à l'appareil (ADR-0004) et rangées par personne et par cours dans `localStorage`,
 * sous `ancrage.preferences.<personne>.<cours>` (décision 17). La déconnexion les vide
 * (`effacerPreferences`).
 *
 * Le contenu peut changer sous des préférences gardées : un choix que le cours ne connaît plus
 * (un chapitre retiré, une taille d'examen disparue) reprend sa valeur par défaut. Sans stockage
 * (fenêtre privée, données bloquées), les valeurs par défaut servent, et rien n'est gardé.
 */
import type { CoursPrepare } from '../../domaine/cours/prepare.js';
import { poseDuCours } from '../../domaine/cours/servi.js';
import type { Decalage } from '../../domaine/journal/evenement.js';
import { estDateIso } from '../../domaine/journal/temps.js';
import type { SensChoisi } from '../../domaine/seances/cartes.js';
import { planningDecale } from '../../domaine/seances/decalage.js';
import type { GenreDEtape } from '../../domaine/seances/etapes-du-jour.js';
import { elementsTirables, GENRES_FERMES } from '../../domaine/seances/feuilles.js';
import type { But } from '../../domaine/seances/neuves.js';
import {
  parEtape,
  planningDuCours,
  premierDeLEtapeEnCours,
} from '../../domaine/seances/planning.js';
import { textesAnnotes } from '../../domaine/seances/textes.js';
import { effacerClesDe } from '../stockage/cles-locales.js';

export interface Preferences {
  cartes: {
    chapitre: string | 'tous';
    sens: SensChoisi;
    saisie: boolean;
    /** Vrai une fois la case touchée sur cet appareil : son choix l'emporte sur le cours (M5-D5). */
    saisieChoisie: boolean;
  };
  quiz: { chapitre: string | 'tous' | 'feuilles'; sens: SensChoisi };
  mots: { mode: 'mix' | 'zerlegen' | 'bilden' };
  examen: {
    chapitres: string[];
    /**
     * Vrai une fois les chapitres choisis sur cet appareil ; sinon l'écran coche ceux des étapes
     * ouvertes, et `chapitres` ne se lit pas (M13-D4).
     */
    chapitresChoisis: boolean;
    taille: number;
    chrono: boolean;
    avecModules: boolean;
    /** Le jour du dernier « Pas maintenant » à l'invitation à un examen blanc (M27-D10). */
    invitationRefusee: string | null;
  };
  schemas: { schema: string; mode: 'benennen' | 'zeigen' | 'lernen' };
  textes: {
    indice: number;
    /** Le jour du dernier « Pas maintenant » à un texte proposé (M32-D3). */
    propositionRefusee: string | null;
  };
  exercices: { famille: string | 'mix' };
  /**
   * Le but de la personne et son temps au plus par jour, en minutes (M22-D1, M22-D4) ; `null` tant
   * qu'elle n'a rien choisi : sa journée garde sa taille habituelle (M22-D9).
   */
  rythme: { but: But; temps: number | null };
  /** Dans un cours de langue, la réponse se dit toute seule quand elle paraît (LG3-D11). */
  voix: { reponse: boolean };
  /** Les étapes passées et l'arrêt d'un jour, dans un cours de langue (LG5-D4) ; d'un autre jour, rien. */
  journee: { jour: string | null; passees: readonly GenreDEtape[]; arretee: boolean };
}

const PREFIXE = 'ancrage.preferences.';

const SENS: readonly SensChoisi[] = ['mix', 'direct', 'inverse'];
const BUTS: readonly But[] = ['cours', 'rattrapage'];
/** Les temps au plus, en minutes par jour (M22-D4) : un maximum, jamais un objectif. */
export const MINUTES_PAR_JOUR: readonly number[] = [15, 30, 45, 60, 75, 90, 120];
const GENRES_D_ETAPE: readonly GenreDEtape[] = ['regle', 'revision', 'dialogue', 'parler', 'bilan'];
const MODES_MOTS: readonly Preferences['mots']['mode'][] = ['mix', 'zerlegen', 'bilden'];
const MODES_SCHEMAS: readonly Preferences['schemas']['mode'][] = ['benennen', 'zeigen', 'lernen'];

function cle(personne: string, cours: string): string {
  return `${PREFIXE}${personne}.${cours}`;
}

/**
 * Les valeurs du prototype (H:1581-1582), avec les identifiants du cours : le premier module de
 * cartes (le prototype disait « 8 », son premier chapitre de cartes), tous les chapitres et la
 * taille par défaut à l'examen, le premier schéma. Un cours sans module de cartes prend `'tous'`,
 * sans schéma `''`, sans examen une taille de 0 : ces onglets n'existent pas, la valeur ne sert pas.
 */
export function preferencesParDefaut(
  cours: CoursPrepare,
  aujourdhui?: string,
  depart: string | undefined = aujourdhui,
  decalages: readonly Decalage[] = [],
): Preferences {
  // Avec un planning et le jour, les listes s'ouvrent sur la dernière étape ouverte (U1, partie D), aux
  // dates de la personne (M26-D18). Avant que le journal soit lu, le départ est ce jour-là : un planning
  // en semaines s'ouvre sur sa première.
  const duCours = planningDuCours(cours.cours);
  const enCours = <T extends { id: string }>(elements: readonly T[]): T | undefined =>
    duCours === undefined || aujourdhui === undefined || depart === undefined
      ? undefined
      : premierDeLEtapeEnCours(
          parEtape(planningDecale(duCours, depart, decalages), depart, aujourdhui, elements),
        );
  const chapitre = (enCours(cours.chapitres) ?? cours.chapitres[0])?.id ?? 'tous';
  return {
    cartes: {
      chapitre,
      sens: 'mix',
      saisie: poseDuCours(cours.cours) === 'ecrite',
      saisieChoisie: false,
    },
    quiz: { chapitre, sens: 'mix' },
    mots: { mode: 'mix' },
    examen: {
      chapitres: cours.chapitres.map(({ id }) => id),
      chapitresChoisis: false,
      taille: cours.examen?.tailleParDefaut ?? 0,
      chrono: true,
      avecModules: true,
      invitationRefusee: null,
    },
    schemas: { schema: (enCours(cours.schemas) ?? cours.schemas[0])?.id ?? '', mode: 'benennen' },
    textes: { indice: 0, propositionRefusee: null },
    exercices: { famille: 'mix' },
    rythme: { but: 'cours', temps: null },
    voix: { reponse: true },
    journee: { jour: null, passees: [], arretee: false },
  };
}

type Objet = Record<string, unknown>;

const estObjet = (valeur: unknown): valeur is Objet =>
  typeof valeur === 'object' && valeur !== null && !Array.isArray(valeur);

/** Un jour gardé, ou `null` s'il n'y en a pas de lisible. */
const jourOuRien = (valeur: unknown): string | null =>
  typeof valeur === 'string' && estDateIso(valeur) ? valeur : null;

/** La valeur gardée si elle est permise, sinon la valeur par défaut. */
function parmi<T, D = T>(valeur: unknown, permises: readonly T[], defaut: D): T | D {
  return permises.includes(valeur as T) ? (valeur as T) : defaut;
}

function booleen(valeur: unknown, defaut: boolean): boolean {
  return typeof valeur === 'boolean' ? valeur : defaut;
}

function lireGardees(personne: string, cours: string): Objet {
  try {
    const gardees: unknown = JSON.parse(localStorage.getItem(cle(personne, cours)) ?? 'null');
    return estObjet(gardees) ? gardees : {};
  } catch {
    return {};
  }
}

/**
 * Le temps gardé par la v0.30.0, sous `minutes` : 15 ou 45 y est un choix, mais 30, la valeur de
 * départ, s'y rangeait avec n'importe quelle autre préférence.
 */
function tempsDeLaV030({ minutes }: Objet): unknown {
  return minutes === 30 ? null : minutes;
}

export function lirePreferences(
  personne: string,
  cours: CoursPrepare,
  aujourdhui?: string,
  depart?: string,
  decalages?: readonly Decalage[],
): Preferences {
  const defaut = preferencesParDefaut(cours, aujourdhui, depart, decalages);
  const gardees = lireGardees(personne, cours.cours.id);
  const partie = (nom: keyof Preferences): Objet => {
    const valeur = gardees[nom];
    return estObjet(valeur) ? valeur : {};
  };
  const [cartes, quiz, mots, examen, schemas, textes, exercices, rythme, voix, journee] = (
    [
      'cartes',
      'quiz',
      'mots',
      'examen',
      'schemas',
      'textes',
      'exercices',
      'rythme',
      'voix',
      'journee',
    ] as const
  ).map(partie);

  const chapitres = cours.chapitres.map(({ id }) => id);
  // Sans marque, la valeur gardée n'est pas un choix : le cours donne la sienne (M5-D6).
  const saisieChoisie = cartes.saisieChoisie === true;
  // De même, sans marque : une version d'avant gardait tous les chapitres sans qu'on les ait choisis.
  const chapitresChoisis = examen.chapitresChoisis === true && Array.isArray(examen.chapitres);
  const nombreDeTextes = textesAnnotes(cours).length;
  const indice = textes.indice;

  return {
    cartes: {
      chapitre: parmi(cartes.chapitre, ['tous', ...chapitres], defaut.cartes.chapitre),
      sens: parmi(cartes.sens, SENS, defaut.cartes.sens),
      saisie: saisieChoisie ? booleen(cartes.saisie, defaut.cartes.saisie) : defaut.cartes.saisie,
      saisieChoisie,
    },
    quiz: {
      // `feuilles` : les questions fermées des feuilles, si le cours en a.
      chapitre: parmi(
        quiz.chapitre,
        [
          ...(elementsTirables(cours.feuilles, GENRES_FERMES).length > 0 ? ['feuilles'] : []),
          'tous',
          ...chapitres,
        ],
        defaut.quiz.chapitre,
      ),
      sens: parmi(quiz.sens, SENS, defaut.quiz.sens),
    },
    mots: { mode: parmi(mots.mode, MODES_MOTS, defaut.mots.mode) },
    examen: {
      // Les chapitres gardés que le cours connaît encore, dans l'ordre du cours.
      chapitres: chapitresChoisis
        ? chapitres.filter((id) => (examen.chapitres as unknown[]).includes(id))
        : defaut.examen.chapitres,
      chapitresChoisis,
      taille: parmi(examen.taille, cours.examen?.tailles ?? [], defaut.examen.taille),
      chrono: booleen(examen.chrono, defaut.examen.chrono),
      avecModules: booleen(examen.avecModules, defaut.examen.avecModules),
      invitationRefusee: jourOuRien(examen.invitationRefusee),
    },
    schemas: {
      schema: parmi(
        schemas.schema,
        cours.schemas.map(({ id }) => id),
        defaut.schemas.schema,
      ),
      mode: parmi(schemas.mode, MODES_SCHEMAS, defaut.schemas.mode),
    },
    textes: {
      indice:
        Number.isInteger(indice) && (indice as number) >= 0 && (indice as number) < nombreDeTextes
          ? (indice as number)
          : defaut.textes.indice,
      propositionRefusee: jourOuRien(textes.propositionRefusee),
    },
    exercices: {
      famille: parmi(
        exercices.famille,
        ['mix', ...(cours.exercices?.familles.map(({ code }) => code) ?? [])],
        defaut.exercices.famille,
      ),
    },
    rythme: {
      but: parmi(rythme.but, BUTS, defaut.rythme.but),
      temps: parmi(rythme.temps ?? tempsDeLaV030(rythme), MINUTES_PAR_JOUR, null),
    },
    voix: { reponse: booleen(voix.reponse, defaut.voix.reponse) },
    journee: {
      jour: jourOuRien(journee.jour),
      passees: GENRES_D_ETAPE.filter(
        (genre) => Array.isArray(journee.passees) && journee.passees.includes(genre),
      ),
      arretee: booleen(journee.arretee, defaut.journee.arretee),
    },
  };
}

/**
 * Les préférences quand l'étape en cours a pu bouger, par un journal reçu ou un décalage : `avant`, avec
 * les listes de `relues` pour les onglets pas encore ouverts. Un onglet ouvert garde la sienne, car une
 * autre liste referait sa série à neuf ; les autres choix ne dépendent pas de l'étape, et restent même
 * sans stockage. `ouverts` a une entrée par onglet ouvert, sous son nom.
 */
export function avecLesListesRelues(
  avant: Preferences,
  relues: Preferences,
  ouverts: { has(onglet: string): boolean },
): Preferences {
  const { cartes, quiz, schemas } = avant;
  return {
    ...avant,
    cartes: ouverts.has('cartes') ? cartes : { ...cartes, chapitre: relues.cartes.chapitre },
    quiz: ouverts.has('quiz') ? quiz : { ...quiz, chapitre: relues.quiz.chapitre },
    schemas: ouverts.has('schemas') ? schemas : { ...schemas, schema: relues.schemas.schema },
  };
}

export function ecrirePreferences(personne: string, cours: string, p: Preferences): void {
  try {
    localStorage.setItem(cle(personne, cours), JSON.stringify(p));
  } catch {
    // Pas de stockage : les choix valent jusqu'au prochain chargement.
  }
}

/**
 * Efface les préférences de toutes les personnes et de tous les cours, et rien d'autre ; avec
 * `garder`, sauf celles de cette personne (une autre personne vient de se connecter, Review Focus
 * 3).
 */
export function effacerPreferences(garder?: string): void {
  effacerClesDe(PREFIXE, (nom) => garder !== undefined && nom.startsWith(`${PREFIXE}${garder}.`));
}
