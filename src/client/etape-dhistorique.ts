/*
 * Une étape d'historique sans adresse à elle (M17-D3) : ce qui s'ouvre au-dessus d'un écran, comme une
 * fiche, se ferme par le bouton « retour » du téléphone au lieu de quitter l'écran. L'entrée garde la
 * même adresse : le routeur ne voit rien changer, et un rechargement rend l'écran seul.
 */
import { useLayoutEffect, useRef } from 'preact/hooks';

/** La marque de l'entrée ajoutée, dans `history.state`. */
const ETAPE = { etape: true };

function surLEtape(): boolean {
  return (history.state as { etape?: unknown } | null)?.etape === true;
}

/**
 * Tant que `ouvert` est vrai, l'historique a une entrée de plus sur la même adresse. La quitter par
 * « retour » appelle `fermer`. Rend le geste d'un bouton de fermeture : il ferme aussitôt, et défait
 * l'entrée au lieu d'en ajouter une.
 */
export function useEtapeDHistorique(ouvert: boolean, fermer: () => void): () => void {
  // Le `fermer` du dernier rendu, sans refaire l'écoute à chaque réponse.
  const courant = useRef(fermer);
  courant.current = fermer;

  // Une page rechargée sur une étape l'a encore, sans rien d'ouvert : « retour » n'y ferait rien voir.
  // Au montage seulement : à la fermeture par le bouton, l'étape se défait déjà.
  useLayoutEffect(() => {
    if (!ouvert && surLEtape()) history.back();
  }, []);

  useLayoutEffect(() => {
    if (!ouvert) {
      // « Avancer » mène à une étape déjà fermée : on en revient.
      const defaire = () => {
        if (surLEtape()) history.back();
      };
      window.addEventListener('popstate', defaire);
      return () => window.removeEventListener('popstate', defaire);
    }
    const chemin = location.pathname;
    // Revenu d'un autre onglet, ce qui est ouvert a déjà son étape, ou en reprend une.
    if (!surLEtape()) history.pushState(ETAPE, '', location.href);
    const surRetour = () => {
      // Une autre adresse : l'écran est quitté, ce qui est ouvert y sera encore au retour.
      if (location.pathname === chemin && !surLEtape()) courant.current();
    };
    window.addEventListener('popstate', surRetour);
    return () => window.removeEventListener('popstate', surRetour);
  }, [ouvert]);

  return () => {
    courant.current();
    if (surLEtape()) history.back();
  };
}
