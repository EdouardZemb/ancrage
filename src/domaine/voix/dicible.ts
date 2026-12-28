/*
 * Les réponses qui se jugent à la voix (lot E2, E2-D5) : une à trois suites de lettres. Une phrase, un
 * sigle, un nombre ou un affixe seul ne se comparent pas bien à un son : leur carte reste à l'écoute
 * ordinaire.
 */
import { canonique } from '../cartes/reponses.js';
import type { UniteDeCarte } from '../cartes/unites.js';
import { ressemblanceDEcriture } from '../seances/proximite.js';
import { VOISINES } from './jugement.js';

/** Un à trois mots, dont le premier a trois lettres au moins ; pas deux capitales de suite. */
const DICIBLE = /^(?!.*\p{Lu}{2})\p{L}{3,}(?:[ -]\p{L}+){0,2}$/u;

/**
 * Les écritures dicibles de la réponse d'une carte : sans parenthèses, une par côté d'une barre, et
 * celles que l'auteur accepte. Vide si aucune ne se dit.
 */
export function reponsesDicibles({
  reponse,
  reponses = [],
}: Pick<UniteDeCarte, 'reponse' | 'reponses'>): string[] {
  const ecritures = [reponse, ...reponses].flatMap((texte) =>
    texte
      .replace(/\([^)]*\)/g, '')
      .split('/')
      .map((ecriture) => ecriture.replace(/[.!?]/g, '').trim()),
  );
  return [...new Set(ecritures)].filter((ecriture) => DICIBLE.test(ecriture));
}

/**
 * Les réponses du cours qui s'écrivent le plus comme les `attendues`, sans les attendues elles-mêmes,
 * quelle que soit leur graphie : ce sont celles que l'oreille confondrait.
 */
export function voisinesDe(attendues: readonly string[], toutes: readonly string[]): string[] {
  const acceptees = new Set(attendues.map(canonique));
  return toutes
    .filter((autre) => !acceptees.has(canonique(autre)))
    .map((autre) => ({
      autre,
      proche: Math.max(...attendues.map((a) => ressemblanceDEcriture(a, autre))),
    }))
    .sort((a, b) => b.proche - a.proche)
    .slice(0, VOISINES)
    .map(({ autre }) => autre);
}
