import type { Carte, LangueApprise } from '../contenu/modele.js';
import { alternativesDeCarte, canonique } from './reponses.js';

/*
 * Les phrases d'un cours de langue (lot LG1, `langue_apprise` dans le manifeste) : ce qui se compare
 * quand on tape, choisit ou lit une phrase. Une virgule y ponctue, et ne sépare pas deux réponses.
 */

/** La langue apprise d'un cours servi, lue sans rigueur : toute autre valeur compte comme absente. */
export function lireLangueApprise(lue: unknown): LangueApprise | undefined {
  return lue === 'de' || lue === 'fr' ? lue : undefined;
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

/** La forme comparée d'un texte de carte : celle d'une phrase dans un cours de langue. */
export function formeComparee(texte: string, langueApprise: LangueApprise | undefined): string {
  return langueApprise === undefined ? canonique(texte) : formeDePhrase(texte);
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
export function formesDesPhrases(texte: string): Set<string> {
  return new Set(phrasesDe(texte).map(formeDePhrase));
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
  return new Set([carte.recto, ...(carte.reponses ?? [])].flatMap((x) => [...formesDesPhrases(x)]));
}

/** Les mots d'une phrase, tels qu'ils s'écrivent, sans la ponctuation qui les borde. */
export function motsDe(phrase: string): string[] {
  return depouiller(phrase)
    .split(/\s/)
    .map((mot) => mot.replace(/^[-–—.!?…«»"]+|[-–—.!?…«»"]+$/g, ''))
    .filter((mot) => mot !== '');
}
