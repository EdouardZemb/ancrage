import type { LangueApprise } from '../contenu/modele.js';
import { formesDesPhrases } from './phrases.js';
import { canonique } from './reponses.js';

/*
 * Ce que dit une définition, en morceaux qui se comparent (lot F2, F2-D2) : deux cartes qui ont un
 * morceau en commun ne peuvent pas servir de mauvaise réponse l'une à l'autre. Dans un cours de
 * langue, une phrase ne se coupe pas : ses virgules la ponctuent (LG1-D4).
 */

/** Ce qui suit ce tiret est un exemple ou une remarque ; entre parenthèses, il ne coupe rien. */
const SEPARATEUR = / – (?![^(]*\))/;

/** La tête d'un texte : ce qui précède « – ». */
export function teteDe(texte: string): string {
  return texte.split(SEPARATEUR)[0];
}

/** Une virgule ou une barre entre parenthèses ne sépare rien, ni la virgule d'un nombre. */
const SEPARATIONS = /(?:[;/]|,(?!\d))(?![^(]*\))/;

function parties(texte: string): ReadonlySet<string> {
  const formes = texte.split(SEPARATIONS).map(canonique);
  return new Set(formes.filter((forme) => forme !== ''));
}

/** Les gloses d'une définition : les parties de sa tête, hors parenthèses. */
export function glosesDe(definition: string, langueApprise?: LangueApprise): ReadonlySet<string> {
  if (langueApprise !== undefined) return formesDesPhrases(teteDe(definition), langueApprise);
  return parties(teteDe(definition).replace(/\([^)]*\)/g, ' '));
}

/** Les formes d'un terme : ses parties, parenthèses gardées, qui distinguent parfois deux termes. */
export function formesDuTerme(terme: string, langueApprise?: LangueApprise): ReadonlySet<string> {
  if (langueApprise !== undefined) return formesDesPhrases(teteDe(terme), langueApprise);
  return parties(teteDe(terme));
}

/**
 * Toutes les parties de `texte` sont dans `definition` : il ne dit rien de faux. Sa parenthèse
 * compte, qui peut faire toute la faute (« Topf (Plural) »). À une question qui attend une liste
 * (`enEntier`), une liste incomplète est fausse : il les faut toutes.
 */
export function ditLaMemeChose(
  texte: string,
  definition: string,
  enEntier: boolean,
  langueApprise?: LangueApprise,
): boolean {
  const entieres = formesDuTerme(definition, langueApprise);
  const nues = glosesDe(definition, langueApprise);
  const gloses = glosesDe(texte, langueApprise);
  if (enEntier && ![...nues].every((glose) => gloses.has(glose))) return false;
  return [...formesDuTerme(texte, langueApprise)].every(
    (partie) => entieres.has(partie) || nues.has(partie),
  );
}

/** Deux définitions ont une glose en commun : le sens de l'une est aussi celui de l'autre. */
export function ontUneGloseCommune(a: string, b: string): boolean {
  const gloses = glosesDe(b);
  return [...glosesDe(a)].some((glose) => gloses.has(glose));
}
