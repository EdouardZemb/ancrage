import { elementsDeTache } from '../contenu/feuille.js';
import type { PartieDeFeuille, Tache, TacheAVenir } from '../contenu/modele.js';
import { estHorodatage } from '../journal/evenement.js';
import { egalOrthographe, phraseJuste } from './correction.js';

/*
 * Les saisies d'une fiche remplie avant sa correction (lot F4, ADR-0015) : ce que l'apprenante a
 * choisi ou tapé, élément par élément, gardé sur le téléphone seul jusqu'à l'arrivée des réponses.
 * Elles ne sont pas des événements : le texte tapé n'entre jamais au journal (ADR-0007). À
 * l'arrivée de la fiche corrigée, `jugerLesSaisies` en tire un verdict par élément jugeable.
 */

/**
 * Une saisie, selon le genre de l'élément : un texte (l'option d'un QCM, la cible choisie pour une
 * paire, la catégorie choisie pour un élément, le texte tapé d'un mot ou d'une question ouverte),
 * un booléen (vrai/faux), un texte par trou (une phrase), ou `NE_SAIT_PAS`.
 */
export type ValeurSaisie = string | boolean | readonly string[] | typeof NE_SAIT_PAS;

/**
 * « Weiss ich nicht » (ancrage#241) : l'élément est rempli, et se juge faux. Une version d'avant ne
 * lit pas cette saisie, et tient l'élément pour vide.
 */
export const NE_SAIT_PAS = null;

export interface Saisie {
  valeur: ValeurSaisie;
  /** L'heure de la saisie, au format de `repondu_a` : la réponse jugée en prend l'heure. */
  saisiA: string;
}

/** Les saisies d'une fiche : rendue (« Abgeben »), elle ne change plus. */
export interface SaisiesDeFiche {
  rendue: boolean;
  elements: Readonly<Record<string, Saisie>>;
}

const estTexteRempli = (valeur: unknown): valeur is string =>
  typeof valeur === 'string' && valeur.trim() !== '';

/**
 * Une valeur est une saisie si elle dit quelque chose : un texte qui n'est pas vide, un booléen, ou
 * des trous dont au moins un est rempli, ou `NE_SAIT_PAS`. Un texte vide retire la saisie : il n'est
 * jamais jugé faux.
 */
export function estUneValeurSaisie(valeur: unknown): valeur is ValeurSaisie {
  if (typeof valeur === 'boolean' || valeur === NE_SAIT_PAS) return true;
  if (Array.isArray(valeur)) {
    return valeur.every((trou) => typeof trou === 'string') && valeur.some(estTexteRempli);
  }
  return estTexteRempli(valeur);
}

function lireSaisie(inconnu: unknown): Saisie | undefined {
  // Un texte ou un nombre n'a ni `valeur` ni `saisiA` : il est refusé plus bas.
  const { valeur, saisiA } = (inconnu ?? {}) as Record<string, unknown>;
  if (!estUneValeurSaisie(valeur)) return undefined;
  if (typeof saisiA !== 'string' || !estHorodatage(saisiA)) return undefined;
  return { valeur, saisiA };
}

/**
 * Les saisies relues dans le stockage, sans rigueur : une entrée qui n'a pas la forme attendue est
 * ignorée, et une clé de plus (d'une version suivante) aussi. Rien ne lève.
 */
export function lireSaisies(inconnu: unknown): SaisiesDeFiche {
  if (typeof inconnu !== 'object' || inconnu === null) return { rendue: false, elements: {} };
  const { rendue, elements } = inconnu as Record<string, unknown>;
  const lues: Record<string, Saisie> = {};
  if (typeof elements === 'object' && elements !== null && !Array.isArray(elements)) {
    for (const [id, valeur] of Object.entries(elements)) {
      const saisie = lireSaisie(valeur);
      if (saisie !== undefined) lues[id] = saisie;
    }
  }
  return { rendue: rendue === true, elements: lues };
}

/** Les identifiants des éléments d'une tâche de fiche à venir, dans l'ordre du papier. */
export function idsDeTacheAVenir(tache: TacheAVenir): string[] {
  switch (tache.genre) {
    case 'appariement':
      return tache.paires.map((paire) => paire.id);
    case 'classement':
      return tache.elements.map((element) => element.id);
    case 'qcm':
    case 'ouverte':
      return tache.questions.map((question) => question.id);
    case 'vrai-faux':
      return tache.affirmations.map((affirmation) => affirmation.id);
    case 'trous':
      return tache.phrases.map((phrase) => phrase.id);
    case 'orthographe':
      return tache.mots.map((mot) => mot.id);
    default: {
      // Une tâche d'un genre inconnu, servie par une version suivante, n'a aucun élément.
      const _exhaustif: never = tache;
      return [];
    }
  }
}

