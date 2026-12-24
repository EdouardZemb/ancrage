/*
 * Ce que chaque version apporte de visible, de la plus ancienne à la plus récente (A1-D1), et la
 * marque de ce que l'appareil a déjà montré (A1-D4).
 *
 * **Ajouter une nouveauté** : une version sans changement visible n'ajoute rien. Tant que la dernière
 * entrée n'est dans aucune étiquette `vX.Y.Z`, un autre lot la complète, à trois lignes au plus ; une
 * fois en production, elle ne change plus : on en ajoute une, au numéro suivant. `comptesAvant` se
 * choisit une à deux semaines après la mise en ligne prévue. Un `NOTICE_VERSION` neuf s'annonce par
 * `notice` : un test le demande (A1-D8). Aucun texte d'un cours ici (invariant 3).
 *
 * La marque est rangée par personne dans `localStorage`, comme les préférences d'un cours : elle se
 * lit sans attendre, et l'encart paraît avec l'écran. Le serveur n'en sait rien.
 */
import type { Nouveaute } from '../domaine/nouveautes.js';
import { effacerClesDe } from './stockage/cles-locales.js';

export const NOUVEAUTES: readonly Nouveaute[] = [
  {
    numero: 1,
    comptesAvant: '2027-01-11',
    notice: '2026-12-23',
    lignes: {
      de: [
        'Das Arbeitsblatt der nächsten Woche kannst du schon vor der Korrektur ausfüllen. Ist die Korrektur da, bewertet die App deine Antworten.',
        'Du findest einen Fehler im Kurs? Tippe nach deiner Antwort auf «Fehler melden».',
        'Neue Karten in «Heute» kommen jetzt zuerst aus dem, was deine Klasse gerade lernt, und der «Lernplan» öffnet jede Etappe. Mit «Suchen» findest du jeden Begriff.',
      ],
      fr: [
        'Tu peux remplir la fiche de la semaine suivante avant sa correction. Quand la correction arrive, l’application juge tes réponses.',
        'Tu trouves une erreur dans le cours ? Après ta réponse, touche « Signaler une erreur ».',
        'Dans « Aujourd’hui », les cartes neuves viennent d’abord de ce que ta classe étudie, et le « Programme » ouvre chaque étape. « Chercher » retrouve n’importe quel terme.',
      ],
    },
  },
];

const PREFIXE = 'ancrage.nouveautes.';

/** Le plus grand numéro que l'appareil a montré à `personne` ; 0 sans marque lisible ni stockage. */
export function nouveauteVue(personne: string): number {
  try {
    const marque = Number(localStorage.getItem(`${PREFIXE}${personne}`));
    return Number.isInteger(marque) ? marque : 0;
  } catch {
    return 0;
  }
}

/** Marque toutes les nouveautés de cette version comme vues par `personne`, sur cet appareil. */
export function marquerLesNouveautesVues(personne: string): void {
  try {
    localStorage.setItem(`${PREFIXE}${personne}`, String(NOUVEAUTES.at(-1)?.numero ?? 0));
  } catch {
    // Pas de stockage : l'encart reviendra à la prochaine ouverture.
  }
}

/** Efface les marques de toutes les personnes ; avec `garder`, sauf celle de cette personne. */
export function effacerLesNouveautesVues(garder?: string): void {
  effacerClesDe(PREFIXE, (nom) => garder !== undefined && nom === `${PREFIXE}${garder}`);
}
