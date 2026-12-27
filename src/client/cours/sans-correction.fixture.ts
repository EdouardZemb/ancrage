/*
 * Ce que les tests lisent de la correction automatique d'un champ (U2-D21). happy-dom ne connaît pas
 * la propriété `autocorrect` : Preact y écrit toujours un attribut, et `autocorrect="off"`, que
 * Chromium lit vraie, y passerait pour juste. Ces tests donnent donc au champ la propriété d'un
 * navigateur : une valeur vraie y écrit « on », une fausse « off ». Exclu de la construction, comme
 * tout `*.fixture.*`.
 */
import { afterEach, beforeEach } from 'vitest';

/** Le temps des tests du fichier, un champ a la propriété `autocorrect` d'un navigateur. */
export function avecLaProprieteAutocorrect(): void {
  const prototypes = [HTMLInputElement.prototype, HTMLTextAreaElement.prototype];
  beforeEach(() => {
    for (const prototype of prototypes) {
      Object.defineProperty(prototype, 'autocorrect', {
        configurable: true,
        get(this: HTMLElement) {
          return this.getAttribute('autocorrect') !== 'off';
        },
        set(this: HTMLElement, valeur: unknown) {
          this.setAttribute('autocorrect', valeur ? 'on' : 'off');
        },
      });
    }
  });
  afterEach(() => {
    for (const prototype of prototypes) Reflect.deleteProperty(prototype, 'autocorrect');
  });
}

/** L'état de la correction automatique écrit sur le champ : « off » quand elle est coupée. */
export function correctionDe(champ: Element): string | null {
  return champ.getAttribute('autocorrect');
}
