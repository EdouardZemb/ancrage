import type { PontServi } from '../cours/ponts-servis.js';
import type { Evenement } from '../journal/evenement.js';
import { ajouterJours, jourDe } from '../journal/temps.js';
import { type EtatUnite, estDue, etatDe, journalSansDoublon } from '../progression/etat.js';
import { BOITE_SOLIDE } from '../progression/niveaux.js';

/*
 * Les ponts du jour (ADR-0028) : ceux qui sont dus, et le nouveau qui peut se proposer. Ni horloge ni
 * stockage ici : les journaux des cours et le compte des reports sont des paramètres.
 */

/** Les ponts neufs en `JOURS_DU_PLAFOND` jours, au plus, tous cours confondus (P2-D6). */
const NEUFS_AU_PLUS = 2;
const JOURS_DU_PLAFOND = 7;

/** À partir de ce nombre de reports, un pont passe derrière les autres (P2-D6). */
const REPORTS_AVANT_RECUL = 3;

/** Ce que l'appareil sait d'un cours : son journal, et l'état de ses unités que celui-ci donne. */
export interface AvanceeDuCours {
  evenements: readonly Evenement[];
  etats: ReadonlyMap<string, EtatUnite>;
}

/** L'avancée de chaque cours de l'appareil, par identifiant. */
export type Avancees = ReadonlyMap<string, AvanceeDuCours>;

/** L'état d'une unité d'un cours ; neuf si l'appareil n'a pas ce cours. */
const etatAuCours = (avancees: Avancees, cours: string, unite: string): EtatUnite =>
  etatDe(avancees.get(cours)?.etats ?? new Map(), unite);

/** L'état d'un pont, lu au journal de son cours d'attache ; neuf sans réponse. */
export function etatDuPont({ id, notions }: PontServi, avancees: Avancees): EtatUnite {
  return etatAuCours(avancees, notions[0].cours.id, id);
}

/** Les ponts déjà répondus dont l'échéance est atteinte, dans l'ordre reçu. */
export function pontsDus(
  ponts: readonly PontServi[],
  avancees: Avancees,
  aujourdhui: string,
): PontServi[] {
  return ponts.filter((pont) => estDue(etatDuPont(pont, avancees), aujourdhui));
}

/**
 * Une notion est solide à la règle des niveaux (P2-D5). L'identifiant d'une carte est celui de son sens
 * direct : dans un cours de langue, sa compréhension.
 */
const estSolide = ({ cours, carte }: PontServi['notions'][number], avancees: Avancees): boolean =>
  etatAuCours(avancees, cours.id, carte.id).boite >= BOITE_SOLIDE;

/** Le jour de la première réponse à un pont ; `undefined` s'il n'en a aucune. */
function premierJour({ id, notions }: PontServi, avancees: Avancees): string | undefined {
  // Stryker disable next-line ArrayDeclaration: équivalent, aucune unité ne porte l'identifiant d'un pont
  const evenements = avancees.get(notions[0].cours.id)?.evenements ?? [];
  const premiere = journalSansDoublon(evenements).find(({ unite }) => unite === id);
  return premiere && jourDe(premiere.repondu_a);
}

/**
 * Le pont neuf à proposer : le premier, jamais répondu, dont les deux notions sont solides. Ceux que la
 * personne a remis au moins trois fois (`reports`, par identifiant) passent après les autres. Aucun si
 * deux ponts ont commencé dans les sept jours qui finissent `aujourdhui`.
 */
export function pontNeuf(
  ponts: readonly PontServi[],
  avancees: Avancees,
  aujourdhui: string,
  reports: ReadonlyMap<string, number>,
): PontServi | undefined {
  const depuis = ajouterJours(aujourdhui, 1 - JOURS_DU_PLAFOND);
  const debuts = new Map(ponts.map((pont) => [pont.id, premierJour(pont, avancees)]));
  // Des dates `AAAA-MM-JJ` se classent comme des chaînes.
  const recents = [...debuts.values()].filter((jour = '') => jour >= depuis);
  if (recents.length >= NEUFS_AU_PLUS) return undefined;
  const ouverts = ponts.filter(
    ({ id, notions }) =>
      debuts.get(id) === undefined && notions.every((notion) => estSolide(notion, avancees)),
  );
  const recule = ({ id }: PontServi) => (reports.get(id) ?? 0) >= REPORTS_AVANT_RECUL;
  return ouverts.find((pont) => !recule(pont)) ?? ouverts[0];
}

/** Une notion liée à une carte : l'autre côté d'un de ses ponts (P2-D9). */
export interface NotionLiee {
  pont: string;
  notion: PontServi['notions'][number];
  /** Aucune réponse à cette notion, dans ce que l'appareil en sait. */
  jamaisVue: boolean;
}

/** Les notions que les ponts lient à la `carte`, dans l'ordre reçu. */
export function notionsLiees(
  ponts: readonly PontServi[],
  carte: string,
  avancees: Avancees,
): NotionLiee[] {
  return ponts.flatMap(({ id, notions: [premiere, seconde] }) => {
    const autre =
      premiere.carte.id === carte ? seconde : seconde.carte.id === carte ? premiere : undefined;
    if (autre === undefined) return [];
    const { boite } = etatAuCours(avancees, autre.cours.id, autre.carte.id);
    return [{ pont: id, notion: autre, jamaisVue: boite === 0 }];
  });
}
