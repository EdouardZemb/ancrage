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

/** « 8:30 », « 8.30 Uhr » et « 8.30 bis 9 Uhr » se disent « 8 Uhr 30 ». */
function heureAllemande(texte: string): string {
  return texte.replace(
    /(?<!\d)(\d{1,2})(?::(\d\d)(?:\sUhr)?|\.(\d\d)(?:\sUhr|(?=\sbis\s[\d.]+\sUhr)))(?!\d)/g,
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
 * « der 3. Mai » se dit « der dritte Mai », mais « mit der dritten », « Ende der dritten ». Le nominatif
 * ne se lit que devant un mois, en tête de phrase, après une virgule ou après « ist » ; `texteAllemand`
 * donne l'autre forme après une préposition ou un nom. Ailleurs, rien ne dit lequel des deux : `undefined`.
 */
function dateAuNominatif(texte: string): string | undefined {
  const preposition =
    /^(?:in|an|auf|mit|von|zu|bei|aus|nach|seit|vor|hinter|neben|unter|über|während|wegen|ab|laut|statt|trotz|gegenüber|au(?:ss|ß)er|nahe|anfang|mitte|ende)$/i;
  const etre = /^(?:ist|war|wird)$/i;
  const devantUnMois =
    /(?<!\p{L})(der)\s([1-9]\d?)\.(?=\s(?:Januar|Februar|März|April|Mai|Juni|Juli|August|(?:\p{L}+em|Okto)ber)(?![\p{L}-]))/giu;
  let sur = true;
  const moisDits = texte.replace(
    devantUnMois,
    (_tout, der: string, jour: string) => `${der} ${ordinal(jour)}e`,
  );
  const dit = moisDits.replace(
    /(?<![\p{L}\d])(?:([\p{L}\d]+)\s)?(der)\s([1-9]\d?)\.(?=\s)/giu,
    (tout, avant: string | undefined, der: string, nombre: string, rang: number) => {
      if (avant === undefined) return `${der} ${ordinal(nombre)}e`;
      if (etre.test(avant)) return `${avant} ${der} ${ordinal(nombre)}e`;
      // En tête de phrase, la majuscule ne dit plus si le mot est un nom.
      const nom = /^\p{Lu}/u.test(avant) && !/(?:^|[.?!:—]\s)$/.test(moisDits.slice(0, rang));
      sur &&= nom || preposition.test(avant);
      return tout;
    },
  );
  return sur ? dit : undefined;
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

function phraseAllemande(texte: string): string | undefined {
  const date = dateAuNominatif(heureAllemande(texte));
  return date === undefined ? undefined : texteAllemand(date);
}

/** Une annotation que la voix lirait telle quelle : « un(e) », ou une abréviation inconnue, « (adj.) ». */
function annotee(texte: string, connues: string): boolean {
  return new RegExp(`\\p{L}\\(|\\((?!(?:${connues})\\.\\))\\p{L}+\\.\\)`, 'u').test(texte);
}

/** Le texte que la voix dit pour une phrase, ou `undefined` s'il garde quelque chose d'indicible. */
export function phraseDite(texte: string, langue: LangueApprise): string | undefined {
  const sansGuillemets = texte.normalize('NFC').replace(/[«»„“”"]/g, '');
  if (
    annotee(
      sansGuillemets,
      langue === 'de' ? 'm|f|n|Pl|Sg|usw|etc|bzw|ca|engl|dt|lat' : 'm|f|pl|plur|sg|sing|etc|env',
    )
  )
    return undefined;
  const dit =
    langue === 'de'
      ? phraseAllemande(sansGuillemets)
      : motsFrancais(heureFrancaise(sansGuillemets.replace(/\s+/g, ' ')));
  if (dit === undefined) return undefined;
  // Un nombre collé à des lettres n'a pas de lecture sûre en français (« 2e »).
  if (langue === 'fr' && /\d\p{L}/u.test(dit)) return undefined;
  return finirLeTexte(dit.replace(/(?<=[.?!])\s?,/g, ''), indicible);
}
