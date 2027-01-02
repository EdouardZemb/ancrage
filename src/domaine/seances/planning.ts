import * as z from 'zod';
import type { EtapeDePlanning, Palier, Planning } from '../contenu/modele.js';
import { copieDuPlanning } from '../contenu/planning.js';
import type { CoursServi } from '../cours/servi.js';
import type { Evenement } from '../journal/evenement.js';
import { ajouterJours, estDateIso, jourDe, joursEntre } from '../journal/temps.js';
import { journalSansDoublon } from '../progression/etat.js';
import { SEMAINE_MAX } from '../progression/reglages.js';

/*
 * Le planning d'un cours tel que le client le lit (A1-D9). Le serveur a déjà contrôlé la clé en
 * strict (`contenu/schemas.ts`, `analyse.ts`) : ici, un planning que ce client ne comprend pas vaut
 * « pas de planning », et tout est ouvert. L'ordre des étapes, la semaine 1 en tête et les modules
 * ne sont pas revérifiés.
 */

const etape = z.object({
  id: z.string().optional(),
  titre: z.string(),
  seance: z.string().refine(estDateIso).optional(),
  semaine: z.number().int().min(1).max(SEMAINE_MAX).optional(),
  genre: z.enum(['cours', 'revision']).default('cours'),
  modules: z.array(z.string()),
  objectifs: z.array(z.object({ id: z.string(), texte: z.string() })).optional(),
  palier: z.string().optional(),
});

const palier = z.object({
  id: z.string(),
  titre: z.string(),
  but: z.string(),
  examen: z
    .object({
      date: z.string().refine(estDateIso).optional(),
      semaine: z.number().int().min(1).max(SEMAINE_MAX).optional(),
      taille: z.number().int().min(1),
      barre: z.number(),
    })
    .optional(),
});

const lecture = z.object({
  etapes: z.array(etape).min(1),
  paliers: z.array(palier).optional(),
  decalage: z.boolean().optional(),
  effort: z.boolean().optional(),
});

/**
 * Le planning d'un cours tel que le client le lit : `undefined` s'il n'y en a pas, ou si ce client
 * ne le comprend pas (une étape ou un examen de palier sans date ni semaine, ou avec les deux, des formes mêlées, une
 * date ou une semaine invalide, un genre inconnu). Ne lève jamais.
 */
export function lirePlanning(lu: unknown): Planning | undefined {
  const planning = lecture.safeParse(lu);
  if (!planning.success) return undefined;
  const { etapes } = planning.data;
  // Sans identifiant, une étape ne se nomme pas au journal (LG7-D1).
  if (planning.data.effort === true && etapes.some(({ id }) => id === undefined)) return undefined;
  if (etapes.some((e) => (e.seance === undefined) === (e.semaine === undefined))) return undefined;
  // Stryker disable next-line EqualityOperator: compter les relatives au lieu des datées donne
  // `longueur - datees`, et « ni toutes ni aucune » est symétrique.
  const datees = etapes.filter((e) => e.seance !== undefined).length;
  if (datees !== 0 && datees !== etapes.length) return undefined;
  // Un examen de palier a la forme des étapes, et elle seule : sans elle, il n'aurait pas d'ouverture.
  const mal = ({ examen }: Palier): boolean =>
    examen !== undefined &&
    ((examen.date === undefined) !== (datees === 0) ||
      (examen.semaine === undefined) !== datees > 0);
  if (planning.data.paliers?.some(mal)) return undefined;
  return copieDuPlanning(planning.data);
}

/** Le planning du cours servi, ou `undefined` : sans planning, tout est ouvert. */
export function planningDuCours(cours: CoursServi): Planning | undefined {
  return lirePlanning(cours.planning);
}

/** Le jour du premier événement du journal, jamais après `aujourdhui` ; sinon `aujourdhui` (A1-D5). */
export function departDuPlanning(evenements: readonly Evenement[], aujourdhui: string): string {
  const premier = journalSansDoublon(evenements)[0];
  if (premier === undefined) return aujourdhui;
  // Le plus petit des deux jours : des dates `AAAA-MM-JJ` se comparent comme des chaînes.
  return [jourDe(premier.repondu_a), aujourdhui].sort()[0] ?? aujourdhui;
}

/**
 * Le jour où l'étape s'ouvre (A1-D4, A1-D5). Une étape sans `seance` ni `semaine`, que le type
 * permet mais que ni le serveur ni `lirePlanning` ne laissent passer, s'ouvre au départ.
 */
