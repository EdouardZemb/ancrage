/*
 * L'usage d'un cours sur deux périodes de quatre semaines, la plus récente et celle d'avant (lot AD5) :
 * de quoi dire, une fois par mois, si un changement de l'application a servi.
 *
 * Aucun chiffre ne dit ce que fait une personne : une moyenne n'existe qu'à partir de cinq personnes,
 * les mêmes dans les deux périodes, et un nombre de personnes se masque comme dans `utilisation.ts`. Les
 * périodes vont du lundi au dimanche, sans la semaine en cours : deux lectures de la même semaine
 * donnent les mêmes dates, et l'écart d'un jour à l'autre ne montre pas une personne seule (AD5-D1).
 */
import type { Module, Planning } from './contenu/modele.js';
import { jourDeSemaine } from './journal/absences.js';
import { ajouterJours } from './journal/temps.js';
import { ouvertureDe } from './seances/planning.js';
import {
  estUneRevision,
  type Fonction,
  fonctionsDuCours,
  grouper,
  type LigneDUsage,
  masquer,
  type NombreMasque,
  PERSONNES_MIN,
  personnesParFonction,
  pourcent,
} from './utilisation.js';

const SEMAINES = 4;
const JOURS = SEMAINES * 7;

/** Une question manquée autant de fois dans la période compte comme difficile. */
const FAUTES_MIN = 3;

/** Du premier au dernier jour, compris, `AAAA-MM-JJ`. */
export interface Periode {
  debut: string;
  fin: string;
}

/** Ce qui se compare, dans l'ordre de l'écran. */
export const MESURES = ['jours', 'reponses', 'reussite', 'difficiles', 'programme'] as const;
export type Mesure = (typeof MESURES)[number];

export interface UsageCompare {
  avant: Periode;
  maintenant: Periode;
  /** Combien ont répondu dans les deux périodes. */
  personnes: NombreMasque;
  /** Nulles si la mesure porte sur trop peu de personnes, ou ne se calcule pas pour ce cours. */
  mesures: { mesure: Mesure; avant: number | null; maintenant: number | null }[];
  fonctions: { fonction: Fonction; avant: NombreMasque; maintenant: NombreMasque }[];
}

/** Ce que la comparaison lit du cours. */
export interface CoursCompare {
  modules: readonly Module[];
  planning: Planning | undefined;
  /** Le module de chaque unité qui peut se poser (`modulesDesPosables`). */
  posables: ReadonlyMap<string, string>;
}

/** Les deux périodes que compare un jour : elles finissent au dernier dimanche passé. */
export function periodesComparees(aujourdhui: string): { avant: Periode; maintenant: Periode } {
  const lundi = ajouterJours(aujourdhui, 1 - jourDeSemaine(aujourdhui));
  const periode = (rang: number): Periode => ({
    debut: ajouterJours(lundi, -JOURS * rang),
    fin: ajouterJours(lundi, -JOURS * (rang - 1) - 1),
  });
  return { avant: periode(2), maintenant: periode(1) };
}

const dans =
  ({ debut, fin }: Periode) =>
  ({ jour }: LigneDUsage): boolean =>
    jour >= debut && jour <= fin;

const total = (lignes: readonly LigneDUsage[]): number =>
  lignes.reduce((somme, { nombre }) => somme + nombre, 0);

/** Une part, ou nulle si elle ne porte sur rien. */
const part = (nombre: number, sur: number): number | null => (sur === 0 ? null : nombre / sur);

/** Le premier jour où une personne a répondu à chaque unité. */
function decouvertes(revisions: readonly LigneDUsage[]): ReadonlyMap<string, string> {
  const premiers = new Map<string, string>();
  for (const { unite, jour } of revisions) {
    const premier = premiers.get(unite);
    // Stryker disable next-line EqualityOperator: équivalent, réécrire le même jour ne change rien.
    if (premier === undefined || jour < premier) premiers.set(unite, jour);
  }
  return premiers;
}

/**
 * La réussite de la mémoire : la première réponse du jour à une question vue un jour d'avant. Les reprises
 * du jour n'y entrent pas, car on vient de lire la réponse (AD5-D3).
 */
function reussite(
  revisions: readonly LigneDUsage[],
  vues: ReadonlyMap<string, string>,
): number | null {
  const dejaVues = revisions.filter(({ unite, jour }) => jour !== vues.get(unite));
  const premieres = [...grouper(dejaVues, ({ unite, jour }) => `${jour} ${unite}`).values()].map(
    // Stryker disable next-line EqualityOperator: deux manières de répondre ne tombent pas à la même milliseconde.
    (duJour) => duJour.reduce((a, b) => (b.premiere < a.premiere ? b : a)),
  );
  return part(
    premieres.filter(({ premiereJuste }) => premiereJuste === 1).length,
    premieres.length,
  );
}

