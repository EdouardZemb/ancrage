import { ajouterJours } from '../journal/temps.js';
import { NIVEAUX_HAUTS, type NiveauHaut } from '../niveaux.js';
import type { EtatUnite } from './etat.js';

/*
 * Le cran d'une notion (ADR-0020, N3-D4 à N3-D8), dérivé du journal comme sa mémoire. Une notion dont
 * la carte porte des questions monte de sa définition (`retenir`) à ses niveaux hauts, un cran à la
 * fois, et n'a qu'une échéance. Leitner et FSRS passent par la même fonction, `apresReponse` : ils
 * n'y apportent que leur mémoire.
 */

/** Le cran d'une notion : sa définition, ou l'un des niveaux hauts que son cours lui écrit. */
export type Cran = 'retenir' | NiveauHaut;

export interface EtatDeNotion {
  /** Le cran dont la question se pose. */
  niveau: Cran;
  /** La question du dernier cran a été réussie, et rien n'a fait redescendre depuis. */
  reussi: boolean;
  /** Les réponses déjà données à chaque niveau haut : elles font alterner ses questions. */
  poses: Readonly<Record<NiveauHaut, number>>;
}

/** Les niveaux hauts d'une unité, du plus bas au plus haut ; aucun pour une unité sans question. */
export type CransDe = (unite: string) => readonly NiveauHaut[];

/** Un cours sans question : aucune notion n'a de cran, l'état reste celui d'avant l'ADR-0020. */
export const SANS_CRAN: CransDe = () => [];

/** La boîte à partir de laquelle une notion est solide : la mémoire la tient au moins huit jours. */
export const BOITE_SOLIDE = 4;

/** Le plus long délai entre deux rendez-vous tant qu'une question attend, en jours. */
const JOURS_ENTRE_DEUX_CRANS = 21;

const NOTION_NEUVE: EtatDeNotion = {
  niveau: 'retenir',
  reussi: false,
  poses: { discerner: 0, expliquer: 0, transferer: 0 },
};

/** Le rang d'un cran ; `retenir`, qui n'est pas un niveau haut, vient avant tous. */
const rangDe = (cran: Cran): number => (NIVEAUX_HAUTS as readonly Cran[]).indexOf(cran);

/** Une réponse, telle que le rejeu la lit. */
export interface ReponseRejouee {
  /** Le jour que le rejeu retient. */
  jour: string;
  juste: boolean;
  /** Absent pour une définition. */
  niveau: NiveauHaut | undefined;
  /** La réponse d'avant de l'unité vient d'un jour précédent. */
  autreJour: boolean;
  /** Une série de notes tirées (MU2-D7) : manquée, elle ne revient pas avant le lendemain. */
  serie?: boolean;
}

/** Les niveaux hauts des `questions` d'une carte, du plus bas au plus haut, chacun une fois. */
export function cransDesQuestions(
  questions: readonly { niveau: NiveauHaut }[],
): readonly NiveauHaut[] {
  return NIVEAUX_HAUTS.filter((niveau) => questions.some((question) => question.niveau === niveau));
}

/**
 * La question à poser au cran de la notion, sans dépasser `auPlus`, le cran où la séance l'a trouvée :
 * montée depuis, elle attend son rendez-vous suivant. Celles d'un même niveau alternent (N3-D8).
 */
export function questionDuCran<Q extends { niveau: NiveauHaut }>(
  notion: EtatDeNotion,
  questions: readonly Q[],
  auPlus: Cran = notion.niveau,
): Q | undefined {
  const { poses } = notion;
  // Stryker disable next-line EqualityOperator: équivalent, à rang égal les deux crans sont le même
  const niveau = rangDe(auPlus) < rangDe(notion.niveau) ? auPlus : notion.niveau;
  // Stryker disable next-line ConditionalExpression,StringLiteral: équivalent, aucune question n'est de ce niveau, et la liste vide rend `undefined` : la garde ne sert que le typage
  if (niveau === 'retenir') return undefined;
  const siennes = questions.filter((question) => question.niveau === niveau);
  return siennes[poses[niveau] % siennes.length];
}

/** Le verdict d'une réponse en points (N3-D11) : juste à partir de deux tiers, sans arrondi. */
export function assezDePoints(coches: number, total: number): boolean {
  return coches * 3 >= total * 2;
}

/** Le cran de chacune de ces unités, pour celles qui en ont un ; `retenir` avant toute réponse. */
export function cransDesNotions(
  unites: readonly { id: string; questions?: unknown }[],
  etats: ReadonlyMap<string, EtatUnite>,
): Readonly<Record<string, Cran>> {
  return Object.fromEntries(
    unites
      .filter(({ questions }) => questions !== undefined)
      .map(({ id }) => [id, etats.get(id)?.notion?.niveau ?? NOTION_NEUVE.niveau]),
  );
}

