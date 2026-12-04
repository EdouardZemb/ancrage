/*
 * Le retour sur la page un autre jour (M12-D6). Le jour se lit à chaque rendu de l'écran du cours
 * (`useProgression`), mais rien ne redessine l'écran quand une application restée ouverte la nuit
 * revient au premier plan : les autres écouteurs de `visibilitychange` ne réagissent qu'au passage
 * en arrière-plan. Ce module rappelle l'écran quand la page redevient visible un autre jour.
 */

/**
 * Appelle `rappel` quand la page redevient visible et que `lireLeJour()` a changé depuis
 * l'installation ou le dernier rappel. Le passage en arrière-plan ne rappelle jamais. Rend la
 * fonction qui retire l'écoute.
 */
export function surRetourUnAutreJour(
  lireLeJour: () => string,
  rappel: () => void,
  cible: Document = document,
): () => void {
  let jour = lireLeJour();
  const auRetour = () => {
    if (cible.visibilityState !== 'visible') return;
    const maintenant = lireLeJour();
    if (maintenant === jour) return;
    jour = maintenant;
    rappel();
  };
  cible.addEventListener('visibilitychange', auRetour);
  return () => cible.removeEventListener('visibilitychange', auRetour);
}
