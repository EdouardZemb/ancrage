import { useCours } from './contexte-cours.js';

/** « Lernen » : ouvre Karteikarten sur ce chapitre, d'une ligne de l'Übersicht ou du Lernplan. */
export function useOuvrirLesCartes(): (chapitre: string) => void {
  const { preferences, changerPreferences, aller, oublierEtatDOnglet } = useCours();
  return (chapitre) => {
    changerPreferences({ ...preferences, cartes: { ...preferences.cartes, chapitre } });
    // Une série neuve, même sur le chapitre de la série en cours (H:1738).
    oublierEtatDOnglet('cartes');
    aller('cartes');
  };
}
