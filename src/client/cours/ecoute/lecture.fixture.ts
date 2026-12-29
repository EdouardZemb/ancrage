/* La lecture d'une écoute, que le test place où il veut : happy-dom ne joue aucun son. */
import { fireEvent } from '@testing-library/preact';

export function lecturePlacee(audio: HTMLAudioElement) {
  let position = 0;
  Object.defineProperty(audio, 'currentTime', {
    get: () => position,
    set: (valeur) => {
      position = valeur;
    },
  });
  return {
    position: () => position,
    aller: (valeur: number) => {
      position = valeur;
      fireEvent(audio, new Event('timeupdate'));
    },
  };
}
