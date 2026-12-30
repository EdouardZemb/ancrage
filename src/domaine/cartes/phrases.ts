import type { Carte, LangueApprise } from '../contenu/modele.js';
import { lecturesAnglaises } from './contractions.js';
import { alternativesDeCarte, canonique } from './reponses.js';

/*
 * Les phrases d'un cours de langue (lot LG1, `langue_apprise` dans le manifeste) : ce qui se compare
 * quand on tape, choisit ou lit une phrase. Une virgule y ponctue, et ne sépare pas deux réponses.
 */

/** La langue apprise d'un cours servi, lue sans rigueur : toute autre valeur compte comme absente. */
export function lireLangueApprise(lue: unknown): LangueApprise | undefined {
  return lue === 'de' || lue === 'en' || lue === 'fr' ? lue : undefined;
}

/**
 * Une phrase sans ce qui ne s'entend pas : ni parenthèses ni guillemets, une
 * espace à la place d'une virgule, d'un point-virgule ou de deux-points, sauf entre deux chiffres.
 */
function depouiller(texte: string): string {
  return texte
    .normalize('NFC')
    .replace(/[()„“”]/g, '')
    .replace(/(?<!\d)[,;:]|[,;:](?!\d)/g, ' ');
}

/** La forme comparée d'une phrase (LG1-D4). Un point entre deux chiffres y reste : « 14.30 » vaut « 14:30 ». */
export function formeDePhrase(texte: string): string {
  const lisible = depouiller(texte).toLowerCase().replace(/[’‘]/g, '');
  return canonique(
    lisible
      .replace(/(?<=\d)\.(?=\d)/g, ':')
      .replace(/ß/g, 'ss')
      .replace(/œ/g, 'oe'),
  );
}

/**
 * Les lectures d'un texte de carte, telles qu'elles s'écrivent (LG2-D3) : plusieurs seulement dans un cours
 * d'anglais. Le verso y passe aussi : ni le français ni l'allemand n'ont de forme contractée anglaise.
 */
export function lecturesDe(texte: string, langueApprise: LangueApprise | undefined): string[] {
  return langueApprise === 'en' ? lecturesAnglaises(texte) : [texte];
}

/** L'apostrophe qui se compare : une lettre, que la forme canonique garde. */
const APOSTROPHE_GARDEE = 'ʼ';

/**
 * Une lecture où l'apostrophe d'un possesseur se garde : « frog's » et « frogs' » ne sont pas « frogs »
 * (LG2-D4). Ni le français ni l'allemand n'écrivent ces deux formes, sauf « geht's ».
 */
function garderLesPossessifs(lecture: string): string {
  return lecture
    .replace(/(?<=\p{L})['’‘](?=s(?!\p{L}))/giu, APOSTROPHE_GARDEE)
    .replace(/(?<=\p{L}s)['’‘](?=\s)/giu, APOSTROPHE_GARDEE);
}

/** Une forme comparée, sans l'apostrophe de ses possessifs. */
export function sansPossessif(forme: string): string {
  return forme.replaceAll(APOSTROPHE_GARDEE, '');
}

/** Les formes comparées d'un texte de carte, une par lecture : celles d'une phrase dans un cours de langue. */
export function formesComparees(texte: string, langueApprise: LangueApprise | undefined): string[] {
  if (langueApprise === undefined) return [canonique(texte)];
  if (langueApprise !== 'en') return [formeDePhrase(texte)];
  return lecturesAnglaises(texte).map((lecture) => formeDePhrase(garderLesPossessifs(lecture)));
}

/** La forme comparée d'un texte de carte, celle de sa première lecture. */
export function formeComparee(texte: string, langueApprise: LangueApprise | undefined): string {
  return formesComparees(texte, langueApprise)[0];
}

/**
 * Les phrases qu'un texte de carte annonce, telles qu'elles s'écrivent : ses parties séparées par une
 * barre entre deux espaces, chacune avec et sans ses parenthèses. Une parenthèse n'en est jamais une
 * à elle seule.
 */
export function phrasesDe(texte: string): string[] {
  return texte
    .split(' / ')
    .flatMap((partie) => [partie, partie.replace(/\([^)]*\)/g, ' ')])
    .filter((phrase) => formeDePhrase(phrase) !== '');
}

/** Les formes comparées des phrases qu'un texte de carte annonce. */
export function formesDesPhrases(texte: string, langueApprise: LangueApprise): Set<string> {
  return new Set(phrasesDe(texte).flatMap((phrase) => formesComparees(phrase, langueApprise)));
}

/**
 * Les réponses d'une carte, du verso au recto. Dans un cours de langue, ce sont les phrases du recto et
 * de `reponses`.
 */
export function reponsesDeCarte(
  carte: Pick<Carte, 'recto' | 'reponses'>,
  langueApprise: LangueApprise | undefined,
): Set<string> {
  if (langueApprise === undefined) return alternativesDeCarte(carte);
  const textes = [carte.recto, ...(carte.reponses ?? [])];
  return new Set(textes.flatMap((x) => [...formesDesPhrases(x, langueApprise)]));
}

/** Les mots d'une phrase, tels qu'ils s'écrivent, sans la ponctuation qui les borde. */
export function motsDe(phrase: string): string[] {
  return depouiller(phrase)
    .split(/\s/)
    .map((mot) => mot.replace(/^[-–—.!?…«»"]+|[-–—.!?…«»"]+$/g, ''))
    .filter((mot) => mot !== '');
}
