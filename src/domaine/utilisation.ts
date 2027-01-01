/*
 * Ce que l'administration dit de l'usage d'un cours (lot AD4) : des chiffres de toute la classe,
 * tirés du journal, et les personnes à relancer.
 *
 * Aucun chiffre ne dit ce que fait une personne. Un nombre de une à quatre personnes est masqué
 * (`masquer`), et un taux n'existe qu'à partir de cinq personnes. Le masque est posé ici, avant la
 * réponse de l'API : le chiffre caché ne sort pas du serveur (AD4-D1).
 *
 * L'appelant donne les seules lignes à compter : celles des personnes qui ont droit au cours, sans le
 * propriétaire. Le domaine ne lit ni la base ni l'horloge.
 */
import type { Module, Planning } from './contenu/modele.js';
import { MODE_ANTICIPEE, MODE_ECOUTEE, MODE_PRETEST } from './journal/evenement.js';
import { ajouterJours, joursEntre } from './journal/temps.js';
import { ouvertureDe } from './seances/planning.js';
import { etapeEnCours } from './seances/semestre.js';
import { type ElementSignalable, elementsSignalables } from './signalements.js';
import type { UsageCompare } from './utilisation-comparee.js';

/** Le plus petit nombre de personnes qui se montre. */
export const PERSONNES_MIN = 5;

/** Le nombre de semaines de l'activité, la semaine en cours comprise. */
const SEMAINES = 4;
const JOURS_PAR_SEMAINE = 7;

/** Les jours que regardent les fonctions utilisées et les versions. */
export const JOURS_D_USAGE = SEMAINES * JOURS_PAR_SEMAINE;

/** Le nombre de questions ratées que l'écran montre. */
const QUESTIONS_MAX = 10;

/** L'âge d'un compte sans réponse à relancer, et la durée sans activité, en jours. */
const JOURS_SANS_REPONSE = 7;
const JOURS_SANS_ACTIVITE = 14;

/** Les réponses d'une personne à une unité, un jour, d'une même manière. */
export interface LigneDUsage {
  personne: string;
  unite: string;
  type: 'reponse' | 'examen';
  /** Nul si la réponse n'en porte pas (ADR-0013), et pour un examen. */
  mode: string | null;
  /** Le niveau haut de la question (ADR-0020) ; nul pour une définition, et pour un examen. */
  niveau: string | null;
  /** Le jour local de l'appareil, `AAAA-MM-JJ`. */
  jour: string;
  nombre: number;
  justes: number;
  /** L'heure locale de la première de ces réponses, et si elle est juste (AD5-D3). */
  premiere: string;
  premiereJuste: number;
}

/** Un nombre de personnes, ou nul s'il est masqué : de une à quatre. */
export type NombreMasque = number | null;

export function masquer(personnes: number): NombreMasque {
  return personnes > 0 && personnes < PERSONNES_MIN ? null : personnes;
}

/** Les éléments rangés sous leur clé, dans l'ordre où chaque clé paraît. */
export function grouper<T, C>(elements: readonly T[], cleDe: (element: T) => C): Map<C, T[]> {
  const groupes = new Map<C, T[]>();
  for (const element of elements) {
    const cle = cleDe(element);
    const siens = groupes.get(cle);
    if (siens === undefined) groupes.set(cle, [element]);
    else siens.push(element);
  }
  return groupes;
}

const personnesDe = (lignes: readonly LigneDUsage[]): number =>
  new Set(lignes.map(({ personne }) => personne)).size;

/**
 * Une réponse qui compte comme une révision : ni un pré-test, ni une réponse anticipée, ni une réponse à
 * un niveau haut, dont la question n'est pas celle que l'élément montre (N3-D14).
 */
export function estUneRevision({ type, mode, niveau }: LigneDUsage): boolean {
  return type === 'reponse' && mode !== MODE_PRETEST && mode !== MODE_ANTICIPEE && niveau === null;
}

/** La moyenne des taux de réussite de chaque personne : chacune compte autant (AD4-D3). */
function reussiteMoyenne(lignes: readonly LigneDUsage[]): number {
  const parPersonne = new Map<string, { nombre: number; justes: number }>();
  for (const { personne, nombre, justes } of lignes) {
    const compte = parPersonne.get(personne) ?? { nombre: 0, justes: 0 };
    parPersonne.set(personne, {
      nombre: compte.nombre + nombre,
      justes: compte.justes + justes,
    });
  }
  const taux = [...parPersonne.values()].map(({ nombre, justes }) => justes / nombre);
  return taux.reduce((somme, t) => somme + t, 0) / taux.length;
}

export const pourcent = (part: number): number => Math.round(part * 100);

/**
 * Combien de personnes ont répondu ou passé un examen, par période de sept jours, la plus récente en
 * tête. Le jour est celui du téléphone, qui peut être en avance sur celui du serveur : la première
 * période n'a pas de fin.
 */
