import type { ValeurSaisie } from './saisies.js';

/*
 * Où en est chaque étape d'une fiche ouverte : la barre des étapes le montre, le dernier écran
 * nomme celles qui restent, et une fiche à venir se rouvre à la première qui n'est pas finie.
 */

/** Une étape : aucun, une partie ou tous ses éléments sont faits. */
export type EtatDEtape = 'ouverte' | 'entamee' | 'faite';

/** Un élément : fait, commencé (des trous dont un manque), ou pas encore touché. */
export type EtatDElement = 'fait' | 'commence' | 'vide';

/** L'état d'une étape d'après ceux de ses éléments. Une étape a toujours au moins un élément. */
export function etatDEtape(elements: readonly EtatDElement[]): EtatDEtape {
  if (elements.every((etat) => etat === 'fait')) return 'faite';
  return elements.every((etat) => etat === 'vide') ? 'ouverte' : 'entamee';
}

/** L'état d'un élément de fiche à venir : une phrase à trous n'est faite que tous ses trous remplis. */
export function etatDeSaisie(valeur: ValeurSaisie | undefined): EtatDElement {
  if (valeur === undefined) return 'vide';
  if (Array.isArray(valeur) && valeur.some((trou) => trou.trim() === '')) return 'commence';
  return 'fait';
}

/** Les numéros, à partir de 1, des étapes qui ne sont pas finies. */
export function etapesOuvertes(etapes: readonly EtatDEtape[]): number[] {
  return etapes.flatMap((etat, rang) => (etat === 'faite' ? [] : [rang + 1]));
}
