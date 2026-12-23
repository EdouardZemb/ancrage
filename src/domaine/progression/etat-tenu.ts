import {
  comparerPositions,
  type Evenement,
  horsDesRevisions,
  type PositionDansLeJournal,
  placerDansLeJournal,
  rangerLeJournal,
} from '../journal/evenement.js';
import type { EtatUnite } from './etat.js';
import type { Rejeu } from './ordonnanceur.js';
import { type EtatDeRebelle, fautesDuJournal } from './rebelles.js';

/*
 * La copie tenue de ce que le journal donne (M11, ADR-0004, invariant 5) : le journal rangé, les
 * réponses de chaque unité, leur état et leurs fautes. Ce n'est qu'un cache dérivé, refait en
 * entier par `etatTenu` (au lancement, au changement de cours, de personne ou de réglages) et mis à
 * jour unité par unité par `apresNouveaux`. Elle égale toujours le rejeu complet du même journal,
 * l'ordre des clés compris ; rien n'y est qui ne se recalcule. Aucune fonction ne modifie la copie
 * qu'elle reçoit.
 */

export interface EtatTenu {
  /** Le rejeu qui l'a calculée : un autre rejeu la fait refaire (`pourLeRejeu`). */
  readonly rejeu: Rejeu;
  /** Le journal rangé, pré-tests et examens compris. */
  readonly journal: readonly Evenement[];
  /** Les `id` du journal. */
  readonly ids: ReadonlySet<string>;
  /** Les réponses de chaque unité, hors pré-test, chaque liste un journal rangé ; ni examen, ni unité sans réponse. */
  readonly parUnite: ReadonlyMap<string, readonly Evenement[]>;
  /** Ce que rend `rejeu.ordonnanceur(journal)`. */
  readonly etats: ReadonlyMap<string, EtatUnite>;
  /** Ce que rend `fautesDuJournal(journal)`. */
  readonly fautes: ReadonlyMap<string, EtatDeRebelle>;
}

export interface ApresNouveaux {
  tenu: EtatTenu;
  /** Les unités dont l'état et les fautes ont été rejoués, et elles seules. */
  recalculees: ReadonlySet<string>;
}

/** Une réponse que le rejeu d'une unité lit : ni examen, ni pré-test, ni réponse anticipée. */
const estUneRevision = (evenement: Evenement): boolean =>
  evenement.type === 'reponse' && !horsDesRevisions(evenement);

/** Le rejeu complet (M11-C2) : au lancement, au changement de cours, de personne ou de réglages. */
export function etatTenu(evenements: readonly Evenement[], rejeu: Rejeu): EtatTenu {
  const journal = rangerLeJournal(evenements);
  const brutes = new Map<string, Evenement[]>();
  for (const evenement of journal) {
    if (!estUneRevision(evenement)) continue;
    const liste = brutes.get(evenement.unite);
    if (liste === undefined) brutes.set(evenement.unite, [evenement]);
    else liste.push(evenement);
  }
  const parUnite = new Map<string, readonly Evenement[]>();
  for (const [unite, liste] of brutes) parUnite.set(unite, rangerLeJournal(liste));
  return {
    rejeu,
    journal,
    ids: new Set(journal.map((evenement) => evenement.id)),
    parUnite,
    etats: rejeu.ordonnanceur(journal),
    fautes: fautesDuJournal(journal),
  };
}

/** La position (instant et `id`) de la première réponse d'une unité. */
function premiere(reponses: readonly Evenement[]): PositionDansLeJournal {
  return { instant: Date.parse(reponses[0].repondu_a), id: reponses[0].id };
}

/** Les clés de `carte`, remises dans l'ordre du rejeu complet (M11-D5) : `rang` puis la première réponse. */
function remettreEnOrdre<T>(
  carte: ReadonlyMap<string, T>,
  parUnite: ReadonlyMap<string, readonly Evenement[]>,
  rang: (unite: string) => number,
): Map<string, T> {
  const unites = [...carte.keys()].map((unite) => ({
    unite,
    rang: rang(unite),
    ...premiere(parUnite.get(unite) as readonly Evenement[]),
  }));
  unites.sort((a, b) => a.rang - b.rang || comparerPositions(a, b));
  return new Map(unites.map(({ unite }) => [unite, carte.get(unite) as T]));
}

/** La copie, augmentée de ce qui arrive : une réponse, un examen remis, ce qu'une synchronisation relit. */
export function apresNouveaux(tenu: EtatTenu, nouveaux: readonly Evenement[]): ApresNouveaux {
  const inconnus: Evenement[] = [];
  const ids = new Set(tenu.ids);
  for (const evenement of nouveaux) {
    if (ids.has(evenement.id)) continue;
    ids.add(evenement.id);
    inconnus.push(evenement);
  }
  if (inconnus.length === 0) return { tenu, recalculees: new Set() };

  const journal = placerDansLeJournal(tenu.journal, inconnus);
  const touchees = new Map<string, Evenement[]>();
  for (const evenement of inconnus) {
    if (!estUneRevision(evenement)) continue;
    const recues = touchees.get(evenement.unite);
    if (recues === undefined) touchees.set(evenement.unite, [evenement]);
    else recues.push(evenement);
  }
  if (touchees.size === 0) {
    return { tenu: { ...tenu, journal, ids }, recalculees: new Set() };
  }

  const parUnite = new Map(tenu.parUnite);
  const etats = new Map(tenu.etats);
  const fautes = new Map(tenu.fautes);
  let ordreChange = false;
  for (const [unite, recues] of touchees) {
    const avant = tenu.parUnite.get(unite);
    const liste = placerDansLeJournal(avant ?? rangerLeJournal([]), recues);
    parUnite.set(unite, liste);
    // Un contrat que l'outillage lit déjà : l'état d'une unité ne dépend que de ses réponses.
    etats.set(unite, tenu.rejeu.ordonnanceur(liste).get(unite) as EtatUnite);
    fautes.set(unite, fautesDuJournal(liste).get(unite) as EtatDeRebelle);
    if (avant === undefined || avant[0].id !== liste[0].id) ordreChange = true;
  }
  const recalculees = new Set(touchees.keys());
  if (!ordreChange)
    return { tenu: { ...tenu, journal, ids, parUnite, etats, fautes }, recalculees };
  return {
    tenu: {
      ...tenu,
      journal,
      ids,
      parUnite,
      etats: remettreEnOrdre(etats, parUnite, tenu.rejeu.part),
      // Stryker disable next-line ArrowFunction: équivalent, un rang `undefined` partout donne `NaN`, qui laisse la place au départage comme 0
      fautes: remettreEnOrdre(fautes, parUnite, () => 0),
    },
    recalculees,
  };
}

/** La copie telle quelle si elle vient de ce rejeu ; sinon refaite en entier (M11-C8). */
export function pourLeRejeu(tenu: EtatTenu, rejeu: Rejeu): EtatTenu {
  return tenu.rejeu === rejeu ? tenu : etatTenu(tenu.journal, rejeu);
}
