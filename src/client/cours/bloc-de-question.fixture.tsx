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
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
    top: 100,
    bottom: 5000,
    height: 4900,
    width: 300,
  } as DOMRect);
  onTestFinished(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  return defiler;
}

/** Le même écran, où tout bloc tient désormais : plus rien ne dépasse, plus rien ne rétrécit. */
export function ecranOuToutTient(): void {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
    top: 100,
    bottom: 200,
    height: 100,
    width: 300,
  } as DOMRect);
}

/**
 * Le même écran, où la page a suivi la fin d'un bloc trop haut : le haut de tout bloc est sorti de
 * 50 px. Son `bas` dit s'il dépasse encore sous l'écran, ou s'il tient.
 */
export function ecranOuLeHautEstSorti(bas = 5000): void {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
    top: -50,
    bottom: bas,
    height: bas + 50,
    width: 300,
  } as DOMRect);
}

/** Rend `question` dans le cours, et la fonction qui la remplace par une autre sans la remonter. */
export function poserPuisRemplacer(question: ComponentChild, contexte: ContexteCours) {
  const { rerender } = rendreDansLeCours(question, contexte);
  return (suivante: ComponentChild) =>
    rerender(<ContexteDuCours.Provider value={contexte}>{suivante}</ContexteDuCours.Provider>);
}
