/*
 * Le retour sur la page un autre jour (M12-D6). Le jour se lit à chaque rendu de l'écran du cours
 * (`useProgression`), mais rien ne redessine l'écran quand une application restée ouverte la nuit
 * revient au premier plan : les autres écouteurs de `visibilitychange` ne réagissent qu'au passage
 * en arrière-plan. Ce module rappelle l'écran quand la page redevient visible un autre jour.
 *
 * Et le retour au premier plan, quel que soit le jour (H3-D1) : une application restée ouverte relit alors
 * ce que la personne a fait sur un autre appareil.
 */

/** Entre deux retours suivis d'un rappel : des allers-retours rapprochés n'en demandent qu'un. */
export const ENTRE_DEUX_RETOURS_MS = 30_000;

/**
 * Appelle `rappel` quand la page redevient visible, au plus une fois par `ENTRE_DEUX_RETOURS_MS`, comptées
 * aussi depuis l'installation : l'écran vient alors de se lire. Rend la fonction qui retire l'écoute.
 */
export function surRetourAuPremierPlan(rappel: () => void, cible: Document = document): () => void {
  let dernier = Date.now();
  const auRetour = () => {
    if (cible.visibilityState !== 'visible') return;
    const maintenant = Date.now();
    // Une horloge reculée ne retient rien.
    if (maintenant >= dernier && maintenant - dernier < ENTRE_DEUX_RETOURS_MS) return;
    dernier = maintenant;
    rappel();
  };
  cible.addEventListener('visibilitychange', auRetour);
  return () => cible.removeEventListener('visibilitychange', auRetour);
}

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
