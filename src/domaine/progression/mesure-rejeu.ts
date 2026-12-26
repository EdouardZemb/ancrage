import type { Planning, ReglagesLeitner, ReglagesMemoire } from '../contenu/modele.js';
import type { CoursPrepare } from '../cours/prepare.js';
import { memoireDuCours, seuilDesRebelles } from '../cours/servi.js';
import { creerIdEvenement, type Evenement } from '../journal/evenement.js';
import { horodatage, jourDe } from '../journal/temps.js';
import { duesDuJour, type Posable, posablesDuCours, sansLesEcartes } from '../seances/heute.js';
import { neuvesDuJour, type RythmeChoisi } from '../seances/neuves.js';
import { departDuPlanning, planningDuCours } from '../seances/planning.js';
import { pretestDuJour } from '../seances/pretest.js';
import { revisionsDuJour } from '../seances/revisions.js';
import { modulesDesPosables } from '../seances/semestre.js';
import { coursInvente } from './cours-invente.js';
import { type ApresNouveaux, apresNouveaux, type EtatTenu, etatTenu } from './etat-tenu.js';
import {
  CHAPITRE_INVENTE,
  COURS_INVENTE,
  chapitreInvente,
  journalInvente,
  uniteInventee,
} from './journal-invente.js';
import { type Ordonnanceur, type Rejeu, rejeuDe } from './ordonnanceur.js';
import { reponduesLe, unitesRebelles } from './rebelles.js';

/*
 * La mesure du rejeu du journal (M3-P7) et du coût d'une réponse de plus (M11-C5) : le temps que
 * met chaque algorithme à rejouer un journal inventé, puis celui de tout le recalcul du domaine
 * après une réponse, à une carte déjà vue et à une carte neuve, sur un cours inventé. L'horloge est
 * un paramètre : les tests n'attendent pas le temps réel.
 */

export const ALGORITHMES = ['leitner', 'fsrs', 'par-chapitre'] as const;
export type AlgorithmeMesure = (typeof ALGORITHMES)[number];

/** Les réglages de la mesure, écrits ici : ni cours, ni manifeste. */
/** Le plus long des calculs : les deux parts, sur une journée de 30 minutes. */
export const RYTHME_DE_MESURE: RythmeChoisi = { but: 'rattrapage', capacite: 225 };
const LEITNER: ReglagesLeitner = { intervalles: [0, 1, 2, 4, 8, 16], nouvellesParSeance: 10 };
const FSRS: ReglagesMemoire = { algorithme: 'fsrs', retention: 0.9, examen: '2027-06-30' };
const PAR_CHAPITRE: ReglagesMemoire = {
  algorithme: 'par-chapitre',
  retention: 0.9,
  examen: '2027-06-30',
  chapitres: [CHAPITRE_INVENTE],
};

/** Les trois rejeux, d'après les réglages de la mesure. */
export function rejeuxDeMesure(): Record<AlgorithmeMesure, Rejeu> {
  return {
    leitner: rejeuDe({ leitner: LEITNER }),
    fsrs: rejeuDe({ leitner: LEITNER, memoire: FSRS }),
    'par-chapitre': rejeuDe({
      leitner: LEITNER,
      memoire: PAR_CHAPITRE,
      chapitreDe: chapitreInvente,
    }),
  };
}

/** La médiane : la valeur du milieu, ou la moyenne des deux du milieu. */
export function mediane(valeurs: readonly number[]): number {
  const triees = [...valeurs].sort((a, b) => a - b);
  const milieu = Math.floor(triees.length / 2);
  return triees.length % 2 === 1
    ? (triees[milieu] as number)
    : ((triees[milieu - 1] as number) + (triees[milieu] as number)) / 2;
}

/**
 * La médiane, en millisecondes, de `repetitions` rejeux du `journal` par `ordonnanceur`.
 * `surRejeu`, s'il est donné, reçoit ce qu'a rendu chaque rejeu, après la lecture de l'horloge.
 */
export function medianeDuRejeu(
  ordonnanceur: Ordonnanceur,
  journal: readonly Evenement[],
  repetitions: number,
  maintenant: () => number,
  surRejeu?: (etats: ReturnType<Ordonnanceur>) => void,
): number {
  const durees: number[] = [];
  for (let i = 0; i < repetitions; i++) {
    const depart = maintenant();
    const etats = ordonnanceur(journal);
    durees.push(maintenant() - depart);
    surRejeu?.(etats);
  }
  return mediane(durees);
}

