import type { UniteDeCarte } from '../../domaine/cartes/unites.js';
import {
  construireSeance,
  type SeanceCartes,
  unitesDuChoix,
} from '../../domaine/seances/cartes.js';
import { CLE_SEANCE_IMPOSEE, useCours } from './contexte-cours.js';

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

/**
 * Ouvre Karteikarten sur une carte trouvée par la recherche (U5-D3) : la série commence par elle,
 * puis continue par la série ordinaire de son chapitre, les dues puis des neuves, sans la redire. Elle
 * passe par la séance imposée, sans la marque de l'examen. L'état de l'onglet s'oublie avant que la
 * série soit imposée : il emporte la séance imposée d'avant.
 */
export function useOuvrirLaCarte(): (unite: UniteDeCarte) => void {
  const {
    cours,
    etats,
    aujourdhui,
    hasard,
    preferences,
    changerPreferences,
    aller,
    oublierEtatDOnglet,
    useEtatDOnglet,
  } = useCours();
  const [, imposer] = useEtatDOnglet<SeanceCartes | undefined>(CLE_SEANCE_IMPOSEE, () => undefined);
  return (unite) => {
    const { sens } = preferences.cartes;
    changerPreferences({
      ...preferences,
      cartes: { ...preferences.cartes, chapitre: unite.module },
    });
    oublierEtatDOnglet('cartes');
    const suite = construireSeance(
      // Une inverse à portées ne se feuillette pas (MU1-D15).
      unitesDuChoix(cours, unite.module, sens).filter(({ portees }) => portees === undefined),
      etats,
      aujourdhui,
      cours.cours.leitner.nouvellesParSeance,
      hasard,
    );
    imposer({ ...suite, file: [unite, ...suite.file.filter(({ id }) => id !== unite.id)] });
    aller('cartes');
  };
}
