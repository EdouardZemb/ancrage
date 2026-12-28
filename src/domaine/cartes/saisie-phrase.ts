import { distance, jugerCanonique } from '../correction.js';
import { formeDePhrase, motsDe, phrasesDe } from './phrases.js';
import type { JugementDeCarte } from './saisie.js';
import { type IndexDesReponses, reponsesAcceptees, type UniteDeCarte } from './unites.js';

/*
 * Le jugement d'une phrase tapée, dans un cours de langue (lot LG1). Une lettre y change souvent la
 * grammaire (« einen », « einem ») : la tolérance d'une lettre fausse est plus étroite que celle d'un
 * terme (LG1-D5), et l'écran nomme le mot en cause (LG1-D6). Limite acceptée : un accent oublié qui
 * fait un autre mot (« schon » pour « schön ») passe, et se signale.
 */

/** La longueur d'un mot à partir de laquelle une lettre fausse y est tolérée. */
const LONGUEUR_DU_MOT = 5;

/** Ce que les deux écritures d'un mot gardent en commun à la fin : la terminaison dit la grammaire. */
const FIN_COMMUNE = 3;

/** La forme d'un mot, où « ue » vaut « ü » comme « ae » vaut déjà « ä ». */
function formeDuMot(mot: string): string {
  return formeDePhrase(mot).replace(/ue/g, 'ü');
}

/** Un mot sans aucun de ses accents, les digrammes gardés : « a » n'y vaut pas « ae ». */
function sansAccents(mot: string): string {
  return mot.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

function memeMot(a: string, b: string): boolean {
  return formeDuMot(a) === formeDuMot(b);
}

function memeMotAuxAccentsPres(a: string, b: string): boolean {
  return memeMot(a, b) || sansAccents(a) === sansAccents(b);
}

/**
 * Un article, un possessif, un démonstratif, un pronom ou une négation, en allemand ou en français : y
 * changer une lettre change le sens (« keinen », « kleinen »). Les plus courts n'y sont pas, la
 * longueur les écarte déjà.
 */
function estUnMotOutil(mot: string): boolean {
  return (
    /^(?:k?ein|mein|dein|sein|ihr|unser|euer|eur|dies|jed|jen|welch)(?:e[mnrs]?)?$/i.test(mot) ||
    /^(?:ihnen|notre|votre|leurs|cette|celle|celui|ceux|elles|aucune?|quelle)$/i.test(mot)
  );
}

/** Une faute de frappe : une lettre d'écart, dans un mot assez long dont le début et la fin sont justes. */
function uneLettreFausse(tape: string, attendu: string): boolean {
  const [a, b] = [formeDuMot(tape), formeDuMot(attendu)];
  return (
    Math.min(a.length, b.length) >= LONGUEUR_DU_MOT &&
    ![tape, attendu].some(estUnMotOutil) &&
    a[0] === b[0] &&
    a.slice(-FIN_COMMUNE) === b.slice(-FIN_COMMUNE) &&
    distance(a, b) === 1
  );
}

/** Les phrases qu'une unité accepte, telles qu'elles s'écrivent, sa réponse d'abord. */
function phrasesAcceptees(unite: UniteDeCarte): string[] {
  return [unite.reponse, ...(unite.reponses ?? [])].flatMap(phrasesDe);
}

/** La saisie est la phrase attendue, à des accents, à une espace ou à une lettre près. */
function fauteDeFrappe(
  tapes: readonly string[],
  phrase: string,
  estUnMotDuCours: (mot: string) => boolean,
): boolean {
  const attendus = motsDe(phrase);
  if (tapes.map(formeDuMot).join('') === attendus.map(formeDuMot).join('')) return true;
  if (tapes.length !== attendus.length) return false;
  if (tapes.every((mot, i) => memeMotAuxAccentsPres(mot, attendus[i]))) return true;
  const ecarts = tapes.flatMap((mot, i) => (memeMot(mot, attendus[i]) ? [] : [i]));
  if (ecarts.length !== 1) return false;
  const [i] = ecarts;
  return uneLettreFausse(tapes[i], attendus[i]) && !estUnMotDuCours(tapes[i]);
}

/** Le jugement d'une phrase tapée : `jugerLaCarte` y renvoie quand le cours a une langue apprise. */
export function jugerLaPhrase(
  saisie: string,
  unite: UniteDeCarte,
  index: IndexDesReponses,
): JugementDeCarte {
  const g = formeDuMot(saisie);
  const acceptees = new Set([...reponsesAcceptees(unite, index)].map(formeDuMot));
  const jugement = jugerCanonique(g, acceptees);
  if (jugement.juste) return { ...jugement, frappe: false };

  const toutes = [...index.values()].flatMap((reponses) => [...reponses].map(formeDuMot));
  // La phrase d'une autre carte, ou un autre mot du cours, n'est pas une faute de frappe.
  const motsDuCours = new Set(toutes.flatMap((reponse) => reponse.split(' ')));
  const estUnMotDuCours = (mot: string) => motsDuCours.has(formeDuMot(mot));
  const tapes = motsDe(saisie);
  const frappe =
    !toutes.includes(g) &&
    phrasesAcceptees(unite).some((phrase) => fauteDeFrappe(tapes, phrase, estUnMotDuCours));
  return frappe ? { juste: true, presque: false, frappe: true } : { ...jugement, frappe: false };
}

/** Le seul mot qui sépare une saisie fausse d'une phrase acceptée. */
export interface MotEnCause {
  /** `attendu` : remplacé ou oublié, tel qu'il s'écrit. `en-trop` : tel qu'il fut tapé. */
  role: 'attendu' | 'en-trop';
  mot: string;
}

/** Le rang du mot que `longue` a de plus que `courte`, si elle n'a que lui. */
function motDePlus(longue: readonly string[], courte: readonly string[]): string | undefined {
  if (longue.length !== courte.length + 1) return undefined;
  const rang = longue.findIndex((mot, i) => {
    const pareil = courte[i];
    return pareil === undefined || !memeMotAuxAccentsPres(mot, pareil);
  });
  const suite = longue.slice(rang + 1);
  return suite.every((mot, i) => memeMotAuxAccentsPres(mot, courte[rang + i]))
    ? longue[rang]
    : undefined;
}

function motRemplace(tapes: readonly string[], attendus: readonly string[]): string | undefined {
  if (tapes.length !== attendus.length) return undefined;
  const autres = attendus.filter((mot, i) => !memeMotAuxAccentsPres(tapes[i], mot));
  return autres.length === 1 ? autres[0] : undefined;
}

/**
 * Le mot en cause d'une saisie fausse (LG1-D6), `undefined` si plus d'un mot l'en sépare, si la phrase
 * n'en a qu'un, ou hors d'un cours de langue.
 */
export function motEnCause(saisie: string, unite: UniteDeCarte): MotEnCause | undefined {
  if (unite.langueApprise === undefined) return undefined;
  const tapes = motsDe(saisie);
  for (const phrase of phrasesAcceptees(unite)) {
    const attendus = motsDe(phrase);
    if (attendus.length < 2) continue;
    const attendu = motRemplace(tapes, attendus) ?? motDePlus(attendus, tapes);
    if (attendu !== undefined) return { role: 'attendu', mot: attendu };
    const enTrop = motDePlus(tapes, attendus);
    if (enTrop !== undefined) return { role: 'en-trop', mot: enTrop };
  }
  return undefined;
}
