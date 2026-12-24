/*
 * L'effacement des clés d'une même famille : dans le `localStorage`, les préférences des cours et la
 * marque des nouveautés vues ; dans le `sessionStorage`, les Prüfungen gardées.
 */

/**
 * Efface les clés qui commencent par `prefixe`, sauf celles que `garder` retient. Ne lève jamais, même
 * si lire `stockage` lève (une fenêtre qui le refuse).
 */
export function effacerClesDe(
  prefixe: string,
  garder: (nom: string) => boolean,
  stockage: () => Storage = () => localStorage,
): void {
  try {
    const lieu = stockage();
    const cles: string[] = [];
    for (let i = 0; i < lieu.length; i++) {
      const nom = lieu.key(i);
      if (nom?.startsWith(prefixe) && !garder(nom)) cles.push(nom);
    }
    for (const nom of cles) lieu.removeItem(nom);
  } catch {
    // Pas de stockage : il n'y a rien à effacer.
  }
}
