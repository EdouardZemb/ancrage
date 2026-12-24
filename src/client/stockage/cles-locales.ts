/*
 * L'effacement des clés de `localStorage` d'une même famille : les préférences des cours et la marque
 * des nouveautés vues.
 */

/** Efface les clés qui commencent par `prefixe`, sauf celles que `garder` retient. Ne lève jamais. */
export function effacerClesDe(prefixe: string, garder: (nom: string) => boolean): void {
  try {
    const cles: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const nom = localStorage.key(i);
      if (nom?.startsWith(prefixe) && !garder(nom)) cles.push(nom);
    }
    for (const nom of cles) localStorage.removeItem(nom);
  } catch {
    // Pas de stockage : il n'y a rien à effacer.
  }
}
