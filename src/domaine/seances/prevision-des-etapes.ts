import { elementsDeTache } from '../contenu/feuille.js';
import type { CoursPrepare } from '../cours/prepare.js';
import { memoireDuCours } from '../cours/servi.js';
import type { JoursLibres } from '../journal/absences.js';
import type { Evenement } from '../journal/evenement.js';
import { ajouterJours, joursEntre } from '../journal/temps.js';
import type { EtatUnite } from '../progression/etat.js';
import { boiteDeStabilite, type CarteFsrs, modeleFsrs, reviserFsrs } from '../progression/fsrs.js';
import type { SensChoisi } from './cartes.js';
import {
  JOURS_D_UNE_ETAPE,
  type Ouvertes,
  type Pas,
  type Prevues,
  pasDuProgramme,
  type Reste,
  resteDuPas,
  type VuesDuJournal,
  vuesDuJournal,
} from './enchainement.js';
import { QUESTIONS_DE_LA_REGLE, SECONDES_POUR_DIRE, secondesDuTexte } from './etapes-du-jour.js';
import { posablesDuCours } from './heute.js';
import { ouvertureDe } from './planning.js';
import type { PlanningDuJour } from './semestre.js';
import { textesAnnotes } from './textes.js';

/*
 * Où mène le temps prévu par jour (LG7-D7, LG7-D8) : le jour où chaque étape à venir s'ouvrira, et celui
 * où le programme sera fait. Le calcul mène les journées une à une sur des comptes, sans rejouer la
 * mémoire de chaque carte : ce qui revient, puis ce qui reste de l'étape, puis la suivante. Il se compte
 * du matin : répondre ne déplace pas une date dans la journée. Rien n'y lit ni l'horloge ni le hasard.
 */

/** Le temps d'une réponse, tant que celui de la personne n'est pas connu. */
export const SECONDES_D_UNE_REPONSE = 15;
/** Le temps prévu tenu aux deux tiers : l'autre borne de la fin annoncée (LG7-D8). */
export const TENUE_PRUDENTE = 2 / 3;
/** Au-delà, l'estimation s'arrête : six ans. */
const JOURS_MENES = 2190;
/** Les retours d'une carte sue, après sa découverte : le dernier se répète. */
const RETOURS = 8;
/** Un jour quelconque, d'où se comptent les retours d'une carte. */
// Stryker disable next-line StringLiteral: équivalent, seuls les écarts entre deux jours comptent
const PREMIER_JOUR = '2000-01-01';
/** La part des révisions manquées, dans un cours qui suit les boîtes. */
const REVISIONS_MANQUEES_SANS_FSRS = 0.1;
/** La part d'une journée que les révisions prennent au plus, tant qu'il reste du neuf. */
const PART_DES_REVISIONS = 2 / 3;
/** La part des cartes neuves manquées le premier jour : reprises sur place, elles reviennent le lendemain. */
const NEUVES_MANQUEES = 0.3;
/** Un examen de palier se pose, puis se relit : deux réponses par question. */
const REPONSES_PAR_QUESTION_D_EXAMEN = 2;

/** Ce que la mémoire d'un cours donne à une carte : ses retours, et la part des révisions manquées. */
export interface Memoire {
  /** Les jours d'une révision à la suivante, tant que la carte est sue depuis sa découverte. */
  sue: readonly number[];
  /** Les mêmes, quand la dernière faute ou la découverte a été manquée, puis reprise sur place. */
  reprise: readonly number[];
  manquees: number;
}

/** Les retours d'une carte, par FSRS ou par les boîtes du cours. */
export function memoireEstimee(cours: CoursPrepare): Memoire {
  const reglages = memoireDuCours(cours.cours);
  const { intervalles } = cours.cours.leitner;
  if (reglages === undefined) {
    const boites = Array.from(
      { length: RETOURS },
      (_, rang) => intervalles[Math.min(rang + 1, intervalles.length - 1)],
    );
    return { sue: boites, reprise: boites, manquees: REVISIONS_MANQUEES_SANS_FSRS };
  }
  const modele = modeleFsrs(reglages);
  // Stryker disable next-line StringLiteral: équivalent, l'unité ne sert qu'à l'approche d'un examen
  const unite = '';
  const depuis = (depart: CarteFsrs | undefined): number[] => {
    const suite: number[] = [];
    let carte = depart;
    let jour = depart?.jour ?? PREMIER_JOUR;
    while (suite.length < RETOURS) {
      const revue = reviserFsrs(modele, unite, carte, jour, true, undefined);
      suite.push(revue.intervalle);
      carte = revue.carte;
      jour = ajouterJours(jour, revue.intervalle);
    }
    return suite;
  };
  const manquee = reviserFsrs(modele, unite, undefined, PREMIER_JOUR, false, undefined).carte;
  return {
    sue: depuis(undefined),
    reprise: depuis(manquee),
    manquees: 1 - reglages.retention,
  };
}

