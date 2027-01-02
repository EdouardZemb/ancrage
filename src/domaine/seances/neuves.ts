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
import { gardeUnePart } from './journee.js';
import { horizonDuRythme, ouvertureSuivante, rythmeDuJour, unitesDuPlanning } from './rythme.js';
import { etapeDuPas, etapeEnCours, finDeLEtape, type PlanningDuJour } from './semestre.js';
import { placesDesTextesLus } from './textes-a-lire.js';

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
  /** Combien des premières `neuves` sont de l'étape en cours. */
  deLEtape: number;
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

/**
 * Une ouverture suit `jour`, et l'examen du cours vient après elle. Sans ouverture à venir, sans
 * date d'examen, ou quand l'examen ne vient pas après cette ouverture, rien ne se rattrape sans le
 * plafond du cours (M25-D2) : répartir jusqu'à l'examen ferait découvrir des cartes la veille.
 */
function uneOuvertureSuitAvantLExamen(
  { planning, depart, examen }: PlanningDuJour,
  jour: string,
): boolean {
  const suivante = ouvertureSuivante(planning, depart, jour);
  // Stryker disable next-line ConditionalExpression,LogicalOperator: la condition garde le typage.
  // Les mutants qui laissent passer une date absente sont équivalents : la comparaison qui suit est
  // alors fausse. Ceux qui rendent toujours faux sont tués par
  // `neuves_du_jour_une_etape_sans_carte_qu_une_autre_suit_sert_a_rattraper`.
  if (suivante === undefined || examen === undefined) return false;
  // Des dates `AAAA-MM-JJ` se classent comme des chaînes.
  return examen > suivante;
}

/**
 * Les unités ouvertes au `jour`, dans l'ordre de M13-D1, partagées selon l'étape en cours. Une étape
 * en cours qui n'en cite aucune, au sens que portent `unites`, sert à rattraper les autres quand une
 * ouverture la suit et que l'examen vient après cette ouverture (M25-D1). Sans étape en cours, sous
 * une dernière étape ou dans un cours sans date d'examen, la règle de M22-D2 reste (M25-D2).
 */
export function unitesDeLEtape<U extends { module: string; sens: Sens }>(
  unites: readonly U[],
  lu: PlanningDuJour,
  jour: string,
): UnitesDeLEtape<U> {
  const ouvertes = unitesDuPlanning(lu.planning, lu.depart, jour, unites);
  const etape = etapeDuPas(lu, jour);
  const cites = new Set(etape?.modules);
  const deLEtape = ouvertes.filter(({ module }) => cites.has(module));
  const autres = ouvertes.filter(({ module }) => !cites.has(module));
  const aRattraper =
    deLEtape.length === 0 && etape !== undefined && uneOuvertureSuitAvantLExamen(lu, jour);
  return { deLEtape, autres, aRattraper };
}

/**
 * Le même partage, jour après jour. Il ne change qu'à une ouverture, ou quand l'étape en cours finit :
 * d'ici là, celui de la veille sert, sans relire les unités.
 */
export function partageParEtape<U extends { module: string; sens: Sens }>(
  unites: readonly U[],
  lu: PlanningDuJour,
): (jour: string) => UnitesDeLEtape<U> {
  const partages = new Map<string, UnitesDeLEtape<U>>();
  return (jour) => {
    const suivante = ouvertureSuivante(lu.planning, lu.depart, jour);
    const cle = `${suivante} ${etapeEnCours(lu, jour)?.titre}`;
    const partage = partages.get(cle) ?? unitesDeLEtape(unites, lu, jour);
    partages.set(cle, partage);
    return partage;
  };
}

/**
 * Le nombre de cartes neuves de l'étape en cours, `deLEtape`, à leur rythme du `jour` (M22-D1), dont
 * la journée garde une part (M25-D4) : `neuveCeMatin` dit celles que la personne n'avait pas vues
 * avant ce jour-là. 0 sans étape en cours, ou à une étape sans carte.
 */
export function rythmeDeLEtape<U>(
  { deLEtape }: UnitesDeLEtape<U>,
  neuveCeMatin: (unite: U) => boolean,
  jour: string,
  lu: PlanningDuJour,
  libre: JoursLibres,
): number {
  return rythmeDuJour(deLEtape.filter(neuveCeMatin).length, jour, finDeLEtape(lu, jour), libre);
}

