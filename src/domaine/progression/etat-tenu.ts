import {
  comparerPositions,
  type Evenement,
  type EvenementDuJournal,
  estAnnulee,
  horsDesRevisions,
  type PositionDansLeJournal,
  placerDansLeJournal,
  progressionDe,
  rangerLeJournal,
  reponsesAnnulees,
  retirerDuJournal,
} from '../journal/evenement.js';
import type { EtatUnite } from './etat.js';
import type { Rejeu } from './ordonnanceur.js';
import { type EtatDeRebelle, fautesDuJournal } from './rebelles.js';

/*
 * La copie tenue de ce que le journal donne (M11, ADR-0004, invariant 5) : le journal rangé, les
 * réponses de chaque unité, leur état et leurs fautes. Ce n'est qu'un cache dérivé, refait en
 * entier par `etatTenu` (au lancement, au changement de cours, de personne ou de réglages) et mis à
 * jour unité par unité par `apresNouveaux`. Elle égale toujours le rejeu complet du même journal, sans
 * ses réponses annulées, l'ordre des clés compris ; rien n'y est qui ne se recalcule. Aucune fonction
 * ne modifie la copie qu'elle reçoit.
 */

export interface EtatTenu {
  /** Le rejeu qui l'a calculée : un autre rejeu la fait refaire (`pourLeRejeu`). */
  readonly rejeu: Rejeu;
  /** Le journal rangé, pré-tests et examens compris. */
  readonly journal: readonly Evenement[];
  /** Les `id` du journal. */
  readonly ids: ReadonlySet<string>;
  /** Les `id` que nomme une annulation connue (ADR-0021), réponse arrivée ou non : hors du journal. */
  readonly annulees: ReadonlySet<string>;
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

/** `annulees`, avec ce que nomment les annulations de `evenements` ; elle-même si rien n'est neuf. */
function avecLesAnnulees(
  annulees: ReadonlySet<string>,
  evenements: readonly EvenementDuJournal[],
): ReadonlySet<string> {
  const toutes = new Set([...annulees, ...reponsesAnnulees(evenements)]);
  return toutes.size === annulees.size ? annulees : toutes;
}

/**
 * Le rejeu complet (M11-C2) : au lancement, au changement de cours, de personne ou de réglages.
 * `connues` : les réponses déjà annulées, dont `evenements` ne porte pas l'annulation.
 */
export function etatTenu(
  evenements: readonly EvenementDuJournal[],
  rejeu: Rejeu,
  connues: ReadonlySet<string> = new Set(),
): EtatTenu {
  const annulees = avecLesAnnulees(connues, evenements);
  const journal = rangerLeJournal(progressionDe(evenements, annulees));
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
    annulees,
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

/**
 * La copie, après ce qui arrive : une réponse, un examen remis, ce qu'une synchronisation relit, et
 * une annulation, qui retire sa réponse. Une absence n'y change rien.
 */
export function apresNouveaux(
  tenu: EtatTenu,
  nouveaux: readonly EvenementDuJournal[],
): ApresNouveaux {
  const annulees = avecLesAnnulees(tenu.annulees, nouveaux);
  const retires = tenu.journal.filter((evenement) => estAnnulee(evenement, annulees));
  const inconnus: Evenement[] = [];
  const ids = new Set(tenu.ids);
  for (const evenement of progressionDe(nouveaux, annulees)) {
    if (ids.has(evenement.id)) continue;
    ids.add(evenement.id);
    inconnus.push(evenement);
  }
  if (inconnus.length === 0 && retires.length === 0) {
    return {
      tenu: annulees === tenu.annulees ? tenu : { ...tenu, annulees },
      recalculees: new Set(),
    };
  }

  const partis = new Set(retires.map((evenement) => evenement.id));
  for (const id of partis) ids.delete(id);
  const journal = placerDansLeJournal(retirerDuJournal(tenu.journal, partis), inconnus);
  // Les unités à rejouer, avec ce que chacune reçoit : rien, si elle ne fait que perdre une réponse.
  const touchees = new Map<string, Evenement[]>();
  for (const evenement of retires) {
    if (estUneRevision(evenement)) touchees.set(evenement.unite, []);
  }
  for (const evenement of inconnus) {
    if (!estUneRevision(evenement)) continue;
    const recues = touchees.get(evenement.unite);
    if (recues === undefined) touchees.set(evenement.unite, [evenement]);
    else recues.push(evenement);
  }
  if (touchees.size === 0) {
    return { tenu: { ...tenu, journal, ids, annulees }, recalculees: new Set() };
  }

  const parUnite = new Map(tenu.parUnite);
  const etats = new Map(tenu.etats);
  const fautes = new Map(tenu.fautes);
  let ordreChange = false;
  for (const [unite, recues] of touchees) {
    const avant = tenu.parUnite.get(unite);
    const liste = placerDansLeJournal(
      retirerDuJournal(avant ?? rangerLeJournal([]), partis),
      recues,
    );
    if (liste.length === 0) {
      // Sa seule réponse est annulée : l'unité redevient neuve.
      parUnite.delete(unite);
      etats.delete(unite);
      fautes.delete(unite);
      continue;
    }
    parUnite.set(unite, liste);
    // Un contrat que l'outillage lit déjà : l'état d'une unité ne dépend que de ses réponses.
    etats.set(unite, tenu.rejeu.ordonnanceur(liste).get(unite) as EtatUnite);
    fautes.set(unite, fautesDuJournal(liste).get(unite) as EtatDeRebelle);
    if (avant === undefined || avant[0].id !== liste[0].id) ordreChange = true;
  }
  const recalculees = new Set(touchees.keys());
  if (!ordreChange)
    return { tenu: { ...tenu, journal, ids, annulees, parUnite, etats, fautes }, recalculees };
  return {
    tenu: {
      ...tenu,
      journal,
      ids,
      annulees,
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
  return tenu.rejeu === rejeu ? tenu : etatTenu(tenu.journal, rejeu, tenu.annulees);
}