/** Un pas à faire, en nombre de réponses et en secondes. */
export interface Travail {
  cartes: number;
  regle: number;
  /** Les écoutes qui restent, une par jour au plus, avec leur durée. */
  dialogues: readonly number[];
  dire: number;
  /** Le temps des fiches à rendre, et leurs questions qui reviendront en révision. */
  fiches: number;
  aRevoir: number;
  /** Le temps de l'examen du palier que ce pas finit ; 0 sans examen. */
  examen: number;
}

/** Ce qui revient déjà : `nombre` éléments dus `dans` tant de jours, à leur `rang` parmi les retours. */
export interface Retour {
  dans: number;
  rang: number;
  nombre: number;
}

export interface PourMener {
  /** Les pas qui restent, celui en cours d'abord. */
  travaux: readonly Travail[];
  /** Les jours depuis l'ouverture du pas en cours. */
  depuis: number;
  retours: readonly Retour[];
  memoire: Memoire;
  /** Les secondes d'une journée, et d'une réponse. */
  secondes: number;
  rythme: number;
  /** Le `n`-ième jour, à partir de celui-ci, est libre. */
  libre: (n: number) => boolean;
}

/**
 * Mène les journées jusqu'à la fin du dernier pas, et rend le nombre de jours d'ici à la fin de chacun, et
 * à l'ouverture de ceux qui suivent le premier : un pas fait avant son troisième jour attend celui-ci pour
 * ouvrir le suivant, mais ouvre déjà l'examen de son palier. Ce que six ans ne suffisent pas à faire finit au dernier jour.
 */
export function menerLesPas(pour: PourMener): { finis: number[]; ouvertures: number[] } {
  const { travaux, memoire, secondes, rythme, libre } = pour;
  const { sue, reprise, manquees } = memoire;
  // Les cartes reprises d'abord, puis les cartes sues, chacune du rang le plus jeune au plus vieux.
  const intervalles = [...reprise, ...sue];
  const decouverte = reprise.length;
  const suivantDe = (rang: number): number =>
    rang === decouverte - 1 || rang === intervalles.length - 1 ? rang : rang + 1;
  /** Par jour puis par rang, ce qui revient. */
  const dus: number[][] = [];
  const revenir = (jour: number, rang: number, nombre: number): void => {
    dus[jour] ??= intervalles.map(() => 0);
    dus[jour][rang] += nombre;
  };
  const neuve = rythme * (1 + NEUVES_MANQUEES);
  const decouvrir = (jour: number, nombre: number): void => {
    revenir(jour + sue[0], decouverte, nombre * (1 - NEUVES_MANQUEES));
    revenir(jour + reprise[0], 0, nombre * NEUVES_MANQUEES);
  };
  for (const { dans, rang, nombre } of pour.retours) {
    revenir(dans, decouverte + rang, nombre);
  }
  const finis: number[] = [];
  const ouvertures: number[] = [];
  let ouvert = -pour.depuis;
  let reste = { ...travaux[0] };
  let attente = intervalles.map(() => 0);
  /** Le temps pris d'avance sur les jours suivants, par un examen plus long qu'une journée. */
  let dette = 0;
  const rien = (...restes: number[]): boolean => restes.every((un) => un === 0);
  const vide = (): boolean =>
    rien(reste.cartes, reste.regle, reste.dialogues.length, reste.dire, reste.fiches);

  // Stryker disable next-line EqualityOperator: équivalent, ce que le dernier jour finit garde ce jour-là
  for (let n = 0; n < JOURS_MENES && finis.length < travaux.length; n++) {
    attente = attente.map((nombre, rang) => nombre + (dus[n]?.[rang] ?? 0));
    if (libre(n)) continue;
    let temps = secondes - dette;

    // Ce qui revient, les mémoires les plus jeunes d'abord ; une faute se reprend, et repart du début.
    const cout = rythme * (1 + manquees);
    let places = Math.max(0, (temps * (vide() ? 1 : PART_DES_REVISIONS)) / cout);
    attente = attente.map((nombre, rang) => {
      const revus = Math.min(nombre, places);
      places -= revus;
      temps -= revus * cout;
      const suivant = suivantDe(rang);
      revenir(n + intervalles[suivant], suivant, revus * (1 - manquees));
      revenir(n + reprise[0], 0, revus * manquees);
      return nombre - revus;
    });

    let regles = QUESTIONS_DE_LA_REGLE;
    let ecoutes = 1;
    let paroles = 1;
    for (;;) {
      const questions = temps > 0 ? Math.min(reste.regle, regles) : 0;
      temps -= questions * neuve;
      regles -= questions;
      decouvrir(n, questions);
      reste.regle -= questions;
      // Ce qui ne tient pas se fait quand même le jour où il ne reste rien d'autre : le lendemain le paie.
      const seul = rien(reste.cartes, reste.regle, reste.fiches) && temps > 0;
      const [dialogue, ...autres] = reste.dialogues;
      if (dialogue !== undefined && ecoutes > 0 && (seul || temps >= dialogue / 2)) {
        temps -= dialogue;
        ecoutes--;
        reste.dialogues = autres;
      }
      if (reste.dire > 0 && paroles > 0 && (seul || temps >= SECONDES_POUR_DIRE / 2)) {
        temps -= SECONDES_POUR_DIRE;
        paroles--;
        reste.dire--;
      }
      const cartes = Math.min(reste.cartes, Math.max(0, temps / neuve));
      temps -= cartes * neuve;
      decouvrir(n, cartes);
      // Une fraction de carte perdue dans un arrondi ne retient pas l'étape un jour de plus.
      // Stryker disable next-line EqualityOperator: équivalent, aucun reste ne tombe sur la borne même
      reste.cartes = reste.cartes - cartes < 0.01 ? 0 : reste.cartes - cartes;
      const fiches = Math.min(reste.fiches, Math.max(0, temps));
      if (fiches > 0) {
        const aRevoir = (reste.aRevoir * fiches) / reste.fiches;
        decouvrir(n, aRevoir);
        reste.aRevoir -= aRevoir;
        reste.fiches -= fiches;
        temps -= fiches;
      }

      if (!vide()) break;
      const rang = ouvertures.length;
      if (finis.length === rang) finis.push(n);
      // Le pas est fait ce jour ; il ne l'est qu'une fois, même s'il attend son troisième jour.
      temps -= reste.examen;
      reste.examen = 0;
      if (rang + 1 === travaux.length || n - ouvert < JOURS_D_UNE_ETAPE) break;
      ouvertures.push(n);
      ouvert = n;
      reste = { ...travaux[rang + 1] };
    }
    dette = Math.max(0, -temps);
  }
  while (finis.length < travaux.length) finis.push(JOURS_MENES);
  while (ouvertures.length < travaux.length - 1) ouvertures.push(JOURS_MENES);
  return { finis, ouvertures };
}

