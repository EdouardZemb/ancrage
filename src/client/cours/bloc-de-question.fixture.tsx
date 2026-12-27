/*
 * Ce que les tests des questions lisent de leur bloc (U2-D17) : ce qu'il porte, et les moments où
 * la page se replace. happy-dom ne calcule aucune mise en page et répond faux à la règle tactile :
 * l'écran se pose à la main. Exclu de la construction, comme tout `*.fixture.*`.
 */
import type { ComponentChild } from 'preact';
import { type Mock, onTestFinished, vi } from 'vitest';
import { rendreDansLeCours } from './contexte-cours.fixture.js';
import { type ContexteCours, ContexteDuCours } from './contexte-cours.js';

/** Les blocs de question rendus : une question n'en rend qu'un. */
export function blocs(): Element[] {
  return [...document.querySelectorAll('.bloc-question')];
}

/** La classe de chaque élément que porte le bloc de la question, dans l'ordre du document. */
export function elementsDuBloc(): string[] {
  return blocs().flatMap((bloc) => [...bloc.children].map((element) => element.className));
}

/**
 * Un écran tactile où tout bloc dépasse : chaque moment neuf d'une question fait défiler la page
 * une fois. Rend l'espion du défilement ; l'écran est rendu à la fin du test.
 */
export function ecranOuToutDepasse(): Mock {
  const defiler = vi.fn();
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  vi.stubGlobal('scrollTo', defiler);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    top: 100,
    bottom: 5000,
    height: 4900,
  } as DOMRect);
  onTestFinished(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  return defiler;
}

/** Rend `question` dans le cours, et la fonction qui la remplace par une autre sans la remonter. */
export function poserPuisRemplacer(question: ComponentChild, contexte: ContexteCours) {
  const { rerender } = rendreDansLeCours(question, contexte);
  return (suivante: ComponentChild) =>
    rerender(<ContexteDuCours.Provider value={contexte}>{suivante}</ContexteDuCours.Provider>);
}
