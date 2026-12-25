import { canonique } from './reponses.js';

/*
 * Ce que dit une définition, en morceaux qui se comparent (lot F2, F2-D2) : deux cartes qui ont un
 * morceau en commun ne peuvent pas servir de mauvaise réponse l'une à l'autre.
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
export function glosesDe(definition: string): ReadonlySet<string> {
  return parties(teteDe(definition).replace(/\([^)]*\)/g, ' '));
}

/** Les formes d'un terme : ses parties, parenthèses gardées, qui distinguent parfois deux termes. */
export function formesDuTerme(terme: string): ReadonlySet<string> {
  return parties(teteDe(terme));
}

/**
 * Toutes les parties de `texte` sont dans `definition` : il ne dit rien de faux. Sa parenthèse
 * compte, qui peut faire toute la faute (« Topf (Plural) »). À une question qui attend une liste
 * (`enEntier`), une liste incomplète est fausse : il les faut toutes.
 */
export function ditLaMemeChose(texte: string, definition: string, enEntier: boolean): boolean {
  const entieres = formesDuTerme(definition);
  const nues = glosesDe(definition);
  const gloses = glosesDe(texte);
  if (enEntier && ![...nues].every((glose) => gloses.has(glose))) return false;
  return [...formesDuTerme(texte)].every((partie) => entieres.has(partie) || nues.has(partie));
}

/** Deux définitions ont une glose en commun : le sens de l'une est aussi celui de l'autre. */
export function ontUneGloseCommune(a: string, b: string): boolean {
  const gloses = glosesDe(b);
  return [...glosesDe(a)].some((glose) => gloses.has(glose));
}