/** Ce que la mesure prépare hors du chronomètre : le cours inventé, ses posables, ses modules, son planning. */
export interface ContexteDeMesure {
  cours: CoursPrepare;
  posables: readonly Posable[];
  modules: ReadonlyMap<string, string>;
  planning: Planning;
  examen: string | undefined;
}

/** Le contexte d'un cours inventé de `unites` cartes répondues, préparé une fois. */
export function contexteDeMesure(unites: number): ContexteDeMesure {
  const cours = coursInvente(unites, LEITNER, FSRS);
  const planning = planningDuCours(cours.cours);
  if (planning === undefined) throw new Error('Le planning du cours inventé est illisible.');
  return {
    cours,
    posables: posablesDuCours(cours),
    modules: modulesDesPosables(cours),
    planning,
    examen: memoireDuCours(cours.cours)?.examen,
  };
}

/** Ce qu'a rendu le recalcul d'une réponse : la copie d'après, et un compte de chaque passe. */
export interface RecalculDUneReponse {
  apres: ApresNouveaux;
  rebelles: number;
  ecartes: number;
  depart: string;
  dues: number;
  neuves: number;
  revisions: number;
  pretest: boolean;
}

/**
 * Tout le recalcul du domaine après une réponse (M11-C5), dans l'ordre de l'écran : `apresNouveaux` ;
 * `unitesRebelles` et `reponduesLe`, puis les écartés (`useProgression`, `rebellesDuCours`) ;
 * `departDuPlanning` (`usePlanningDuCours`) ; `sansLesEcartes`, `duesDuJour`, `neuvesDuJour`
 * (chapitre `tous`, sens `mix`, avec le planning), `revisionsDuJour` puis `sansLesEcartes`, et
 * `pretestDuJour` (« Heute »). Le jour est celui de la réponse. N'y sont pas `etapeEnCours`,
 * `cartesNeuves`, `joursAvantExamen` et `avecRevisions` : « Heute » les rappelle, mais aucune ne lit
 * le journal (le planning, une file de 20 éléments, deux dates), leur coût ne dépend pas de sa taille.
 */
export function recalculDUneReponse(
  contexte: ContexteDeMesure,
  tenu: EtatTenu,
  reponse: Evenement,
): RecalculDUneReponse {
  const { cours, posables, modules, planning, examen } = contexte;
  const apres = apresNouveaux(tenu, [reponse]);
  const { etats, fautes, journal } = apres.tenu;
  const jour = jourDe(reponse.repondu_a);
  const rebelles = unitesRebelles(posables, fautes, seuilDesRebelles(cours.cours));
  const repondues = reponduesLe(journal, jour);
  const ecartes = new Set([...rebelles].filter((id) => repondues.has(id)));
  const depart = departDuPlanning(journal, jour);
  const duPlanning = { planning, depart, examen };
  const duJournal = { etats, evenements: journal, aujourdhui: jour };
  const gardees = sansLesEcartes(posables, ecartes);
  const dues = duesDuJour(gardees, etats, jour);
  const neuves = neuvesDuJour(
    cours,
    gardees,
    duJournal,
    { chapitre: 'tous', sens: 'mix' },
    RYTHME_DE_MESURE,
    duPlanning,
  );
  // Le second `sansLesEcartes` ne change rien ici : `revisionsDuJour` écarte déjà ce qui a été
  // répondu le jour même. L'écran le garde, la mesure le suit (équivalent).
  const revisions = sansLesEcartes(
    revisionsDuJour(posables, modules, duJournal, duPlanning),
    ecartes,
  );
  const propose = pretestDuJour(planning, depart, jour, cours.unites, etats, journal);
  return {
    apres,
    rebelles: rebelles.size,
    ecartes: ecartes.size,
    depart,
    dues: dues.length,
    neuves: neuves.candidates.length,
    revisions: revisions.length,
    pretest: propose !== undefined,
  };
}

const MINUTE = 60_000;
const OCTETS_DE_L_ID = 10;

/**
 * Une réponse juste, sans mode, à `unite`, une minute après la dernière réponse du journal
 * (`horodatage(instant, 0)`), du même cours et du même appareil, d'`id`
 * `creerIdEvenement(instant, new Uint8Array(10))`. Un journal vide : `RangeError`.
 */