/** Le verdict d'une saisie : juste ou faux, ou `undefined` si elle n'a plus la forme de l'élément. */
type Verdict = boolean | undefined;

/**
 * Le verdict de la saisie `valeur` sur l'élément de rang `rang` de la tâche corrigée. Un choix se
 * compare à l'identique : une valeur d'un autre type n'est jamais l'une des options.
 */
function verdict(tache: Tache, rang: number, valeur: ValeurSaisie): Verdict {
  if (valeur === NE_SAIT_PAS) return false;
  const texte = valeur as string;
  switch (tache.genre) {
    case 'appariement': {
      if (!tache.paires.some((paire) => paire.cible === texte)) return undefined;
      return texte === tache.paires[rang].cible;
    }
    case 'classement':
      if (!tache.categories.includes(texte)) return undefined;
      return texte === tache.elements[rang].categorie;
    case 'qcm': {
      const question = tache.questions[rang];
      if (texte !== question.reponse && !question.distracteurs.includes(texte)) return undefined;
      return texte === question.reponse;
    }
    case 'vrai-faux':
      if (typeof valeur !== 'boolean') return undefined;
      return valeur === tache.affirmations[rang].vrai;
    case 'trous': {
      const phrase = tache.phrases[rang];
      if (!Array.isArray(valeur) || valeur.length !== phrase.reponses.length) return undefined;
      const { liste } = tache;
      // Avec une liste, chaque trou rempli est un mot de la liste ; un trou vide est faux.
      if (liste !== undefined && valeur.some((trou) => trou !== '' && !liste.includes(trou))) {
        return undefined;
      }
      return phraseJuste(valeur, phrase, liste !== undefined);
    }
    case 'orthographe':
      if (typeof valeur !== 'string') return undefined;
      return egalOrthographe(valeur, tache.mots[rang].reponse);
    // Stryker disable next-line ConditionalExpression: équivalent, sortir du `switch` rend aussi `undefined`
    default:
      // La question ouverte n'est pas jugée ici ; un genre inconnu non plus.
      return undefined;
  }
}

/** Ce que le jugement d'une fiche rend. */
export interface Jugement {
  /** Un verdict par élément jugé, dans l'ordre du papier, à l'heure de sa saisie. */
  jugees: { unite: string; juste: boolean; reponduA: string }[];
  /** Les saisies des questions ouvertes, gardées pour l'auto-jugement (F4-C3). */
  gardees: Record<string, Saisie>;
  /** Les saisies écartées sans verdict : elles n'ont plus de sens après la correction (F4-S4). */
  ecartees: string[];
}

/**
 * Juge les `saisies` d'une fiche à l'arrivée de sa version corrigée, `feuille` (F4-S7). Les règles
 * sont celles de la fiche corrigée (F1-D4, F1-D5, F1-D7). Une saisie qui n'a plus la forme de son
 * élément, celle d'un élément absent de la fiche corrigée et celle d'un élément qui a déjà sa
 * réponse (`dejaJugees`) sont écartées ; celle d'une question ouverte est gardée, sauf si l'élément
 * a déjà sa réponse.
 */
export function jugerLesSaisies(
  feuille: { parties: readonly PartieDeFeuille[] },
  saisies: SaisiesDeFiche,
  dejaJugees: ReadonlySet<string>,
): Jugement {
  const jugement: Jugement = { jugees: [], gardees: {}, ecartees: [] };
  const vus = new Set<string>();
  for (const tache of feuille.parties.flatMap((partie) => partie.taches)) {
    for (const [rang, { id }] of elementsDeTache(tache).entries()) {
      const saisie = saisies.elements[id];
      if (saisie === undefined) continue;
      vus.add(id);
      if (dejaJugees.has(id)) {
        jugement.ecartees.push(id);
      } else if (tache.genre === 'ouverte' && typeof saisie.valeur === 'string') {
        jugement.gardees[id] = saisie;
      } else {
        const juste = verdict(tache, rang, saisie.valeur);
        if (juste === undefined) jugement.ecartees.push(id);
        else jugement.jugees.push({ unite: id, juste, reponduA: saisie.saisiA });
      }
    }
  }
  for (const id of Object.keys(saisies.elements)) {
    if (!vus.has(id)) jugement.ecartees.push(id);
  }
  return jugement;
}
