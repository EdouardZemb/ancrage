/*
 * Ce que les tests des questions lisent de la barre de réponse (U2-D13, U2-D14) : les barres
 * rendues, les boutons qu'elles portent, et la place que la page leur garde. happy-dom ne calcule
 * aucune mise en page : la place se pose à la main. Exclu de la construction, comme tout
 * `*.fixture.*`.
 */
import { PLACE_DE_LA_BARRE } from './composants-cours.js';

/** Les barres de réponse rendues : une question n'en rend qu'une à la fois. */
export function barres(): Element[] {
  return [...document.querySelectorAll('.barre-reponse')];
}

/** Le texte des boutons que portent les barres, dans l'ordre du document. */
export function boutonsDeLaBarre(): string[] {
  return barres().flatMap((barre) =>
    [...barre.querySelectorAll('button')].map((bouton) => bouton.textContent ?? ''),
  );
}

/** La place que la page garde à la barre, lue sur sa racine ; vide quand elle n'en garde pas. */
export function placeGardee(): string {
  return document.documentElement.style.getPropertyValue(PLACE_DE_LA_BARRE);
}

/** Pose une place gardée, comme une barre mesurée l'aurait fait. */
export function garderUnePlace(): void {
  document.documentElement.style.setProperty(PLACE_DE_LA_BARRE, '64px');
}
