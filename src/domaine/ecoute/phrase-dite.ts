/*
 * Ce que la voix dit d'une phrase, dans un cours de langue (lot LG1, LG1-D7). La voix allemande suit
 * les règles d'un terme (`texte-dit.ts`), à une près : une phrase courte en suit une autre (« Guten
 * Tag. Ich heisse … »), et un mot seul peut finir par un point. La voix française a ses propres mots.
 */
import type { LangueApprise } from '../contenu/modele.js';
import { finirLeTexte, ordinal, texteAllemand } from './texte-dit.js';

/**
 * Un signe que la voix ne dirait pas, ou un point qui ne finit pas une phrase : après une initiale,
 * une suite de consonnes ou un nombre, ou devant une virgule, une minuscule ou un chiffre.
 */
function indicible(texte: string): boolean {
  return (
    /[^\p{Script=Latin}\d\s.,;:?!'’-]/u.test(texte) ||
    /(?<!\p{L})\p{L}\./u.test(texte) ||
    /(?<!\p{L})[b-df-hj-np-tv-xz]{2,3}\./iu.test(texte) ||
    /\d\.[\s,;:]|\p{L}\.(?:[,;:]|\s[\p{Ll}\d])/u.test(texte)
  );
}

/** « 8:30 » et « 8.30 Uhr » se disent « 8 Uhr 30 ». */
function heureAllemande(texte: string): string {
  return texte.replace(
    /(?<!\d)(\d{1,2})(?::(\d\d)(?:\sUhr)?|\.(\d\d)\sUhr)(?!\d)/g,
    (_tout, heures: string, minutes: string | undefined, apresUnPoint: string | undefined) =>
      heureDite(heures, 'Uhr', minutes ?? apresUnPoint),
  );
}

/** Les minutes se disent sans leur zéro, et une heure ronde sans minutes. */
function heureDite(heures: string, mot: string, minutes: string | undefined): string {
  const reste = Number(minutes ?? 0);
  return `${Number(heures)} ${mot}${reste === 0 ? '' : ` ${reste}`}`;
}

/**
 * « der 3. Mai » se dit « der dritte Mai ». `texteAllemand` lui donnerait la terminaison d'après une
 * préposition ou un nom (« mit der dritten », « Ende der dritten »), qui reste la sienne.
 */
function dateAuNominatif(texte: string): string {
  const preposition =
    /^(?:in|an|auf|mit|von|zu|bei|aus|nach|seit|vor|hinter|neben|unter|über|während|wegen)\s/i;
  const nom = /^(?!(?:Ist|War)\s)\p{Lu}/u;
  return texte.replace(
    /(?<!\p{L})(\p{L}+\s)?(der)\s([1-9]\d?)\.(?=\s)/giu,
    (tout, avant = '', der: string, nombre: string) =>
      preposition.test(avant) || nom.test(avant) ? tout : `${avant}${der} ${ordinal(nombre)}e`,
  );
}

/** « 8 h 30 », « 8h30 » et « 8:30 » se disent « 8 heures 30 ». */
function heureFrancaise(texte: string): string {
  return texte.replace(
    /(?<!\d)(\d{1,2})(?:\s?h(?:\s?(\d\d))?|:(\d\d))(?![\p{L}\d])/gu,
    (_tout, heures: string, apresH: string | undefined, apresDeuxPoints: string | undefined) =>
      heureDite(heures, Number(heures) < 2 ? 'heure' : 'heures', apresH ?? apresDeuxPoints),
  );
}

/** Ce qu'une phrase française écrit autrement qu'elle ne le dit. L'ordre compte. */
function motsFrancais(texte: string): string {
  const remplacements: readonly (readonly [RegExp, string])[] = [
    [/(?<!\p{L})p\.\s?ex\./gu, 'par exemple'],
    [/(?<!\p{L})etc\./gu, 'et cetera'],
    [/(?<!\p{L})env\./gu, 'environ'],
    [/(?<!\p{L})(?:qqch|qch)\.?(?!\p{L})/gu, 'quelque chose'],
    [/(?<!\p{L})qqn\.?(?!\p{L})/gu, 'quelqu’un'],
    [/(?<!\p{L})M\.\s(?=\p{Lu})/gu, 'monsieur '],
    [/(?<!\p{L})Mme(?!\p{L})/gu, 'madame'],
    [/\(m\.\)/g, '(masculin)'],
    [/\(f\.\)/g, '(féminin)'],
    [/\((?:pl|plur)\.\)/g, '(pluriel)'],
    [/\((?:sg|sing)\.\)/g, '(singulier)'],
    [/(?<!\d)1er(?!\p{L})/gu, 'premier'],
    [/(?<!\d)1re(?!\p{L})/gu, 'première'],
    [/%/g, ' pour cent'],
    [/€/g, ' euros'],
    [/\+/g, ' plus '],
    [/=/g, ' veut dire '],
    [/[()[\]/→–—…]/g, ', '],
  ];
  return remplacements.reduce((dit, [signe, mots]) => dit.replace(signe, mots), texte);
}

/** Le texte que la voix dit pour une phrase, ou `undefined` s'il garde quelque chose d'indicible. */
export function phraseDite(texte: string, langue: LangueApprise): string | undefined {
  const sansGuillemets = texte.normalize('NFC').replace(/[«»„“”"]/g, '');
  const dit =
    langue === 'de'
      ? texteAllemand(dateAuNominatif(heureAllemande(sansGuillemets)))
      : motsFrancais(heureFrancaise(sansGuillemets.replace(/\s+/g, ' ')));
  // Un nombre collé à des lettres n'a pas de lecture sûre en français (« 2e »).
  if (langue === 'fr' && /\d\p{L}/u.test(dit)) return undefined;
  return finirLeTexte(dit.replace(/(?<=[.?!])\s?,/g, ''), indicible);
}
