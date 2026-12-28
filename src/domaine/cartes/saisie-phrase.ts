import type { LangueApprise } from '../contenu/modele.js';
import { distance, jugerCanonique } from '../correction.js';
import { formeDePhrase, motsDe, phrasesDe } from './phrases.js';
import type { JugementDeCarte } from './saisie.js';
import { type IndexDesReponses, reponsesAcceptees, type UniteDeCarte } from './unites.js';

/*
 * Le jugement d'une phrase tapée, dans un cours de langue (lot LG1). Une lettre y change souvent la
 * grammaire (« einen », « einem ») : la tolérance d'une lettre fausse est plus étroite que celle d'un
 * terme (LG1-D5), et l'écran nomme le mot en cause (LG1-D6). Limites acceptées, admises et signalées : un
 * accent oublié qui fait un autre mot (« schon », « mange »), même connu du cours, car un clavier
 * français n'a pas de tréma ; et un autre temps du verbe d'une seule lettre (« tranken » pour
 * « trinken »), si ce mot-là n'est pas ailleurs dans le cours.
 */

/** La longueur d'un mot à partir de laquelle une lettre fausse y est tolérée. */
const LONGUEUR_DU_MOT = 5;

/**
 * Ce que les deux écritures d'un mot gardent en commun à la fin : la terminaison dit la grammaire. Une
 * lettre de plus en français : « parlons » et « parlions » en partagent trois.
 */
const FIN_COMMUNE: Readonly<Record<LangueApprise, number>> = { de: 3, fr: 4 };

/** La forme d'un mot, où « ue » vaut « ü » comme « ae » vaut déjà « ä ». */
function formeDuMot(mot: string): string {
  return formeDePhrase(mot).replace(/ue/g, 'ü');
}

