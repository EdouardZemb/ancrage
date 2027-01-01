import { estTiree, type UniteDeCarte } from '../cartes/unites.js';
import type { QuestionDeCarte } from '../contenu/modele.js';
import { type EtatUnite, etatDe } from '../progression/etat.js';

/*
 * La descente (lot N2) : après une carte manquée, la personne révise des notions que cette carte
 * emploie, puis remonte. Le domaine tient le chemin ; l'écran range chaque réponse au journal comme
 * une réponse ordinaire (N2-D6), et l'appelant met à jour sa file (N2-D7). Ni horloge ni hasard ici.
 */

/** Les notions proposées à une halte, au plus (N2-D2). */
export const NOTIONS_PAR_HALTE = 3;

/** Les crans sous la carte de départ, au plus (N2-D5). */
export const CRANS = 2;

/** Une carte manquée où l'on s'arrête, et les notions qu'il reste à y proposer. */
export interface Halte {
  unite: UniteDeCarte;
  /** La question d'un niveau haut qui a été manquée (N3-D12) ; absente pour une définition. */
  haute?: QuestionDeCarte;
  notions: readonly UniteDeCarte[];
}

export interface Descente {
  /** La carte de départ, puis une halte par cran descendu : la dernière est celle où l'on est. */
  haltes: readonly Halte[];
  /** La notion posée, `null` à la halte. */
  question: UniteDeCarte | null;
  /** Les notions répondues depuis le départ. */
  repondues: readonly string[];
}

/**
 * Les unités directes des cartes qu'une carte emploie, lues sans rigueur (N2-D1) : le client reçoit la
 * clé telle quelle. Un double, un lien qui ne désigne aucune carte et la carte elle-même n'y sont pas.
 */
export function notionsEmployees(
  unite: UniteDeCarte,
  unites: readonly UniteDeCarte[],
): UniteDeCarte[] {
  const { emploie } = unite as { emploie?: unknown };
  // Stryker disable next-line ArrayDeclaration: un texte de plus ne désigne aucune carte (équivalent).
  const liens: unknown[] = Array.isArray(emploie) ? [...new Set(emploie)] : [];
  return (
    liens
      .filter((id) => id !== unite.carte)
      // Une carte tirée ne se pose qu'en série (MU2-D8) : la descente ne la pose pas en texte.
      .flatMap((id) => unites.filter((u) => u.sens === 'direct' && u.id === id && !estTiree(u)))
  );
}

/**
 * Les notions que propose une carte manquée (N2-D2) : les unités directes des cartes qu'elle emploie,
 * sans elle-même ni les `exclues`, les moins solides d'abord, une jamais vue (boîte 0) avant toutes.
 * À solidité égale, l'ordre des liens reste : le tri est stable.
 */
export function notionsSupposees(
  unite: UniteDeCarte,
  unites: readonly UniteDeCarte[],
  etats: ReadonlyMap<string, EtatUnite>,
  exclues: ReadonlySet<string>,
): UniteDeCarte[] {
  return notionsEmployees(unite, unites)
    .filter(({ id }) => !exclues.has(id))
    .sort((a, b) => etatDe(etats, a.id).boite - etatDe(etats, b.id).boite)
    .slice(0, NOTIONS_PAR_HALTE);
}

/**
 * La descente d'une carte manquée ; `null` si rien n'est à proposer : la séance continue (N2-D3).
 * Manquée à un niveau haut, elle propose les notions de sa question, à défaut les siennes (N3-D12).
 */
export function ouvrirLaDescente(
  depart: UniteDeCarte,
  unites: readonly UniteDeCarte[],
  etats: ReadonlyMap<string, EtatUnite>,
  exclues: ReadonlySet<string>,
  haute?: QuestionDeCarte,
): Descente | null {
  const de = (emploie: string[] | undefined) =>
    notionsSupposees({ ...depart, emploie }, unites, etats, exclues);
  const deLaQuestion = de(haute?.emploie);
  const notions = deLaQuestion.length > 0 ? deLaQuestion : de(depart.emploie);
  if (notions.length === 0) return null;
  const halte = { unite: depart, notions, ...(haute === undefined ? {} : { haute }) };
  return { haltes: [halte], question: null, repondues: [] };
}

/** Pose une notion de la halte. */
export function poserLaNotion(descente: Descente, notion: UniteDeCarte): Descente {
  return { ...descente, question: notion };
}

/**
 * Après la réponse à la notion posée (N2-D5) : elle quitte toutes les listes. Manquée, elle devient
 * une halte s'il reste un cran et une notion à lui proposer ; sinon, on revient à la halte d'où l'on
 * venait. Sans notion posée, rien ne change.
 */
export function apresLaNotion(
  descente: Descente,
  juste: boolean,
  unites: readonly UniteDeCarte[],
  etats: ReadonlyMap<string, EtatUnite>,
  exclues: ReadonlySet<string>,
): Descente {
  const { question } = descente;
  if (question === null) return descente;
  const repondues = [...descente.repondues, question.id];
  const haltes: Halte[] = descente.haltes.map((halte) => ({
    ...halte,
    notions: halte.notions.filter(({ id }) => id !== question.id),
  }));
  if (!juste && haltes.length < CRANS) {
    const vues = new Set([...exclues, ...repondues, ...haltes.map(({ unite }) => unite.carte)]);
    const notions = notionsSupposees(question, unites, etats, vues);
    if (notions.length > 0) haltes.push({ unite: question, notions });
  }
  return { haltes, question: null, repondues };
}

/** Remonte d'un cran ; `null` depuis la carte de départ : la séance reprend (N2-D4). */
export function remonter(descente: Descente): Descente | null {
  const haltes = descente.haltes.slice(0, -1);
  return haltes.length === 0 ? null : { ...descente, haltes, question: null };
}

/** Revient à la carte de départ, d'où que l'on soit, sans rien juger (N2-D5). */
export function revenirAuDepart(descente: Descente): Descente {
  return { ...descente, haltes: descente.haltes.slice(0, 1), question: null };
}