export function ouvertureDe(etape: EtapeDePlanning, depart: string): string {
  return jourDOuverture(etape.seance, etape.semaine, depart);
}

/** Le jour d'une date écrite, ou d'une semaine comptée depuis le départ ; sans l'une ni l'autre, lui. */
export function jourDOuverture(
  date: string | undefined,
  semaine: number | undefined,
  depart: string,
): string {
  return date ?? ajouterJours(depart, 7 * ((semaine ?? 1) - 1));
}

/** Les modules cités par le planning qu'aucune étape ouverte ne cite (A1-D6). */
export function modulesFermes(
  planning: Planning,
  depart: string,
  aujourdhui: string,
): ReadonlySet<string> {
  const ouverts = new Set<string>();
  const cites = new Set<string>();
  for (const etape of planning.etapes) {
    const ouverte = ouvertureDe(etape, depart) <= aujourdhui;
    for (const module of etape.modules) {
      cites.add(module);
      if (ouverte) ouverts.add(module);
    }
  }
  return new Set([...cites].filter((module) => !ouverts.has(module)));
}

/** Un groupe d'une liste rangée par étape : son étape, ou aucune pour ce qu'aucune ne cite. */
export interface GroupeDEtape<T> {
  /** L'étape même du planning : deux listes rangées par lui la reconnaissent (U2-D6). */
  etape?: EtapeDePlanning;
  /** L'étape est ouverte ce jour-là ; le reste, sans étape, l'est toujours. */
  ouverte: boolean;
  elements: T[];
}

/**
 * Une liste (des chapitres, des schémas) rangée par étape du planning, dans l'ordre des étapes : un
 * élément va à la première étape qui le cite, et ce qu'aucune ne cite forme un dernier groupe sans
 * étape. Dans un groupe, la liste garde son ordre. Un groupe vide ne se rend pas (U1, partie D).
 */
export function parEtape<T extends { id: string }>(
  planning: Planning,
  depart: string,
  aujourdhui: string,
  elements: readonly T[],
): GroupeDEtape<T>[] {
  const ranges = new Set<string>();
  const groupes: GroupeDEtape<T>[] = planning.etapes.map((etape) => {
    const siens = elements.filter(({ id }) => etape.modules.includes(id) && !ranges.has(id));
    for (const { id } of siens) ranges.add(id);
    return {
      etape,
      ouverte: ouvertureDe(etape, depart) <= aujourdhui,
      elements: siens,
    };
  });
  const reste = elements.filter(({ id }) => !ranges.has(id));
  return [...groupes, { ouverte: true, elements: reste }].filter(
    (groupe) => groupe.elements.length > 0,
  );
}

/**
 * `parEtape`, ou `undefined` sans planning, ou quand aucune étape ne cite un élément de la liste : elle
 * garde alors son rangement d'avant (U1, partie D).
 */
export function rangementParEtape<T extends { id: string }>(
  planning: Planning | undefined,
  depart: string,
  aujourdhui: string,
  elements: readonly T[],
): GroupeDEtape<T>[] | undefined {
  if (planning === undefined) return undefined;
  const groupes = parEtape(planning, depart, aujourdhui, elements);
  return groupes.some((groupe) => groupe.etape !== undefined) ? groupes : undefined;
}

/**
 * Le groupe de la dernière étape ouverte de la liste, s'il y en a une : celui de l'étape en cours,
 * ou, quand elle ne cite rien de la liste, celui de la dernière étape ouverte qui en cite (U2-D6).
 */
export function groupeEnCours<T>(groupes: readonly GroupeDEtape<T>[]): GroupeDEtape<T> | undefined {
  return groupes.filter((groupe) => groupe.etape !== undefined && groupe.ouverte).at(-1);
}

/** Le premier élément de la dernière étape ouverte de la liste, s'il y en a une. */
export function premierDeLEtapeEnCours<T>(groupes: readonly GroupeDEtape<T>[]): T | undefined {
  return groupeEnCours(groupes)?.elements[0];
}

/** Les jours qui restent avant l'examen ; `undefined` sans examen ou après lui (A1-D8). */
export function joursAvantExamen(
  examen: string | undefined,
  aujourdhui: string,
): number | undefined {
  if (examen === undefined) return undefined;
  const jours = joursEntre(aujourdhui, examen);
  return jours >= 0 ? jours : undefined;
}