export function activiteParSemaine(
  lignes: readonly LigneDUsage[],
  aujourdhui: string,
): NombreMasque[] {
  return Array.from({ length: SEMAINES }, (_, rang) => {
    const fin = ajouterJours(aujourdhui, -JOURS_PAR_SEMAINE * rang);
    const avant = ajouterJours(fin, -JOURS_PAR_SEMAINE);
    return masquer(
      personnesDe(lignes.filter(({ jour }) => jour > avant && (rang === 0 || jour <= fin))),
    );
  });
}

const SUFFIXE_INVERSE = ':inverse';

/** L'élément du contenu qu'une unité interroge, sans son sens. */
function elementDe(unite: string): string {
  return unite.endsWith(SUFFIXE_INVERSE) ? unite.slice(0, -SUFFIXE_INVERSE.length) : unite;
}

/** Une question que la classe rate. */
export interface QuestionRatee {
  unite: string;
  fichier: string;
  texte: string;
  /** Nulle si l'élément n'en a pas (un texte annoté entier). */
  reponse: string | null;
  /** Le taux d'erreur, en pourcentage. */
  erreur: number;
  personnes: number;
}

/** Une carte posée du verso vers le recto échange sa question et sa réponse. */
function questionPosee(
  unite: string,
  element: ElementSignalable,
): Pick<QuestionRatee, 'texte' | 'reponse'> {
  const { texte } = element;
  const reponse = element.reponse ?? null;
  return unite.endsWith(SUFFIXE_INVERSE) && reponse !== null
    ? { texte: reponse, reponse: texte }
    : { texte, reponse };
}

/** Les questions les plus ratées, parmi celles qu'assez de personnes ont vues. */
export function questionsRatees(
  lignes: readonly LigneDUsage[],
  modules: readonly Module[],
): QuestionRatee[] {
  const elements = elementsSignalables(modules);
  const parUnite = grouper(lignes.filter(estUneRevision), ({ unite }) => unite);
  return [...parUnite]
    .flatMap(([unite, siennes]) => {
      const element = elements.get(elementDe(unite));
      const personnes = personnesDe(siennes);
      const erreur = pourcent(1 - reussiteMoyenne(siennes));
      if (element === undefined || personnes < PERSONNES_MIN || erreur === 0) return [];
      return [
        { unite, fichier: element.fichier, ...questionPosee(unite, element), erreur, personnes },
      ];
    })
    .sort((a, b) => b.erreur - a.erreur || b.personnes - a.personnes)
    .slice(0, QUESTIONS_MAX);
}

/** L'avancement de la classe dans une étape du programme. */
export interface AvancementDEtape {
  titre: string;
  enCours: boolean;
  /** Combien l'ont commencée. */
  personnes: NombreMasque;
  /** Le taux de réussite, en pourcentage ; nul s'il porte sur trop peu de personnes. */
  reussite: number | null;
}

/**
 * Les étapes de cours ouvertes, de la plus récente à la plus ancienne : l'étape en cours, la dernière
 * ouverte, vient en tête. Un programme compté en semaines s'ouvre à un jour propre à chaque personne :
 * il n'a pas d'étape en cours pour la classe, et ne montre que ses étapes commencées.
 */
export function avancementDesEtapes(
  lignes: readonly LigneDUsage[],
  modules: readonly Module[],
  planning: Planning,
  examen: string | undefined,
  aujourdhui: string,
): AvancementDEtape[] {
  const revisions = lignes.filter(estUneRevision);
  const enCours = etapeEnCours({ planning, depart: aujourdhui, examen }, aujourdhui);
  return planning.etapes
    .filter(({ genre }) => genre === 'cours')
    .map((etape) => {
      const elements = elementsSignalables(modules.filter(({ id }) => etape.modules.includes(id)));
      const siennes = revisions.filter(({ unite }) => elements.has(elementDe(unite)));
      const personnes = personnesDe(siennes);
      const datee = etape.seance !== undefined;
      return {
        visible: datee ? ouvertureDe(etape, aujourdhui) <= aujourdhui : personnes > 0,
        avancement: {
          titre: etape.titre,
          enCours: datee && etape === enCours,
          personnes: masquer(personnes),
          reussite: personnes < PERSONNES_MIN ? null : pourcent(reussiteMoyenne(siennes)),
        },
      };
    })
    .filter(({ visible }) => visible)
    .map(({ avancement }) => avancement)
    .reverse();
}

/** Ce que l'écran compte : un type de question, l'écoute, ou l'examen blanc. */
export const FONCTIONS = [
  'cartes',
  'ecoute',
  'feuille',
  'schema',
  'texte-annote',
  'exercices',
  'morphologie',
  'examen',
] as const;
export type Fonction = (typeof FONCTIONS)[number];

/**
 * Combien de personnes ont répondu à chaque sorte de question sur les derniers jours. Une question de
 * fiche posée par « Heute » ou par l'examen compte pour les fiches : le journal ne dit pas l'écran.
 * Ne se rendent que les fonctions que le cours a.
 */
export function fonctionsUtilisees(
  lignes: readonly LigneDUsage[],
  modules: readonly Module[],
  aujourdhui: string,
): { fonction: Fonction; personnes: NombreMasque }[] {
  const depuis = ajouterJours(aujourdhui, -JOURS_D_USAGE);
  const personnes = personnesParFonction(
    lignes.filter(({ jour }) => jour > depuis),
    modules,
  );
  return fonctionsDuCours(modules, personnes).map((fonction) => ({
    fonction,
    personnes: masquer(personnes.get(fonction) ?? 0),
  }));
}