/** Le premier rang dont l'intervalle est celui de cette boîte, ou plus. */
function rangDe(boite: number, intervalles: readonly number[]): number {
  const rang = intervalles.findIndex((jours) => boiteDeStabilite(jours) >= boite);
  return rang === -1 ? intervalles.length - 1 : rang;
}

/** Ce que lit l'estimation : le cours, et l'état de la personne. */
export interface PourPrevoirLesEtapes {
  cours: CoursPrepare;
  /** Le planning du cours, aux dates écrites, et ce qui en est ouvert. */
  lu: PlanningDuJour;
  ouvertes: Ouvertes;
  evenements: readonly Evenement[];
  /** Les états de ce matin (`matinDuJour`). */
  etats: ReadonlyMap<string, EtatUnite>;
  aujourdhui: string;
  sens: SensChoisi;
  /** Les secondes d'une réponse. */
  rythme: number;
}

/** Ce que l'estimation a lu, prêt à être mené avec un autre temps ou d'autres jours libres. */
export type Lecture = Omit<PourMener, 'secondes' | 'libre'> & {
  aujourdhui: string;
  /** Les pas qui restent : l'examen de quel palier chacun ouvre, et si le premier est ouvert. */
  examens: readonly (readonly string[])[];
  premierOuvert: boolean;
  /** Les jours d'ici à l'ouverture du premier pas, quand aucun n'est ouvert. */
  avant: number;
};

function travailDe(
  reste: Reste,
  rythme: number,
  duree: ReadonlyMap<string, number>,
  posables: ReadonlySet<string>,
  questionsDExamen: number,
  vues: VuesDuJournal,
): Travail {
  const fiches = reste.fiches.map((fiche) => tachesAFaire(fiche, vues));
  return {
    cartes: reste.cartes,
    regle: reste.regle,
    dialogues: reste.dialogues.flatMap(({ texte, jours }) =>
      Array<number>(jours).fill(duree.get(texte) ?? 0),
    ),
    dire: reste.dire,
    fiches: fiches
      .flat()
      .reduce(
        (total, { ouverte, ids }) => total + ids.length * (ouverte ? SECONDES_POUR_DIRE : rythme),
        0,
      ),
    aRevoir: fiches.flat().flatMap(({ ids }) => ids.filter((id) => posables.has(id))).length,
    examen: questionsDExamen * REPONSES_PAR_QUESTION_D_EXAMEN * rythme,
  };
}

