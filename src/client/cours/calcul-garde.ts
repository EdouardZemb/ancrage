import { useEffect, useState } from 'preact/hooks';
import { useCours } from './contexte-cours.js';

/** Les calculs gardés d'un cours ouvert, par nom : ce qu'ils ont lu, et ce qu'ils ont rendu. */
export type CalculsGardes = Map<string, { lus: readonly unknown[]; rendu: unknown }>;

/** Ce qui est gardé sous ce `nom`, si rien de ce qu'il a lu n'a changé. */
function gardeDe(calculsGardes: CalculsGardes, nom: string, lus: readonly unknown[]) {
  const garde = calculsGardes.get(nom);
  return garde?.lus.every((lu, rang) => Object.is(lu, lus[rang])) ? garde : undefined;
}

/**
 * Un `useMemo` qui survit au changement d'onglet (H2-D6) : le résultat se garde pour le cours ouvert, et
 * non pour l'écran affiché. Il se refait dès qu'une valeur de `lus` change. Un `nom` sert à un seul
 * calcul ; deux écrans qui l'appellent avec les mêmes valeurs reçoivent le même résultat.
 */
export function useCalculGarde<T>(nom: string, calcul: () => T, lus: readonly unknown[]): T {
  const { calculsGardes } = useCours();
  const garde = gardeDe(calculsGardes, nom, lus);
  if (garde !== undefined) return garde.rendu as T;
  const rendu = calcul();
  calculsGardes.set(nom, { lus, rendu });
  return rendu;
}

/** Le temps d'un morceau de calcul : ralenti quatre fois, un téléphone reste sous 50 ms (M27-D8). */
const MORCEAU_MS = 6;

/**
 * Comme `useCalculGarde`, pour un calcul long (M27-D8) : il avance par morceaux après l'affichage, à
 * chaque `yield`, et rend la main entre deux. `undefined` tant qu'il n'est pas fini. Une valeur de `lus`
 * qui change le recommence ; quitter l'écran l'arrête. Le nombre de `lus` ne change pas.
 */
export function useCalculParMorceaux<T>(
  nom: string,
  calcul: () => Generator<void, T>,
  lus: readonly unknown[],
): T | undefined {
  const { calculsGardes } = useCours();
  const [, redessiner] = useState(0);
  const garde = gardeDe(calculsGardes, nom, lus);
  useEffect(() => {
    if (garde !== undefined) return;
    const pas = calcul();
    const avancer = () => {
      const fin = performance.now() + MORCEAU_MS;
      do {
        const suite = pas.next();
        if (suite.done) {
          calculsGardes.set(nom, { lus, rendu: suite.value });
          // L'écran se redessine à part : ce rendu ne s'ajoute pas au dernier morceau.
          attente = setTimeout(() => redessiner((n) => n + 1));
          return;
        }
      } while (performance.now() < fin);
      attente = setTimeout(avancer);
    };
    let attente = setTimeout(avancer);
    return () => clearTimeout(attente);
  }, [calculsGardes, nom, ...lus]);
  return garde?.rendu as T | undefined;
}
