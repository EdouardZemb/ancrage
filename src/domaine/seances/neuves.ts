import type { Sens } from '../cartes/unites.js';
import type { CoursPrepare } from '../cours/prepare.js';
import { AUCUN_JOUR_LIBRE, type JoursLibres } from '../journal/absences.js';
import type { Evenement } from '../journal/evenement.js';
import { type EtatUnite, etatDe } from '../progression/etat.js';
import { reponduesLe } from '../progression/rebelles.js';
import { type SensChoisi, unitesDuChoix } from './cartes.js';
import {
  cartesNeuves,
  decouvertesLe,
  duesDuJour,
  type NeuvesDuJour,
  type Posable,
} from './heute.js';
import { horizonDuRythme, rythmeDuJour, unitesDuPlanning } from './rythme.js';
import { etapeEnCours, finDeLEtape, type PlanningDuJour, sertARattraper } from './semestre.js';

/*
 * Les cartes neuves du jour (M22) : ce qu'il faut voir aujourd'hui pour atteindre le but que la
 * personne s'est donné, dans la place que laissent les révisions sur son temps. « Heute » et la
 * prévision des jours à venir passent par la même fonction : ce que l'écran annonce est ce que la
 * séance donnera. Le domaine ne lit ni l'horloge ni le hasard.
 */

/** Être à jour à chaque cours, ou rattraper aussi les étapes passées (M22-D1). */
export type But = 'cours' | 'rattrapage';

/** Le but, et le nombre d'éléments que la journée peut contenir (M22-D4). */
export interface RythmeChoisi {
  but: But;
  capacite: number;
}

/** Les cartes neuves d'un jour, et celles que le but laisse de côté. */
export interface NeuvesDuBut<U> {
  neuves: U[];
  /** Le nombre de cartes neuves ouvertes, hors de l'étape en cours, que le but ne prend pas. */
  aCote: number;
}

/** Les unités ouvertes d'un cours qui a un planning, selon que l'étape en cours les cite. */
export interface UnitesDeLEtape<U> {
  /** Celles que l'étape en cours cite, vues ou non ; aucune sans étape en cours. */
  deLEtape: U[];
  /** Les autres unités ouvertes. Avec les premières, elles gardent l'ordre de M13-D1. */
  autres: U[];
  /** L'étape en cours n'a pas de carte, et sert à rattraper les autres (M25-D1). */
  aRattraper: boolean;
}

export function unitesDeLEtape<U extends { module: string; sens: Sens }>(
  unites: readonly U[],
  lu: PlanningDuJour,
  jour: string,
): UnitesDeLEtape<U> {
  const ouvertes = unitesDuPlanning(lu.planning, lu.depart, jour, unites);
  const cites = new Set(etapeEnCours(lu, jour)?.modules);
  const deLEtape = ouvertes.filter(({ module }) => cites.has(module));
  const autres = ouvertes.filter(({ module }) => !cites.has(module));
  return { deLEtape, autres, aRattraper: deLEtape.length === 0 && sertARattraper(lu, jour) };
}

/**
 * Les cartes neuves du `jour` dans un cours qui a un planning. L'étape en cours d'abord, répartie
 * sur les jours qui restent avant la suivante ; puis, au but `rattrapage`, les autres modules
 * ouverts, répartis sur les jours qui restent avant l'examen, ou avant l'horizon du planning sans
 * examen à venir (M22-D1). Au plus `place` cartes. `decouvertes` compte, dans un groupe, les cartes
 * déjà découvertes ce jour-là : le rythme se compte du matin.
 *
 * Sans étape en cours, ou si elle n'a pas de carte, tout ce qui est ouvert avance à son rythme,
 * `plafond` cartes au plus (M22-D2). Une étape sans carte qu'une autre suit sert à rattraper : le
 * même rythme, sans le plafond (M25-D1, `sertARattraper`).
 *
 * Un jour `libre` n'a aucune carte neuve, et ne compte pas dans les jours qui restent (M24-D5).
 */