/** Le nombre de notions plus hautes qu'aux crans `avant` (N3-D13). */
export function notionsMontees(
  avant: Readonly<Record<string, Cran>>,
  etats: ReadonlyMap<string, EtatUnite>,
): number {
  return Object.entries(avant).filter(
    ([id, cran]) => rangDe(etats.get(id)?.notion?.niveau ?? cran) > rangDe(cran),
  ).length;
}

/** Descendre (N3-D6) : au plus haut cran sous le niveau manqué, ou plus bas si la notion y est déjà. */
function cranApresUneFaute(
  cran: Cran,
  manque: NiveauHaut | undefined,
  crans: readonly NiveauHaut[],
): Cran {
  // Stryker disable next-line ConditionalExpression: équivalent, aucun cran n'est sous un niveau absent (rang -1) : la garde ne sert que le typage
  if (manque === undefined) return 'retenir';
  const dessous = crans.filter((c) => rangDe(c) < rangDe(manque) && rangDe(c) <= rangDe(cran));
  return dessous.at(-1) ?? 'retenir';
}

function notionApres(
  avant: EtatUnite,
  { jour, juste, niveau, autreJour }: ReponseRejouee,
  boite: number,
  crans: readonly NiveauHaut[],
): EtatDeNotion {
  const notion = avant.notion ?? NOTION_NEUVE;
  const poses =
    niveau === undefined ? notion.poses : { ...notion.poses, [niveau]: notion.poses[niveau] + 1 };
  if (!juste) {
    const cran = cranApresUneFaute(notion.niveau, niveau, crans);
    return { niveau: cran, reussi: notion.reussi && cran === notion.niveau, poses };
  }
  const monte =
    (niveau ?? 'retenir') === notion.niveau &&
    // Stryker disable next-line ConditionalExpression: équivalent, `null <= jour` est faux : la condition ne sert que le typage
    avant.echeance !== null &&
    avant.echeance <= jour &&
    autreJour &&
    boite >= BOITE_SOLIDE;
  if (!monte) return { ...notion, poses };
  const suivant = crans.find((cran) => rangDe(cran) > rangDe(notion.niveau));
  return suivant === undefined
    ? { niveau: notion.niveau, reussi: true, poses }
    : { niveau: suivant, reussi: false, poses };
}

/** Trois semaines au plus (N3-D5), et jamais plus tard qu'un rendez-vous encore à venir. */
function echeanceBornee(echeance: string, avant: EtatUnite, jour: string): string {
  const bornes = [echeance, ajouterJours(jour, JOURS_ENTRE_DEUX_CRANS)];
  if (
    // Stryker disable next-line ConditionalExpression: équivalent, `null > jour` est faux : la condition ne sert que le typage
    avant.echeance !== null &&
    avant.echeance > jour
  ) {
    bornes.push(avant.echeance);
  }
  return bornes.sort()[0];
}

/**
 * L'état d'une unité après une réponse. `memoire` fait avancer celle de l'algorithme, et n'est pas
 * appelée pour une faute à un niveau haut : la mémoire, la boîte et le compte de fautes n'en bougent
 * pas, la notion revient le lendemain, et une notion jamais répondue reste neuve (N3-D6). Cela vaut
 * aussi pour une unité sans `crans`, dont le cours a retiré les questions (N3-D7) : elle n'a alors
 * ni cran, ni borne, et son état n'a pas de `notion`.
 */
export function apresReponse(
  avant: EtatUnite,
  reponse: ReponseRejouee,
  crans: readonly NiveauHaut[],
  memoire: () => { boite: number; echeance: string },
): EtatUnite {
  const { jour, juste, niveau, serie } = reponse;
  if (niveau !== undefined && !juste) {
    const { boite, justes, fausses } = avant;
    const echeance = avant.echeance === null ? null : ajouterJours(jour, 1);
    const etat = { boite, echeance, justes, fausses };
    return crans.length === 0
      ? etat
      : { ...etat, notion: notionApres(avant, reponse, boite, crans) };
  }
  const apres = memoire();
  const { boite } = apres;
  // Une série manquée passe par la mémoire comme une faute, mais attend le lendemain (MU2-D7).
  const echeance = serie === true && !juste ? ajouterJours(jour, 1) : apres.echeance;
  const etat = {
    boite,
    echeance,
    justes: avant.justes + (juste ? 1 : 0),
    fausses: avant.fausses + (juste ? 0 : 1),
  };
  if (crans.length === 0) return etat;
  const notion = notionApres(avant, reponse, boite, crans);
  if (notion.reussi || !juste) return { ...etat, notion };
  return { ...etat, echeance: echeanceBornee(echeance, avant, jour), notion };
}
