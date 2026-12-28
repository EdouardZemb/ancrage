import { pointsDeLaDefinition } from '../cartes/definition.js';
import { canonique } from '../cartes/reponses.js';
import { type Analyse, aDesDoublons, signaler } from './analyse-commun.js';
import type { Carte, DefinitionEnPoints, LangueApprise } from './modele.js';

interface DefinitionEcrite {
  indispensables: string[];
  en_plus?: string[];
  a_ne_pas_dire?: { texte: string; pourquoi?: string }[];
}

/** La définition en points d'une carte (N6-D1, N6-D2). Aucun message ne cite un texte du cours. */
export function resoudreDefinition(
  analyse: Analyse,
  fichier: string,
  lieu: string,
  { recto, verso }: Pick<Carte, 'recto' | 'verso'>,
  ecrite: DefinitionEcrite,
  langueApprise: LangueApprise | undefined,
): DefinitionEnPoints {
  const { indispensables, en_plus: enPlus, a_ne_pas_dire: aNePasDire } = ecrite;
  const definition: DefinitionEnPoints = {
    indispensables,
    ...(enPlus === undefined ? {} : { enPlus }),
    ...(aNePasDire === undefined ? {} : { aNePasDire }),
  };
  const refuser = (message: string) => signaler(analyse, fichier, lieu, message);
  if (langueApprise !== undefined) {
    refuser("Dans un cours de langue, le verso est une traduction : il n'a pas de points.");
  }
  const formes = pointsDeLaDefinition(definition).map(({ texte }) => canonique(texte));
  if (aDesDoublons(formes)) refuser('Points en double.');
  if (formes.includes(canonique(recto)) || formes.includes(canonique(verso))) {
    refuser('Un point répète le recto ou le verso de sa carte.');
  }
  return definition;
}