/**
 * Les cartes neuves du `jour` dans un cours qui a un planning, dont `unitesDeLEtape` donne le partage
 * ce jour-là. L'étape en cours d'abord, répartie
 * sur les jours qui restent avant la suivante ; puis, au but `rattrapage`, les autres modules
 * ouverts, répartis sur les jours qui restent avant l'examen, ou avant l'horizon du planning sans
 * examen à venir (M22-D1). Au plus `place` cartes. `decouvertes` compte, dans un groupe, les cartes
 * déjà découvertes ce jour-là : le rythme se compte du matin.
 *
 * Sans étape en cours, ou si elle n'a pas de carte, tout ce qui est ouvert avance à son rythme,
 * `plafond` cartes au plus (M22-D2). Une étape sans carte qu'une autre suit sert à rattraper : le
 * même rythme, sans le plafond (M25-D1, `unitesDeLEtape`).
 *
 * Un jour `libre` n'a aucune carte neuve, et ne compte pas dans les jours qui restent (M24-D5). Un
 * jour qui déborde n'a que ce qui reste de sa part gardée, `gardees` cartes de l'étape comptées du
 * matin : ni rattrapage, ni place à trouver, elle est déjà ôtée des révisions (M25-D5).
 */
export function neuvesDuBut<U>(
  { deLEtape, autres, aRattraper }: UnitesDeLEtape<U>,
  estNeuve: (unite: U) => boolean,
  decouvertes: (groupe: readonly U[]) => number,
  jour: string,
  lu: PlanningDuJour,
  {
    but,
    place,
    plafond,
    libre,
    gardees,
  }: { but: But; place: number; plafond: number; libre: JoursLibres; gardees?: number },
): NeuvesDuBut<U> {
  if (libre(jour)) return { neuves: [], deLEtape: 0, aCote: 0 };
  const horizon = horizonDuRythme(lu.planning, lu.depart, jour, lu.examen);
  const part = (groupe: readonly U[], avant: string): U[] => {
    const neuves = groupe.filter(estNeuve);
    const vues = decouvertes(groupe);
    const rythme = rythmeDuJour(neuves.length + vues, jour, avant, libre);
    return neuves.slice(0, Math.max(0, rythme - vues));
  };
  const dansLaPlace = (neuves: U[]) => neuves.slice(0, Math.max(0, place));

  if (gardees !== undefined) {
    const restent = Math.max(0, gardees - decouvertes(deLEtape));
    const neuves = deLEtape.filter(estNeuve).slice(0, restent);
    return { neuves, deLEtape: neuves.length, aCote: 0 };
  }
  if (deLEtape.length === 0) {
    // Rien n'est de l'étape : les autres sont tout ce qui est ouvert.
    const aLeurRythme = part(autres, horizon);
    return {
      neuves: dansLaPlace(aRattraper ? aLeurRythme : aLeurRythme.slice(0, plafond)),
      deLEtape: 0,
      aCote: 0,
    };
  }

  const etape = dansLaPlace(part(deLEtape, finDeLEtape(lu, jour)));
  if (but === 'cours') {
    return { neuves: etape, deLEtape: etape.length, aCote: autres.filter(estNeuve).length };
  }
  // Sans examen, ou l'examen passé : l'horizon.
  const examen = lu.examen ?? horizon;
  const retard = part(autres, examen > jour ? examen : horizon);
  return { neuves: dansLaPlace([...etape, ...retard]), deLEtape: etape.length, aCote: 0 };
}

const AUCUNE: ReadonlySet<string> = new Set();

/** Les cartes neuves d'un jour à venir, et le rythme que demande l'étape de ce jour-là. */
export interface NeuvesAVenir<U> {
  /** Le nombre de cartes neuves par jour de l'étape ; 0 sans planning. */
  rythme(jour: string, decouvertes?: ReadonlySet<string>): number;
  /** `gardees` ne se donne qu'un jour qui déborde. */
  nouvelles(jour: string, place: number, gardees?: number, decouvertes?: ReadonlySet<string>): U[];
}

/**
 * Les cartes neuves des jours à venir, que partagent la prévision des sept jours et l'estimation de
 * l'examen (M27-D1). Avec un planning, `neuvesDuBut` ; sans lui, les `unites` dans leur ordre, dans la
 * place et sous le `plafond`, et aucune un jour qui déborde (M20-D4). `decouvertes` : les cartes déjà
 * découvertes ce jour-là, qui ne sont plus neuves et dont le rythme tient compte.
 */
