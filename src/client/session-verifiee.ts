/*
 * La porte de l'ouverture (H1-D3). L'écran d'une personne que l'appareil connaît s'affiche avant que le
 * serveur ait dit de qui est la session. Tant qu'il ne l'a pas dit, rien ne part, et rien de ce qu'il
 * rendrait n'est rangé : ce qui parle au serveur au nom de la personne attend ici. `App.tsx` la ferme
 * en démarrant, et l'ouvre une fois la session résolue, en ligne ou non, et l'écran redessiné.
 */
let porte: Promise<void> = Promise.resolve();

/** Se résout quand la session est résolue ; tout de suite si personne ne la vérifie. */
export const sessionVerifiee = (): Promise<void> => porte;

/** Ferme la porte ; rend ce qui l'ouvre. */
export function fermerJusquALaSession(): () => void {
  let ouvrir = () => {};
  porte = new Promise((resolve) => {
    ouvrir = resolve;
  });
  return ouvrir;
}