/**
 * Ce qui reste à remplir d'une fiche, tâche par tâche : tout ce qui n'a pas de réponse, et non la seule
 * moitié qui la rend, car qui ouvre sa fiche la remplit. La règle se compte à part, avec la journée.
 */
function tachesAFaire(
  { parties }: Reste['fiches'][number],
  vues: VuesDuJournal,
): { ouverte: boolean; ids: string[] }[] {
  return parties
    .filter(({ regle }) => regle !== true)
    .flatMap(({ taches }) => taches)
    .map((tache) => ({
      ouverte: tache.genre === 'ouverte',
      ids: elementsDeTache(tache)
        .map(({ id }) => id)
        .filter((id) => !vues.has(id)),
    }));
}

/** Lit le cours et le journal une fois, au matin de ce jour. */
export function lirePourPrevoir(pour: PourPrevoirLesEtapes): Lecture {
  const { cours, lu, ouvertes, evenements, etats, aujourdhui, sens, rythme } = pour;
  const pas = pasDuProgramme(lu.planning, lu.depart);
  const vues = vuesDuJournal(evenements, aujourdhui);
  const memoire = memoireEstimee(cours);
  const duree = new Map(
    textesAnnotes(cours).map(({ texte }) => [texte.id, secondesDuTexte(texte, rythme)]),
  );
  const posables = new Set(posablesDuCours(cours).map(({ id }) => id));
  const premier = Math.max(0, ouvertes.pas.length - 1);
  // Chaque examen de palier s'ouvre quand le dernier pas de son palier est fait.
  // Stryker disable next-line ArrayDeclaration: équivalent, une chaîne n'a pas d'examen
  const dePalier = (lu.planning.paliers ?? []).flatMap(({ id, examen }) =>
    examen === undefined
      ? // Stryker disable next-line ArrayDeclaration: équivalent, une chaîne n'a pas de pas
        []
      : {
          id,
          taille: ouvertes.examens.has(id) ? 0 : examen.taille,
          apres: pas.findLastIndex((un: Pas) => un.some(({ palier }) => palier === id)),
        },
  );
  const examensDe = (rang: number) => dePalier.filter(({ apres }) => apres === premier + rang);
  // Les cartes que les pas d'avant ont laissées se rattrapent avec celles du pas en cours.
  const laissees = resteDuPas(cours, pas.slice(0, premier).flat(), sens, vues).cartes;
  const travaux = pas.slice(premier).map((un, rang) => {
    const reste = resteDuPas(cours, un, sens, vues);
    return travailDe(
      rang === 0 ? { ...reste, cartes: reste.cartes + laissees } : reste,
      rythme,
      duree,
      posables,
      examensDe(rang).reduce((total, { taille }) => total + taille, 0),
      vues,
    );
  });
  const retours = new Map<string, Retour>();
  for (const id of posables) {
    const etat = etats.get(id);
    if (etat === undefined || etat.echeance === null) continue;
    const dans = Math.max(0, joursEntre(aujourdhui, etat.echeance));
    const rang = rangDe(etat.boite, memoire.sue);
    const cle = `${dans}/${rang}`;
    retours.set(cle, { dans, rang, nombre: (retours.get(cle)?.nombre ?? 0) + 1 });
  }
  const ouverture = ouvertes.pas.at(-1);
  return {
    travaux,
    depuis: ouverture === undefined ? 0 : joursEntre(ouverture, aujourdhui),
    retours: [...retours.values()],
    memoire,
    rythme,
    aujourdhui,
    examens: travaux.map((_, rang) => examensDe(rang).map(({ id }) => id)),
    premierOuvert: ouverture !== undefined,
    avant:
      ouverture === undefined
        ? Math.max(0, joursEntre(aujourdhui, ouvertureDe(pas[0][0], lu.depart)))
        : 0,
  };
}

/** Les jours estimés de ce qui n'est pas ouvert, au temps et aux jours libres donnés. */
export function prevoirLesEtapes(
  lecture: Lecture,
  { secondes, libre }: { secondes: number; libre: JoursLibres },
): Prevues {
  const { aujourdhui, avant, examens, premierOuvert } = lecture;
  const { finis, ouvertures } = menerLesPas({
    ...lecture,
    secondes,
    libre: (n) => libre(ajouterJours(aujourdhui, avant + n)),
  });
  const leJour = (n: number): string => ajouterJours(aujourdhui, avant + n);
  // Ce qui n'est pas ouvert ce jour ne l'est au plus tôt que demain.
  const plusTard = (n: number): string => leJour(Math.max(1, n));
  return {
    pas: [...(premierOuvert ? [] : [leJour(0)]), ...ouvertures.map(plusTard)],
    examens: new Map(
      examens.flatMap((ids, rang) => ids.map((id) => [id, plusTard(finis[rang])] as const)),
    ),
    fin: plusTard(finis[finis.length - 1]),
  };
}