/** Combien de personnes ont répondu à chaque sorte de question, sans masque. */
export function personnesParFonction(
  lignes: readonly LigneDUsage[],
  modules: readonly Module[],
): ReadonlyMap<string | undefined, number> {
  const typeDe = new Map<string, string>(
    modules.flatMap((module) =>
      [...elementsSignalables([module]).keys()].map((element) => [element, module.type] as const),
    ),
  );
  const fonctionDe = ({ type, mode, unite }: LigneDUsage): string | undefined => {
    if (type === 'examen') return 'examen';
    return mode === MODE_ECOUTEE ? 'ecoute' : typeDe.get(elementDe(unite));
  };
  return new Map(
    [...grouper(lignes, fonctionDe)].map(([fonction, siennes]) => [fonction, personnesDe(siennes)]),
  );
}

/** Les fonctions que le cours a, et celles qu'un des comptes connaît : l'écoute n'a pas de module. */
export function fonctionsDuCours(
  modules: readonly Module[],
  ...comptes: readonly ReadonlyMap<string | undefined, number>[]
): Fonction[] {
  const duCours = new Set<string>(modules.map(({ type }) => type));
  return FONCTIONS.filter(
    (fonction) => duCours.has(fonction) || comptes.some((personnes) => personnes.has(fonction)),
  );
}

/** Ce que l'administration sait d'un compte pour dire s'il est à relancer. */
export interface CompteAVoir {
  id: string;
  creeLe: string;
  /** Sa dernière utilisation ; nulle si aucun appareil n'est connecté. */
  derniereActivite: string | null;
  /** Vrai s'il a répondu au moins une fois, dans n'importe quel cours. */
  aRepondu: boolean;
}

export type RaisonDeRelance = 'sans_reponse' | 'sans_activite';

export interface ARelancer {
  id: string;
  raison: RaisonDeRelance;
}

/**
 * Les personnes à relancer, avec une seule raison (AD4-D4) : jamais une réponse sur un compte de plus
 * de sept jours, sinon aucune activité depuis quatorze jours. Un compte neuf a le temps de commencer.
 */
export function aRelancer(comptes: readonly CompteAVoir[], aujourdhui: string): ARelancer[] {
  // Stryker disable next-line MethodExpression: équivalent, `joursEntre` ne lit que le jour d'une date
  // plus longue ; la coupe tient sa signature, qui demande `AAAA-MM-JJ`.
  const ageDe = (date: string) => joursEntre(date.slice(0, 10), aujourdhui);
  return comptes.flatMap(({ id, creeLe, derniereActivite, aRepondu }): ARelancer[] => {
    if (!aRepondu) {
      return ageDe(creeLe) > JOURS_SANS_REPONSE ? [{ id, raison: 'sans_reponse' }] : [];
    }
    return ageDe(derniereActivite ?? creeLe) >= JOURS_SANS_ACTIVITE
      ? [{ id, raison: 'sans_activite' }]
      : [];
  });
}

/** Une session récente : sa personne, et la révision que son application a dite. */
export interface SessionVue {
  personne: string;
  /** Nulle si l'application est trop ancienne pour la dire. */
  revision: string | null;
}

export interface VersionsVues {
  aJour: NombreMasque;
  ancienne: NombreMasque;
  inconnue: NombreMasque;
}

/**
 * Combien de personnes ont tous leurs appareils à jour, un appareil sur une version d'avant, ou une
 * version inconnue. Une personne ne compte qu'une fois, pour son appareil le plus en retard.
 */
export function versionsVues(sessions: readonly SessionVue[], revision: string): VersionsVues {
  const parPersonne = [...grouper(sessions, ({ personne }) => personne).values()].map((siennes) =>
    siennes.map((session) => session.revision),
  );
  const inconnues = parPersonne.filter((vues) => vues.includes(null));
  const aJour = parPersonne.filter((vues) => vues.every((vue) => vue === revision));
  return {
    aJour: masquer(aJour.length),
    ancienne: masquer(parPersonne.length - aJour.length - inconnues.length),
    inconnue: masquer(inconnues.length),
  };
}

/** Les chiffres d'un cours, tels que `GET /api/admin/utilisation` les rend. */
export interface UtilisationDUnCours {
  cours: string;
  titre: string;
  /** Combien de personnes ont droit au cours, sans le propriétaire. */
  personnes: NombreMasque;
  /** Par période de sept jours, la plus récente en tête. */
  activite: NombreMasque[];
  ratees: QuestionRatee[];
  /** Vide pour un cours sans programme. */
  etapes: AvancementDEtape[];
  fonctions: { fonction: Fonction; personnes: NombreMasque }[];
  /** Absente d'un serveur d'avant le lot AD5. */
  comparaison?: UsageCompare;
}

export interface Utilisation {
  aRelancer: ARelancer[];
  cours: UtilisationDUnCours[];
  versions: VersionsVues;
}
