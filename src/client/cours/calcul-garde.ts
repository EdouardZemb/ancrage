import { useCours } from './contexte-cours.js';

/** Les calculs gardés d'un cours ouvert, par nom : ce qu'ils ont lu, et ce qu'ils ont rendu. */
export type CalculsGardes = Map<string, { lus: readonly unknown[]; rendu: unknown }>;

/**
 * Un `useMemo` qui survit au changement d'onglet (H2-D6) : le résultat se garde pour le cours ouvert, et
 * non pour l'écran affiché. Il se refait dès qu'une valeur de `lus` change. Un `nom` sert à un seul
 * calcul ; deux écrans qui l'appellent avec les mêmes valeurs reçoivent le même résultat.
 */
export function useCalculGarde<T>(nom: string, calcul: () => T, lus: readonly unknown[]): T {
  const { calculsGardes } = useCours();
  const garde = calculsGardes.get(nom);
  if (garde !== undefined && lus.every((lu, rang) => Object.is(lu, garde.lus[rang]))) {
    return garde.rendu as T;
  }
  const rendu = calcul();
  calculsGardes.set(nom, { lus, rendu });
  return rendu;
}
