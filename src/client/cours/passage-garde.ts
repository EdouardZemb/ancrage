/*
 * La Prüfung gardée le temps d'un rechargement (M15-D1), dans le `sessionStorage` : elle survit à un
 * rechargement et à une page que le téléphone a déchargée, et s'efface quand l'application se ferme.
 * Rien n'en part au serveur, et la notice de confidentialité n'a pas à en parler. Une fenêtre qui
 * refuse le stockage garde l'examen en mémoire seulement, comme avant.
 */
import type { CoursPrepare } from '../../domaine/cours/prepare.js';
import { garderPassage, type Passage, relirePassage } from '../../domaine/seances/examen-garde.js';
import { effacerClesDe } from '../stockage/cles-locales.js';

const PREFIXE = 'ancrage.pruefung.';

function cle(personne: string, cours: string): string {
  return `${PREFIXE}${personne}.${cours}`;
}

/** Le passage gardé pour ce cours, ou `null` : aucun, ou un que ce contenu ne permet plus (M15-D2). */
export function lirePassage(personne: string, cours: CoursPrepare): Passage | null {
  try {
    const texte = sessionStorage.getItem(cle(personne, cours.cours.id));
    return texte === null ? null : (relirePassage(JSON.parse(texte), cours) ?? null);
  } catch {
    return null;
  }
}

/** Garde le passage à la place du précédent ; `null` l'efface. */
export function ecrirePassage(personne: string, cours: string, passage: Passage | null): void {
  try {
    if (passage === null) sessionStorage.removeItem(cle(personne, cours));
    else sessionStorage.setItem(cle(personne, cours), JSON.stringify(garderPassage(passage)));
  } catch {
    // Pas de stockage : l'examen vaut jusqu'au prochain chargement.
  }
}

/** Efface les passages de toutes les personnes ; avec `garder`, sauf ceux de cette personne. */
export function effacerPassages(garder?: string): void {
  effacerClesDe(
    PREFIXE,
    (nom) => garder !== undefined && nom.startsWith(`${PREFIXE}${garder}.`),
    () => sessionStorage,
  );
}