export function reponseDePlus(journal: readonly Evenement[], unite: string): Evenement {
  const derniere = journal.at(-1);
  if (derniere === undefined) throw new RangeError('Le journal est vide.');
  const instant = Date.parse(derniere.repondu_a) + MINUTE;
  return {
    id: creerIdEvenement(instant, new Uint8Array(OCTETS_DE_L_ID)),
    cours: COURS_INVENTE,
    unite,
    type: 'reponse',
    resultat: { juste: true },
    repondu_a: horodatage(instant, 0),
    appareil: derniere.appareil,
    v: 1,
  };
}

export interface OptionsDUneReponse {
  repetitions: number;
  maintenant: () => number;
  /** Appelé à chaque répétition, hors du chronomètre, avec ce qu'a rendu le recalcul. */
  surReponse?: (recalcul: RecalculDUneReponse) => void;
}

/**
 * La médiane, en millisecondes, de `repetitions` recalculs d'une réponse, chacun depuis `tenu` :
 * l'horloge se lit avant et après `recalculDUneReponse`, et seulement là.
 */
export function medianeDUneReponse(
  contexte: ContexteDeMesure,
  tenu: EtatTenu,
  reponse: Evenement,
  options: OptionsDUneReponse,
): number {
  const durees: number[] = [];
  for (let i = 0; i < options.repetitions; i++) {
    const depart = options.maintenant();
    const recalcul = recalculDUneReponse(contexte, tenu, reponse);
    durees.push(options.maintenant() - depart);
    options.surReponse?.(recalcul);
  }
  return mediane(durees);
}

export interface OptionsDeMesure {
  unites: number;
  graine: number;
  repetitions: number;
  maintenant: () => number;
  /** Appelé avec le journal inventé avant de le rejouer. */
  surJournal?: (journal: readonly Evenement[]) => void;
  /** Appelé à chaque répétition d'une réponse de plus, hors du chronomètre (voir `OptionsDUneReponse`). */
  surReponse?: (recalcul: RecalculDUneReponse) => void;
  /** Appelé à chaque répétition du rejeu complet, hors du chronomètre, avec ce qu'a rendu l'ordonnanceur. */
  surRejeu?: (algorithme: AlgorithmeMesure, etats: ReturnType<Ordonnanceur>) => void;
}

export interface MesureDeTaille {
  /** La médiane du rejeu complet du journal (M3-P7). */
  rejeu: Record<AlgorithmeMesure, number>;
  /** Une réponse de plus à la carte de la dernière réponse du journal. */
  vue: Record<AlgorithmeMesure, number>;
  /** Une réponse de plus à une carte jamais répondue, `uniteInventee(unites)` : l'ordre des clés se refait. */
  neuve: Record<AlgorithmeMesure, number>;
}

/** Un résultat par algorithme, dans l'ordre de `ALGORITHMES`. */
function parAlgorithme<T>(f: (algorithme: AlgorithmeMesure) => T): Record<AlgorithmeMesure, T> {
  return { leitner: f('leitner'), fsrs: f('fsrs'), 'par-chapitre': f('par-chapitre') };
}

/**
 * Pour un journal de `taille` réponses, par chaque algorithme : la médiane du rejeu complet, puis
 * celle d'une réponse de plus à une carte déjà vue et à une carte neuve. La copie tenue et le
 * contexte se préparent hors du chronomètre.
 */
export function mesurerLaTaille(taille: number, options: OptionsDeMesure): MesureDeTaille {
  const journal = journalInvente(taille, options.unites, options.graine);
  options.surJournal?.(journal);
  const derniere = journal.at(-1);
  if (derniere === undefined) throw new RangeError('Le journal est vide.');
  const contexte = contexteDeMesure(options.unites);
  const surVue = reponseDePlus(journal, derniere.unite);
  const surNeuve = reponseDePlus(journal, uniteInventee(options.unites));
  const rejeux = rejeuxDeMesure();
  const mesure = (algorithme: AlgorithmeMesure) => {
    const rejeu = rejeux[algorithme];
    const tenu = etatTenu(journal, rejeu);
    return {
      rejeu: medianeDuRejeu(
        rejeu.ordonnanceur,
        journal,
        options.repetitions,
        options.maintenant,
        (etats) => options.surRejeu?.(algorithme, etats),
      ),
      vue: medianeDUneReponse(contexte, tenu, surVue, options),
      neuve: medianeDUneReponse(contexte, tenu, surNeuve, options),
    };
  };
  const mesures = parAlgorithme(mesure);
  return {
    rejeu: parAlgorithme((algorithme) => mesures[algorithme].rejeu),
    vue: parAlgorithme((algorithme) => mesures[algorithme].vue),
    neuve: parAlgorithme((algorithme) => mesures[algorithme].neuve),
  };
}
