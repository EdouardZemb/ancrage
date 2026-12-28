import type { ReglagesLeitner, ReglagesMemoire } from '../contenu/modele.js';
import type { Evenement } from '../journal/evenement.js';
import { type EtatUnite, etatsDesUnites } from './etat.js';
import { etatsFsrs, type MemoireFsrs, memoiresFsrs, type ReglagesFsrs } from './fsrs.js';
import type { CransDe } from './niveaux.js';

/*
 * Le choix de l'algorithme de mémoire d'un cours (ADR-0012) : le manifeste dit, par `memoire`, si
 * l'état de chaque unité se dérive du journal par la méthode de Leitner (`etat.ts`) ou par FSRS
 * (`fsrs.ts`). Les deux rendent le même `EtatUnite` : ce que lit l'application ne change pas.
 * Sans `memoire`, c'est Leitner, comme avant.
 */

/** Rejoue le journal et rend l'état de chaque unité qui a reçu une réponse. */
export type Ordonnanceur = (evenements: readonly Evenement[]) => ReadonlyMap<string, EtatUnite>;

/** Rejoue le journal et rend ce que la mémoire garde de chaque unité qu'elle a reçue (M25-D6). */
export type Memoires = (evenements: readonly Evenement[]) => ReadonlyMap<string, MemoireFsrs>;

/** Les réglages d'où se tire l'ordonnanceur d'un cours (M3-P3). */
export interface ReglagesDOrdonnanceur {
  leitner: ReglagesLeitner;
  memoire?: ReglagesMemoire;
  chapitreDe?: (unite: string) => string | undefined;
  /** Les niveaux hauts de chaque unité (ADR-0020) ; sans lui, aucune unité n'a de cran. */
  cransDe?: CransDe;
}

/** Ce que le rejeu par unité lit d'un cours (M11) : son ordonnanceur, et la part de chaque unité. */
export interface Rejeu {
  ordonnanceur: Ordonnanceur;
  /**
   * La part d'une unité dans l'ordre des clés que rend `ordonnanceur` : quand il scinde le journal
   * (`par-chapitre` avec `chapitreDe`), 0 pour une unité en FSRS et 1 pour une unité en Leitner ;
   * sinon 0 pour toutes. Dans une part, les unités viennent dans l'ordre de leur première réponse.
   */
  part: (unite: string) => 0 | 1;
}

/**
 * L'ordonnanceur du cours, d'après son `memoire` (M3-P3) :
 * - sans `memoire`, ou en `leitner` : Leitner pour tout le cours ;
 * - en `fsrs` : FSRS pour tout le cours, à sa rétention, avec ses poids et le plafond de son examen ;
 * - en `par-chapitre` : FSRS pour les unités dont `chapitreDe` rend un chapitre de `chapitres`,
 *   Leitner pour toutes les autres (sans `chapitreDe`, pour toutes). Le journal se scinde par
 *   unité, chaque part est rejouée par son algorithme, et les deux cartes d'états se réunissent :
 *   aucune unité n'a deux états.
 */
export function ordonnanceurDe(reglages: ReglagesDOrdonnanceur): Ordonnanceur {
  const { leitner, memoire, chapitreDe, cransDe } = reglages;
  if (memoire?.algorithme === 'fsrs') {
    const fsrs = reglagesFsrs(memoire);
    return (evenements) => etatsFsrs(evenements, fsrs, cransDe);
  }
  if (memoire?.algorithme === 'par-chapitre' && chapitreDe !== undefined) {
    const fsrs = reglagesFsrs(memoire);
    const enFsrs = uniteEnFsrs(memoire, chapitreDe);
    return (evenements) =>
      new Map([
        ...etatsFsrs(
          evenements.filter((evenement) => enFsrs(evenement.unite)),
          fsrs,
          cransDe,
        ),
        ...etatsDesUnites(
          evenements.filter((evenement) => !enFsrs(evenement.unite)),
          leitner,
          cransDe,
        ),
      ]);
  }
  return (evenements) => etatsDesUnites(evenements, leitner, cransDe);
}

/**
 * Les mémoires d'un cours tout en FSRS (M25-D6) ; `undefined` pour tout autre cours. En boîtes, une
 * unité n'a pas de stabilité à comparer, et un cours `par-chapitre` garde un seul ordre pour toutes
 * ses unités, chapitres en FSRS compris.
 */
export function memoiresDe({
  memoire,
}: Pick<ReglagesDOrdonnanceur, 'memoire'>): Memoires | undefined {
  if (memoire?.algorithme !== 'fsrs') return undefined;
  const fsrs = reglagesFsrs(memoire);
  return (evenements) => memoiresFsrs(evenements, fsrs);
}

/** L'unité suit FSRS : son chapitre est l'un des `chapitres` du manifeste (`par-chapitre`). */
function uniteEnFsrs(
  memoire: ReglagesMemoire,
  chapitreDe: (unite: string) => string | undefined,
): (unite: string) => boolean {
  // Une unité sans chapitre cherche `undefined`, qu'aucun manifeste ne porte : elle reste en Leitner.
  const chapitres = new Set<string | undefined>(memoire.chapitres);
  return (unite) => chapitres.has(chapitreDe(unite));
}

/**
 * Le rejeu d'un cours (M11) : son ordonnanceur, et la part de chaque unité dans l'ordre de ses
 * clés. `part` et `ordonnanceurDe` tirent d'une seule fonction le fait qu'une unité suit FSRS.
 */
export function rejeuDe(reglages: ReglagesDOrdonnanceur): Rejeu {
  const { memoire, chapitreDe } = reglages;
  const scinde = memoire?.algorithme === 'par-chapitre' && chapitreDe !== undefined;
  const enFsrs = scinde ? uniteEnFsrs(memoire, chapitreDe) : undefined;
  return {
    ordonnanceur: ordonnanceurDe(reglages),
    part: (unite) => (enFsrs === undefined || enFsrs(unite) ? 0 : 1),
  };
}

/** Ce que FSRS lit du manifeste : la rétention, les poids et l'examen s'ils y sont. */
function reglagesFsrs(memoire: ReglagesMemoire): ReglagesFsrs {
  return {
    retention: memoire.retention,
    parametres: memoire.parametres,
    examen: memoire.examen,
  };
}
