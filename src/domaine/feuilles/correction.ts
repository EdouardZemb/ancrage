import { canonique } from '../cartes/reponses.js';
import type { PhraseATrous, QuestionAChoix } from '../contenu/modele.js';
import { type Hasard, melanger } from '../hasard.js';

/*
 * Les règles de correction des feuilles (F1-D4, F1-D5, F1-D7). Le domaine parle en codes pour le
 * vrai/faux ; le client affiche les libellés.
 */

/** Les deux réponses d'une affirmation (F1-D7). */
export const VRAI = 'vrai';
export const FAUX = 'faux';

/** La forme comparée d'une saisie d'orthographe : NFC, espaces de bord retirés, internes réduits. */
function formeOrthographe(s: string): string {
  return s.normalize('NFC').trim().replace(/\s+/g, ' ');
}

/**
 * `orthographe` (F1-D4) : la casse et les accents comptent ; seuls la forme Unicode et les espaces
 * ne comptent pas. L'analyse du contenu compare de la même façon.
 */
export function egalOrthographe(saisie: string, attendue: string): boolean {
  return formeOrthographe(saisie) === formeOrthographe(attendue);
}

/**
 * La forme comparée d'un trou tapé : `canonique`, où « 4 bis 6 », « 4 – 6 » et « 4-6 » se valent, où
 * « ß » vaut « ss », et où tout autre tiret vaut une espace (V1-D1), sauf un signe moins (« auf -18 »).
 */
export function formeDuTrou(s: string): string {
  return canonique(s)
    .replace(/ß/g, 'ss')
    .replace(/(\d) ?(?:bis|[-–]) ?(?=\d)/g, '$1-')
    .replace(/([^\d\s])(?:[-–] ?| [-–] )/g, '$1 ')
    .replace(/ ?[-–] ?(?=[^\d\s])/g, ' ');
}

/**
 * Un trou (F1-D4). Sans liste, la saisie est tapée et se compare comme une carte (`canonique`), à
 * l'écriture près d'un intervalle de nombres, d'un « ß » ou d'un tiret (`formeDuTrou`) ; avec une
 * liste, elle est choisie et doit être l'option exacte.
 */
export function trouJuste(saisie: string, attendue: string, avecListe: boolean): boolean {
  return avecListe ? saisie === attendue : formeDuTrou(saisie) === formeDuTrou(attendue);
}

/**
 * Les réponses admises au trou `rang` d'une phrase qui se tape : la sienne, puis ses variantes
 * (V1-D2), lues sans rigueur : une valeur illisible n'en est pas une.
 */
export function reponsesDuTrou(phrase: PhraseATrous, rang: number): string[] {
  const listes: unknown = phrase.variantes;
  const duTrou: unknown = Array.isArray(listes) ? listes[rang] : undefined;
  const variantes = Array.isArray(duTrou) ? duTrou.filter((x) => typeof x === 'string') : [];
  return [phrase.reponses[rang], ...variantes];
}

/** Une phrase est juste si tous ses trous le sont (F1-D5) ; un nombre de saisies différent du nombre de trous la rend fausse. */
export function phraseJuste(
  saisies: readonly string[],
  phrase: PhraseATrous,
  avecListe: boolean,
): boolean {
  return (
    saisies.length === phrase.reponses.length &&
    phrase.reponses.every((attendue, rang) =>
      avecListe
        ? trouJuste(saisies[rang], attendue, true)
        : reponsesDuTrou(phrase, rang).some((admise) => trouJuste(saisies[rang], admise, false)),
    )
  );
}

/** Les options d'un QCM : la réponse et ses distracteurs, mélangés. */
export function optionsDeQcm(question: QuestionAChoix, hasard: Hasard): string[] {
  return melanger([question.reponse, ...question.distracteurs], hasard);
}