export function neuvesAVenir<U extends { id: string; module: string; sens: Sens }>(
  unites: readonly U[],
  estNeuve: (unite: U) => boolean,
  { but, plafond, libre }: { but: But; plafond: number; libre: JoursLibres },
  lu?: PlanningDuJour,
): NeuvesAVenir<U> {
  if (lu === undefined) {
    return {
      rythme: () => 0,
      nouvelles: (_jour, place, gardees, decouvertes = AUCUNE) =>
        gardees === undefined
          ? unites
              .filter(estNeuve)
              .slice(0, Math.max(0, Math.min(plafond - decouvertes.size, place)))
          : [],
    };
  }
  const partageDu = partageParEtape(unites, lu);
  return {
    rythme: (jour, decouvertes = AUCUNE) =>
      rythmeDeLEtape(
        partageDu(jour),
        (unite) => estNeuve(unite) || decouvertes.has(unite.id),
        jour,
        lu,
        libre,
      ),
    nouvelles: (jour, place, gardees, decouvertes = AUCUNE) =>
      neuvesDuBut(
        partageDu(jour),
        estNeuve,
        (groupe) => groupe.filter(({ id }) => decouvertes.has(id)).length,
        jour,
        lu,
        { but, place, plafond: Math.max(0, plafond - decouvertes.size), libre, gardees },
      ).neuves,
  };
}

/**
 * Les cartes neuves de la séance et leur quota. La place est la capacité du jour, moins les éléments
 * déjà répondus aujourd'hui et ceux qui restent dus (M22-D4). Sans planning (B-D1) : les cartes
 * neuves du choix de Karteikarten, au plus `nouvelles_par_seance` moins les cartes découvertes
 * aujourd'hui. Avec un planning : `neuvesDuBut`, au sens choisi.
 *
 * Un jour qui déborde, `gardees` est sa part gardée (M25-D5) : ce qu'il en reste, et rien d'autre ;
 * rien du tout sans planning (M20-D4).
 *
 * Un texte lu retire au quota, pendant sept jours, une part des cartes neuves qu'il remplace (M32-D1,
 * M32-D6) ; il ne prend pas en plus la place d'un élément répondu.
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
  { but, capacite, gardees }: RythmeChoisi & { gardees?: number },
  lu?: PlanningDuJour,
): NeuvesDuJour {
  const { etats, evenements, aujourdhui, libre = AUCUN_JOUR_LIBRE } = journal;
  const textesLus = placesDesTextesLus(cours, evenements, aujourdhui);
  const enEchange = [...textesLus.values()].reduce((total, places) => total + places, 0);
  const prises = new Set(
    [...reponduesLe(evenements, aujourdhui)].filter((unite) => !textesLus.has(unite)),
  );
  for (const { id } of duesDuJour(posables, etats, aujourdhui)) prises.add(id);
  const place = capacite - prises.size;
  const decouvertes = (groupe: readonly { id: string }[]): number =>
    decouvertesLe(evenements, aujourdhui, new Set(groupe.map(({ id }) => id)));
  const plafond = Math.max(0, cours.cours.leitner.nouvellesParSeance - decouvertes(cours.unites));
  const cartes = new Map(posables.map((p): [string, Posable] => [p.id, p]));
  const enPosables = (unites: readonly { id: string }[]): Posable[] =>
    unites.map(({ id }) => cartes.get(id)).filter((p): p is Posable => p !== undefined);

  if (lu === undefined) {
    // Sans planning, un jour qui déborde n'a aucune carte neuve (M20-D4).
    if (gardees !== undefined) {
      return { candidates: [], quota: 0, melees: new Set(), aCote: 0 };
    }
    const candidates = cartesNeuves(
      enPosables(unitesDuChoix(cours, choix.chapitre, choix.sens)),
      etats,
    );
    // Un texte lu remplace des cartes qui restent : sans cette borne, moins de cartes que le
    // plafond passeraient toutes. Sans texte lu, le quota peut dépasser les candidates.
    const possibles = Math.min(plafond, place, enEchange > 0 ? candidates.length : plafond);
    const quota = libre(aujourdhui) ? 0 : Math.max(0, possibles - enEchange);
    return { candidates, quota, melees: new Set(), aCote: 0 };
  }

  const {
    neuves: prevues,
    deLEtape,
    aCote,
  } = neuvesDuBut(
    unitesDeLEtape(unitesDuChoix(cours, 'tous', choix.sens), lu, aujourdhui),
    ({ id }) => cartes.has(id) && etatDe(etats, id).boite === 0,
    decouvertes,
    aujourdhui,
    lu,
    { but, place, plafond, libre, gardees },
  );
  const neuves = prevues.slice(0, Math.max(0, prevues.length - enEchange));
  const melees = new Set(neuves.slice(0, gardeUnePart(lu) ? deLEtape : 0).map(({ id }) => id));
  return { candidates: enPosables(neuves), quota: neuves.length, melees, aCote };
}
