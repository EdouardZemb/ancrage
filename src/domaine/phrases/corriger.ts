import { formesComparees } from '../cartes/phrases.js';
import { jugerLaPhrase } from '../cartes/saisie-phrase.js';
import type { IndexDesReponses, UniteDeCarte } from '../cartes/unites.js';
import type { LangueApprise } from '../contenu/modele.js';
import type { FautePrevue, PhraseComposee } from './composer.js';

/*
 * La correction d'une phrase composée (LG6-D5) : juste, une faute prévue qui a son nom et son explication,
 * ou une autre faute, que l'application ne devine pas.
 */

export interface Correction {
  juste: boolean;
  /** La faute prévue que la réponse est, s'il y en a une ; jamais si `juste`. */
  faute?: FautePrevue;
}

/**
 * Corrige ce que la personne a tapé ou choisi. Les fautes prévues passent d'abord : une lettre y change la
 * grammaire, et la tolérance d'une faute de frappe ne doit pas les pardonner. Le reste se juge comme une
 * carte du cours, dont `index` donne les mots.
 */
export function corriger(
  saisie: string,
  phrase: PhraseComposee,
  langue: LangueApprise,
  index: IndexDesReponses,
): Correction {
  const formes = (texte: string) => formesComparees(texte, langue);
  const donnees = formes(saisie);
  const estLaMeme = (reponse: string) => formes(reponse).some((forme) => donnees.includes(forme));
  if (estLaMeme(phrase.reponse)) return { juste: true };
  const faute = phrase.fautes.find(({ reponses }) => reponses.some(estLaMeme));
  if (faute !== undefined) return { juste: false, faute };
  // Ce que le jugement d'une carte lit d'elle : sa question, sa réponse et sa langue.
  const unite = {
    sens: 'inverse',
    langueApprise: langue,
    question: phrase.invite,
    reponse: phrase.reponse,
  } as UniteDeCarte;
  return { juste: jugerLaPhrase(saisie, unite, index).juste };
}
