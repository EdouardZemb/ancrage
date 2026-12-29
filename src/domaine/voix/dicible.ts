/*
 * Les réponses qui se jugent à la voix (lot E2, E2-D5) : une à trois suites de lettres. Une phrase, un
 * sigle, un nombre ou un affixe seul ne se comparent pas bien à un son : leur carte reste à l'écoute
 * ordinaire, hors d'une séance à voix haute.
 */
import { canonique } from '../cartes/reponses.js';
import { reponsesAcceptees, type UniteDeCarte } from '../cartes/unites.js';
import type { CoursPrepare } from '../cours/prepare.js';
import { avecEszett } from '../ecoute/texte-dit.js';
import { dice, pairesDeLettres } from '../seances/proximite.js';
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
 * quelle que soit leur graphie : ce sont celles que l'oreille confondrait. `toutes` les donne avec leurs
 * paires de lettres, comptées une fois pour le cours.
 */
export function voisinesDe(
  attendues: readonly string[],
  toutes: ReadonlyMap<string, ReadonlySet<string>>,
  estAcceptee = (autre: string) => attendues.some((a) => canonique(a) === canonique(autre)),
): string[] {
  const siennes = attendues.map(pairesDeLettres);
  return [...toutes]
    .map(([autre, paires]) => ({ autre, proche: Math.max(...siennes.map((a) => dice(a, paires))) }))
    .sort((a, b) => b.proche - a.proche)
    .map(({ autre }) => autre)
    .filter((autre) => !estAcceptee(autre))
    .slice(0, VOISINES);
}

/** Ce que la personne doit dire, et ce que l'oreille confondrait avec. */
export interface ADire {
  attendues: string[];
  voisines: string[];
}

/**
 * La réponse d'une carte est en allemand, la seule langue du modèle. Dans un cours de langue, une
 * inverse fait dire la langue apprise, et une directe, l'autre.
 */
const enAllemand = ({ sens, langueApprise }: UniteDeCarte, langue: string): boolean =>
  langueApprise === undefined ? langue === 'de' : (langueApprise === 'de') === (sens === 'inverse');

/** Les réponses d'une carte qui se jugent à la voix ; vide pour une carte qui n'en a pas. */
export const reponsesADire = (unite: UniteDeCarte, langue: string): string[] =>
  enAllemand(unite, langue) ? reponsesDicibles(unite) : [];

/** Un texte écrit à la suisse vaut aussi avec ses « ß » : le modèle écrit l'allemand d'Allemagne. */
const graphies = (termes: readonly string[]): string[] => [
  ...new Set(termes.flatMap((terme) => [terme, avecEszett(terme)])),
];

/**
 * Ce que chaque carte d'un cours fait dire ; `undefined` pour une carte qui n'est pas à dire.
 * Les autres réponses acceptées à la même question ne sont pas des voisines.
 */
export function cartesADire({
  cours,
  unites,
  index,
}: Pick<CoursPrepare, 'unites' | 'index'> & { cours: { langue: string } }): (
  unite: UniteDeCarte,
) => ADire | undefined {
  const reponsesDe = (unite: UniteDeCarte) => reponsesADire(unite, cours.langue);
  const toutes = new Map(unites.flatMap(reponsesDe).map((r) => [r, pairesDeLettres(r)]));
  return (unite) => {
    const attendues = reponsesDe(unite);
    if (attendues.length === 0) return undefined;
    const acceptees = reponsesAcceptees(unite, index);
    const voisines = voisinesDe(attendues, toutes, (autre) => acceptees.has(canonique(autre)));
    return { attendues: graphies(attendues), voisines: graphies(voisines) };
  };
}