export function neuvesDuBut<U extends { module: string; sens: Sens }>(
  unites: readonly U[],
  estNeuve: (unite: U) => boolean,
  decouvertes: (groupe: readonly U[]) => number,
  jour: string,
  lu: PlanningDuJour,
  { but, place, plafond, libre }: { but: But; place: number; plafond: number; libre: JoursLibres },
): NeuvesDuBut<U> {
  if (libre(jour)) return { neuves: [], aCote: 0 };
  const horizon = horizonDuRythme(lu.planning, lu.depart, jour, lu.examen);
  const part = (groupe: readonly U[], avant: string): U[] => {
    const neuves = groupe.filter(estNeuve);
    const vues = decouvertes(groupe);
    const rythme = rythmeDuJour(neuves.length + vues, jour, avant, libre);
    return neuves.slice(0, Math.max(0, rythme - vues));
  };
  const dansLaPlace = (neuves: U[]) => neuves.slice(0, Math.max(0, place));

  const { deLEtape, autres, aRattraper } = unitesDeLEtape(unites, lu, jour);
  if (deLEtape.length === 0) {
    // Rien n'est de l'étape : les autres sont tout ce qui est ouvert.
    const aLeurRythme = part(autres, horizon);
    return {
      neuves: dansLaPlace(aRattraper ? aLeurRythme : aLeurRythme.slice(0, plafond)),
      aCote: 0,
    };
  }

  const etape = part(deLEtape, finDeLEtape(lu, jour));
  if (but === 'cours') {
    return { neuves: dansLaPlace(etape), aCote: autres.filter(estNeuve).length };
  }
  // Sans examen, ou l'examen passé : l'horizon.
  const examen = lu.examen ?? horizon;
  const retard = part(autres, examen > jour ? examen : horizon);
  return { neuves: dansLaPlace([...etape, ...retard]), aCote: 0 };
}

/**
 * Les cartes neuves de la séance et leur quota. La place est la capacité du jour, moins les éléments
 * déjà répondus aujourd'hui et ceux qui restent dus (M22-D4). Sans planning (B-D1) : les cartes
 * neuves du choix de Karteikarten, au plus `nouvelles_par_seance` moins les cartes découvertes
 * aujourd'hui. Avec un planning : `neuvesDuBut`, au sens choisi.
 */
export function neuvesDuJour(
  cours: CoursPrepare,
  posables: readonly Posable[],
  journal: {
    etats: ReadonlyMap<string, EtatUnite>;
    evenements: readonly Evenement[];
    aujourdhui: string;
    libre?: JoursLibres;
  },
  choix: { chapitre: string | 'tous'; sens: SensChoisi },
  { but, capacite }: RythmeChoisi,
  lu?: PlanningDuJour,
): NeuvesDuJour {
  const { etats, evenements, aujourdhui, libre = AUCUN_JOUR_LIBRE } = journal;
  const prises = new Set(reponduesLe(evenements, aujourdhui));
  for (const { id } of duesDuJour(posables, etats, aujourdhui)) prises.add(id);
  const place = capacite - prises.size;
  const decouvertes = (groupe: readonly { id: string }[]): number =>
    decouvertesLe(evenements, aujourdhui, new Set(groupe.map(({ id }) => id)));
  const plafond = Math.max(0, cours.cours.leitner.nouvellesParSeance - decouvertes(cours.unites));
  const cartes = new Map(posables.map((p): [string, Posable] => [p.id, p]));
  const enPosables = (unites: readonly { id: string }[]): Posable[] =>
    unites.map(({ id }) => cartes.get(id)).filter((p): p is Posable => p !== undefined);

  if (lu === undefined) {
    const candidates = cartesNeuves(
      enPosables(unitesDuChoix(cours, choix.chapitre, choix.sens)),
      etats,
    );
    const quota = libre(aujourdhui) ? 0 : Math.max(0, Math.min(plafond, place));
    return { candidates, quota, aCote: 0 };
  }

  const { neuves, aCote } = neuvesDuBut(
    unitesDuChoix(cours, 'tous', choix.sens),
    ({ id }) => cartes.has(id) && etatDe(etats, id).boite === 0,
    decouvertes,
    aujourdhui,
    lu,
    { but, place, plafond, libre },
  );
  return { candidates: enPosables(neuves), quota: neuves.length, aCote };
}
