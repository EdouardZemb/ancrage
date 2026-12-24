import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { PhraseATrous } from '../contenu/modele.js';
import { contexteDe, phrasesDAvant } from './contexte.js';

/*
 * NE PAS METTRE DE `describe` DANS CE FICHIER : voir le commentaire de `../acces.test.ts` (Stryker
 * ne retrouve pas un test placé dans une suite).
 *
 * Données factices, écrites à la main (invariant 7).
 */

const phrase = (texte: string, ...reponses: string[]): PhraseATrous => ({
  id: `p-${texte.slice(0, 5)}`,
  texte,
  reponses,
  statut: 'source',
});

const PATE = phrase('Den Teig knetest du in einer ___.', 'Schüssel');
const OFEN = phrase('Der ___ steht neben dem ___.', 'Ofen', 'Herd');

/** Les textes qui précèdent `texte`, écrit après la pâte. */
const avant = (texte: string) => phrasesDAvant([PATE, phrase(texte, 'x')], 1);

it('une_phrase_qui_renvoie_a_la_precedente_la_prend', () => {
  for (const texte of [
    'Dort ruht er unter einem ___.',
    'Sie steht auf dem ___.',
    'Von dort kommt er in den ___.',
    'Diese Arbeit dauert ___ Minuten.',
    'Ihr Rand ist ___.',
    'Es wird ___ gerührt.',
    '«Darauf kommt ___.»',
    "C'est un ___.",
    'In der ___ wird er zugedeckt.',
    'Elle se range dans le ___.',
    'Ce plat se sert ___.',
  ]) {
    expect(avant(texte), texte).toEqual([PATE]);
  }
});

it('un_possessif_renvoie_en_tete_de_phrase', () => {
  for (const mot of [
    'Ihr',
    'Ihre',
    'Ihrem',
    'Ihren',
    'Ihrer',
    'Seine',
    'Seinem',
    'Seinen',
    'Seiner',
    'Leur',
    'Leurs',
    'Son',
    'Sa',
    'Ses',
  ]) {
    expect(avant(`${mot} Rand ist ___.`), mot).toEqual([PATE]);
    expect(avant(`Der Topf mit ${mot} Rand ist ___.`), mot).toEqual([]);
  }
});

it('une_phrase_qui_se_suffit_ne_prend_rien', () => {
  for (const texte of [
    'Das ___ schneidet Brot.',
    'Dortmunder Brot ist ___.',
    'Die ___ kocht.',
    'Die Pfannen hängen mit ihrem Griff am ___.',
    // Le renvoi vise un mot de la même phrase.
    'Der Mixer ist ein ___: Er zerkleinert Obst.',
    'Zwiebeln schneidest du fein, da sie sonst ___ bleiben.',
    'Der Mixer läuft. Er ist ___.',
  ]) {
    expect(avant(texte), texte).toEqual([]);
  }
});

it('la_premiere_phrase_n_a_rien_avant_elle', () => {
  const dort = phrase('Dort steht der ___.', 'Topf');
  expect(phrasesDAvant([dort], 0)).toEqual([]);
  // Une première phrase qui renvoie à rien reste le début du contexte de la suivante.
  expect(phrasesDAvant([dort, phrase('Er ist ___.', 'rund')], 1)).toEqual([dort]);
});

it('on_remonte_tant_que_la_phrase_d_avant_renvoie_aussi', () => {
  const dort = phrase('Dort geht er ___.', 'auf');
  const phrases = [OFEN, PATE, dort, phrase('Danach kommt er in den ___.', 'Ofen')];
  expect(phrasesDAvant(phrases, 3)).toEqual([PATE, dort]);
});

it('le_contexte_remplit_les_trous_dans_l_ordre', () => {
  expect(contexteDe([OFEN, PATE], [], [])).toBe(
    'Der Ofen steht neben dem Herd. Den Teig knetest du in einer Schüssel.',
  );
});

it('le_contexte_cache_un_trou_dont_une_question_demande_la_reponse', () => {
  expect(contexteDe([OFEN], ['herd'], [])).toBe('Der Ofen steht neben dem ….');
  // Une réponse qui n'est pas celle d'un trou reste dans le texte écrit.
  expect(contexteDe([PATE], ['Teig'], [])).toBe('Den Teig knetest du in einer Schüssel.');
});

it('le_contexte_cache_partout_la_reponse_d_une_phrase_a_trou', () => {
  expect(contexteDe([PATE], [], ['Teig'])).toBe('Den … knetest du in einer Schüssel.');
  expect(contexteDe([OFEN], [], ['herd', 'Der'])).toBe('… Ofen steht neben dem ….');
  // En mots entiers, et tel quel : un point n'est pas un joker.
  expect(contexteDe([PATE], [], ['Te', 'eig', 'T.ig'])).toBe(
    'Den Teig knetest du in einer Schüssel.',
  );
  // Au milieu d'une réponse de plusieurs mots aussi, et deux fois de suite.
  const deux = phrase('Nimm ___ (gut).', 'Mehl Mehl und Ei');
  expect(contexteDe([deux], [], ['Mehl'])).toBe('Nimm … … und Ei (gut).');
  expect(contexteDe([deux], [], ['(gut)'])).toBe('Nimm Mehl Mehl und Ei ….');
});

it('aucun_regard_en_arriere_que_safari_16_3_refuserait', () => {
  for (const fichier of ['contexte.ts', 'correction.ts']) {
    const source = readFileSync(new URL(fichier, import.meta.url), 'utf8');
    expect(source, fichier).toContain('.replace(');
    expect(source, fichier).not.toMatch(/\(\?<[=!]/);
  }
});