/** La part des réponses que prennent les questions manquées plusieurs fois dans la période. */
function difficiles(revisions: readonly LigneDUsage[]): number | null {
  const manquees = [...grouper(revisions, ({ unite }) => unite).values()].filter(
    (siennes) =>
      siennes.reduce((fautes, { nombre, justes }) => fautes + nombre - justes, 0) >= FAUTES_MIN,
  );
  return part(total(manquees.flat()), total(revisions));
}

/** Les unités des étapes de cours ouvertes un jour ; aucune sans programme daté. */
function unitesOuvertes({ planning, posables }: CoursCompare, jour: string): string[] {
  const modules = new Set(
    planning?.etapes
      .filter((etape) => etape.genre === 'cours' && etape.seance !== undefined)
      .filter((etape) => ouvertureDe(etape, jour) <= jour)
      .flatMap((etape) => etape.modules),
  );
  return [...posables].filter(([, module]) => modules.has(module)).map(([unite]) => unite);
}

type MesuresDUnePersonne = Record<Mesure, number | null>;

/** Ce qu'une personne a fait dans une période ; nul si elle n'y a pas répondu. */
function mesurer(
  siennes: readonly LigneDUsage[],
  periode: Periode,
  ouvertes: readonly string[],
): MesuresDUnePersonne | null {
  const reponses = siennes.filter(({ type }) => type === 'reponse').filter(dans(periode));
  if (reponses.length === 0) return null;
  const jours = new Set(reponses.map(({ jour }) => jour)).size;
  const vues = decouvertes(siennes.filter(estUneRevision));
  const revisions = reponses.filter(estUneRevision);
  const dejaVues = new Set(
    [...vues].filter(([, jour]) => jour <= periode.fin).map(([unite]) => unite),
  );
  return {
    jours: jours / SEMAINES,
    reponses: total(reponses) / jours,
    reussite: reussite(revisions, vues),
    difficiles: difficiles(revisions),
    programme: part(ouvertes.filter((unite) => dejaVues.has(unite)).length, ouvertes.length),
  };
}

const arrondir: Record<Mesure, (moyenne: number) => number> = {
  jours: (n) => Math.round(n * 10) / 10,
  reponses: Math.round,
  reussite: pourcent,
  difficiles: pourcent,
  programme: pourcent,
};

const moyenne = (valeurs: readonly number[]): number =>
  valeurs.reduce((somme, n) => somme + n, 0) / valeurs.length;

/** L'usage d'un cours, sur les lignes des seules personnes à compter. */
export function comparerLUsage(
  lignes: readonly LigneDUsage[],
  cours: CoursCompare,
  aujourdhui: string,
): UsageCompare {
  const { avant, maintenant } = periodesComparees(aujourdhui);
  const [ouvertesAvant, ouvertes] = [avant, maintenant].map(({ fin }) =>
    unitesOuvertes(cours, fin),
  );
  // Les mêmes personnes des deux côtés : un départ ou une arrivée ne passe pas pour un progrès (AD5-D2).
  const actives = [...grouper(lignes, ({ personne }) => personne).values()].flatMap((siennes) => {
    const a = mesurer(siennes, avant, ouvertesAvant);
    const m = mesurer(siennes, maintenant, ouvertes);
    return a === null || m === null ? [] : [{ a, m }];
  });
  const fonctionsAvant = personnesParFonction(lignes.filter(dans(avant)), cours.modules);
  const fonctions = personnesParFonction(lignes.filter(dans(maintenant)), cours.modules);

  return {
    avant,
    maintenant,
    personnes: masquer(actives.length),
    mesures: MESURES.map((mesure) => {
      const paires = actives.flatMap(({ a, m }) => {
        const [x, y] = [a[mesure], m[mesure]];
        return x === null || y === null ? [] : [{ x, y }];
      });
      if (paires.length < PERSONNES_MIN) return { mesure, avant: null, maintenant: null };
      const rendre = (valeurs: number[]) => arrondir[mesure](moyenne(valeurs));
      return {
        mesure,
        avant: rendre(paires.map(({ x }) => x)),
        maintenant: rendre(paires.map(({ y }) => y)),
      };
    }),
    fonctions: fonctionsDuCours(cours.modules, fonctionsAvant, fonctions).map((fonction) => ({
      fonction,
      avant: masquer(fonctionsAvant.get(fonction) ?? 0),
      maintenant: masquer(fonctions.get(fonction) ?? 0),
    })),
  };
}