/** Les lettres d'un mot, accents compris, sans apostrophe, « ß » et « œ » en deux lettres. */
function lettresDe(mot: string): string {
  const nu = mot.toLowerCase().normalize('NFC').replace(/['’‘]/g, '');
  return nu.replace(/ß/g, 'ss').replace(/œ/g, 'oe');
}

/** Un mot sans aucun de ses accents ni apostrophes, les digrammes gardés : « a » n'y vaut pas « ae ». */
function sansAccents(mot: string): string {
  return lettresDe(mot).normalize('NFD').replace(/\p{M}/gu, '');
}

function memeMot(a: string, b: string): boolean {
  return formeDuMot(a) === formeDuMot(b);
}

function memeMotAuxAccentsPres(a: string, b: string): boolean {
  return memeMot(a, b) || sansAccents(a) === sansAccents(b);
}

/** Le même repli, où « wuerde » et « würde » valent « wurde ». */
function sansAccentsNiDigrammes(mot: string): string {
  return sansAccents(mot).replace(/([aou])e/g, '$1');
}

/**
 * Le mot attendu, à des accents oubliés près : un accent de trop (« hätte » pour « hatte ») est une faute,
 * sauf celui d'une capitale française que le cours écrit nue (« Ecole »).
 */
function memeMotAccentsOublies(tape: string, attendu: string): boolean {
  const attendues = lettresDe(attendu);
  const telles = attendu.replace(/['’‘]/g, '');
  return (
    memeMot(tape, attendu) ||
    (sansAccents(tape) === sansAccents(attendu) &&
      [...lettresDe(tape)].every(
        (lettre, i) =>
          lettre === attendues[i] ||
          lettre === sansAccents(lettre) ||
          (/[àâçéèêî]/.test(lettre) && /\p{Lu}/u.test(telles[i])),
      ))
  );
}

/**
 * Un article, un possessif, un démonstratif, un pronom ou une négation, en allemand ou en français : y
 * changer une lettre change le sens (« keinen », « kleinen »). Les plus courts n'y sont pas, la
 * longueur les écarte déjà.
 */
function estUnMotOutil(mot: string): boolean {
  const motsOutils =
    'einen einem einer eines keine keinen keinem keiner keines meine meinen meinem meiner meines ' +
    'deine deinen deinem deiner deines seine seinen seinem seiner seines ihren ihrem ihrer ihres ' +
    'ihnen unser unsere unseren unserem unserer unseres euren eurem eurer eures diese diesen diesem ' +
    'dieser dieses jeden jedem jeder jedes jenen jenem jener jenes welche welchen welchem welcher ' +
    'welches notre votre leurs cette celle celui elles aucun aucune quelle';
  return motsOutils.split(' ').includes(mot.toLowerCase());
}

/**
 * Une faute de frappe : une lettre d'écart, dans un mot assez long dont le début et la fin sont justes.
 * Un nombre n'en a pas : un chiffre changé donne une autre heure, un autre prix.
 */
function uneLettreFausse(tape: string, attendu: string, finCommune: number): boolean {
  const [a, b] = [formeDuMot(tape), formeDuMot(attendu)];
  return (
    Math.min(a.length, b.length) >= LONGUEUR_DU_MOT &&
    ![tape, attendu].some(estUnMotOutil) &&
    !/\d/.test(tape + attendu) &&
    // Seul l'accent diffère : il est de trop, ou c'en est un autre.
    ![sansAccents(tape), sansAccentsNiDigrammes(tape)].includes(sansAccents(attendu)) &&
    a[0] === b[0] &&
    a.slice(-finCommune) === b.slice(-finCommune) &&
    distance(a, b) === 1
  );
}

/** Les phrases qu'une unité accepte, telles qu'elles s'écrivent, sa réponse d'abord. */
function phrasesAcceptees(unite: UniteDeCarte): string[] {
  // Stryker disable next-line ArrayDeclaration: la phrase que Stryker ajoute n'est celle d'aucune saisie d'un test.
  return [unite.reponse, ...(unite.reponses ?? [])].flatMap(phrasesDe);
}

/**
 * Une phrase sans ses espaces ni ses traits : « E-Mail », « E Mail » et « Email » se valent. Entre deux
 * chiffres, un trait se garde (« 2-3 » n'est pas « 23 »), et une espace devient `espace`.
 */
function dUnSeulTenant(mots: readonly string[], espace: string): string {
  return mots
    .map(formeDuMot)
    .join(' ')
    .replace(/(?<=\d)\s?[-–]\s?(?=\d)/g, '_')
    .replace(/(?<=\d)\s(?=\d)/g, espace)
    .replace(/[\s–-]/g, '');
}

/** Un numéro groupé par des traits ou par des espaces est le même ; par des espaces, il peut aussi ne pas l'être. */
function memeTenant(tapes: readonly string[], attendus: readonly string[]): boolean {
  return ['', '_'].some(
    (espace) => dUnSeulTenant(tapes, espace) === dUnSeulTenant(attendus, espace),
  );
}

/** La saisie est la phrase attendue, à des accents, à une espace, à un trait d'union ou à une lettre près. */
function fauteDeFrappe(
  tapes: readonly string[],
  phrase: string,
  finCommune: number,
  estUnMotDuCours: (mot: string) => boolean,
): boolean {
  const attendus = motsDe(phrase);
  if (memeTenant(tapes, attendus)) return true;
  if (tapes.length !== attendus.length) return false;
  if (tapes.every((mot, i) => memeMotAccentsOublies(mot, attendus[i]))) return true;
  const ecarts = tapes.flatMap((mot, i) => (memeMot(mot, attendus[i]) ? [] : [i]));
  if (ecarts.length !== 1) return false;
  const [i] = ecarts;
  return uneLettreFausse(tapes[i], attendus[i], finCommune) && !estUnMotDuCours(tapes[i]);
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
  // La réponse est dans la langue apprise au sens inverse, dans l'autre au sens direct.
  const enAllemand = (unite.langueApprise === 'de') === (unite.sens === 'inverse');
  const finCommune = FIN_COMMUNE[enAllemand ? 'de' : 'fr'];
  const frappe =
    !toutes.includes(g) &&
    phrasesAcceptees(unite).some((phrase) =>
      fauteDeFrappe(tapes, phrase, finCommune, estUnMotDuCours),
    );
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
  const autres = attendus.filter((mot, i) => !memeMotAccentsOublies(tapes[i], mot));
  // La phrase d'une autre carte, à un accent près : c'est lui qui est en cause.
  const enCause = autres.length > 0 ? autres : attendus.filter((mot, i) => !memeMot(tapes[i], mot));
  return enCause.length === 1 ? enCause[0] : undefined;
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
