import { formesDuTerme, glosesDe, teteDe } from '../cartes/gloses.js';
import { formesComparees } from '../cartes/phrases.js';
import { canonique } from '../cartes/reponses.js';
import type { UniteDeCarte } from '../cartes/unites.js';
import { empreinte } from '../musique/extrait.js';

/*
 * Ce qui rapproche deux unités de carte (lot F2) : la ressemblance de leurs textes, qui fait un bon
 * piège, et le terme ou la définition qu'elles partagent, qui en ferait une réponse juste.
 */

/** Les paires de lettres d'un texte canonique, les bords de chaque mot compris. */
export function pairesDeLettres(texte: string): ReadonlySet<string> {
  const paires = new Set<string>();
  for (const [mot] of canonique(teteDe(texte)).matchAll(/[\p{L}\p{N}]+/gu)) {
    const borde = `^${mot}$`;
    for (let i = 1; i < borde.length; i++) paires.add(borde.slice(i - 1, i + 1));
  }
  return paires;
}

/** Le coefficient de Dice de deux ensembles : 0 sans élément commun, 1 s'ils sont égaux. */
export function dice(a: ReadonlySet<string>, b: ReadonlySet<string>): number {
  let communs = 0;
  for (const x of a) if (b.has(x)) communs++;
  return communs === 0 ? 0 : (2 * communs) / (a.size + b.size);
}

interface Traits {
  /** Les formes comparées de la réponse, une par lecture. */
  formes: readonly string[];
  question: ReadonlySet<string>;
  reponse: ReadonlySet<string>;
  terme: ReadonlySet<string>;
  /** Les formes du terme sans leurs parenthèses. */
  termeNu: ReadonlySet<string>;
  definition: ReadonlySet<string>;
}

/** Un examen compare chaque question à tout un cours : les traits d'une unité se calculent une fois. */
const TRAITS = new WeakMap<UniteDeCarte, Traits>();

function traitsDe(unite: UniteDeCarte): Traits {
  const connus = TRAITS.get(unite);
  // Stryker disable next-line ConditionalExpression: seul `false` est équivalent, les traits se recalculent à l'identique, plus lentement. `true` est tué par tout tirage
  if (connus !== undefined) return connus;
  const { langueApprise } = unite;
  // Le terme est la question d'une directe, la réponse d'une inverse.
  const [terme, definition] =
    unite.sens === 'direct' ? [unite.question, unite.reponse] : [unite.reponse, unite.question];
  const termes = [terme, ...(unite.reponses ?? unite.autresTermes ?? [])];
  const traits = {
    formes: formesComparees(unite.reponse, langueApprise),
    question: pairesDeLettres(unite.question),
    reponse: pairesDeLettres(unite.reponse),
    terme: new Set(termes.flatMap((x) => [...formesDuTerme(x, langueApprise)])),
    termeNu: new Set(termes.flatMap((x) => [...glosesDe(x, langueApprise)])),
    definition: glosesDe(definition, langueApprise),
  };
  // Stryker disable next-line CallExpression: équivalent, sans la garde les traits se recalculent à l'identique, plus lentement
  TRAITS.set(unite, traits);
  return traits;
}

/** Les formes comparées de la réponse d'une unité : plusieurs si elle se lit de plusieurs façons. */
export function formesDeLaReponse(unite: UniteDeCarte): readonly string[] {
  return traitsDe(unite).formes;
}

/**
 * La ressemblance de deux unités du même sens, de 0 à 1 (F2-D1) : la plus grande des deux, entre
 * leurs questions et entre leurs réponses.
 */
export function proximite(a: UniteDeCarte, b: UniteDeCarte): number {
  const [x, y] = [traitsDe(a), traitsDe(b)];
  return Math.max(dice(x.question, y.question), dice(x.reponse, y.reponse));
}

function ontUnElementCommun(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
  for (const x of a) if (b.has(x)) return true;
  return false;
}

/**
 * Deux unités du même sens partagent une forme de leur terme ou une glose de leur définition
 * (F2-D2) : la réponse de l'une serait juste pour l'autre. Une parenthèse distingue deux termes
 * (« Topf (rund) », « Topf (eckig) »), mais pas un terme du même sans parenthèse.
 */
export function seRecouvrent(a: UniteDeCarte, b: UniteDeCarte): boolean {
  const [x, y] = [traitsDe(a), traitsDe(b)];
  const [p, q] = [a.musique?.question, b.musique?.question];
  // Deux portées sous le même recto sont deux questions (MU1-D16) : l'extrait y tient lieu de terme.
  if (p !== undefined && q !== undefined) {
    return empreinte(p) === empreinte(q) || ontUnElementCommun(x.definition, y.definition);
  }
  return (
    ontUnElementCommun(x.terme, y.terme) ||
    ontUnElementCommun(x.terme, y.termeNu) ||
    ontUnElementCommun(x.termeNu, y.terme) ||
    ontUnElementCommun(x.definition, y.definition)
  );
}
