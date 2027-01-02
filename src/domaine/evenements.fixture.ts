/*
 * Ce que les événements factices du client et du serveur ont en commun (1f-D4 : une seule copie) :
 * l'appareil, l'identifiant d'un événement, et un examen remis. Écrits à la main (invariant 7).
 * Exclu de la construction, comme tout `*.fixture.ts`.
 */
import type {
  Absence,
  Annulation,
  Coche,
  Decalage,
  DecalageDuProgramme,
  Evenement,
  Ouverture,
  ReglageDAbsence,
  TempsPrevu,
} from './journal/evenement.js';
import type { NiveauHaut } from './niveaux.js';

export const APPAREIL_DE_TEST = '4b3f0a52-7c1e-4d68-9a21-5e8f6c0d3b17';

/** Un UUIDv7 valide mais factice : les `id` croissent avec `n`. */
export function idDeTest(n: number): string {
  return `01929f3a-5b3c-7000-8000-${n.toString(16).padStart(12, '0')}`;
}

/**
 * Un examen remis à `reponduA` : son unité est l'identifiant du module `examen`, et `n` fait
 * l'identifiant de l'événement.
 */
export function examenRemisDeTest(cours: string, n: number, reponduA: string): Evenement {
  return {
    id: idDeTest(n),
    cours,
    unite: 'exam0001',
    type: 'examen',
    resultat: { points: 18, questions: 24, note: 4.5, minutes: 12, chapitres: 3 },
    repondu_a: reponduA,
    appareil: APPAREIL_DE_TEST,
    v: 1,
  };
}

/** Une réponse à l'unité, donnée à l'instant `reponduA` ; `n` fait l'identifiant de l'événement. */
export function reponseDeTest(
  n: number,
  unite: string,
  juste: boolean,
  reponduA: string,
): Evenement {
  return {
    id: idDeTest(n),
    cours: 'cm5r8t23',
    unite,
    type: 'reponse',
    resultat: { juste },
    repondu_a: reponduA,
    appareil: APPAREIL_DE_TEST,
    v: 1,
  };
}

/** Une réponse à la question d'un niveau haut (ADR-0020), donnée à l'instant `reponduA`. */
export function reponseHauteDeTest(
  n: number,
  unite: string,
  niveau: NiveauHaut,
  juste: boolean,
  reponduA: string,
): Evenement {
  return {
    ...reponseDeTest(n, unite, juste, reponduA),
    type: 'reponse',
    resultat: { juste, mode: 'montree', niveau },
  };
}

/** Une série de notes tirées (ADR-0026), finie à l'instant `reponduA`, avec sa vitesse. */
export function serieDeTest(
  n: number,
  unite: string,
  juste: boolean,
  vitesse: number,
  reponduA: string,
): Evenement {
  return {
    ...reponseDeTest(n, unite, juste, reponduA),
    type: 'reponse',
    resultat: { juste, mode: 'choix', vitesse },
  };
}

/** Une réponse de pré-test (ADR-0014) à l'unité, donnée à l'instant `reponduA`. */
export function pretestDeTest(
  n: number,
  unite: string,
  juste: boolean,
  reponduA: string,
): Evenement {
  return {
    ...reponseDeTest(n, unite, juste, reponduA),
    type: 'reponse',
    resultat: { juste, mode: 'pretest' },
  };
}

/** Une réponse anticipée (ADR-0015) à l'unité : donnée avant la correction, jugée à son arrivée. */
export function anticipeeDeTest(
  n: number,
  unite: string,
  juste: boolean,
  reponduA: string,
): Evenement {
  return {
    ...reponseDeTest(n, unite, juste, reponduA),
    type: 'reponse',
    resultat: { juste, mode: 'anticipee' },
  };
}

/** Une absence annoncée (ADR-0018) à `reponduA` : un jour libre, le dimanche, sauf autre réglage. */
export function absenceDeTest(
  cours: string,
  n: number,
  reponduA: string,
  resultat: ReglageDAbsence = { libre: 7, pause: null },
): Absence {
  return {
    id: idDeTest(n),
    cours,
    unite: cours,
    type: 'absence',
    resultat,
    repondu_a: reponduA,
    appareil: APPAREIL_DE_TEST,
    v: 1,
  };
}

/** L'annulation (ADR-0021) de la réponse `annulee`, posée à `reponduA` ; `n` fait son identifiant. */
export function annulationDeTest(
  n: number,
  annulee: Pick<Evenement, 'id' | 'cours' | 'unite'>,
  reponduA: string,
): Annulation {
  return {
    id: idDeTest(n),
    cours: annulee.cours,
    unite: annulee.unite,
    type: 'annulation',
    resultat: { reponse: annulee.id },
    repondu_a: reponduA,
    appareil: APPAREIL_DE_TEST,
    v: 1,
  };
}

/** L'objectif `unite` coché (ADR-0022) à `reponduA`, ou décoché. */
export function cocheDeTest(
  cours: string,
  n: number,
  unite: string,
  reponduA: string,
  atteint = true,
): Coche {
  return {
    id: idDeTest(n),
    cours,
    unite,
    type: 'objectif',
    resultat: { atteint },
    repondu_a: reponduA,
    appareil: APPAREIL_DE_TEST,
    v: 1,
  };
}

/** Le programme décalé (ADR-0022) à `reponduA` : la liste entière des décalages. */
export function decalageDeTest(
  cours: string,
  n: number,
  reponduA: string,
  decalages: Decalage[],
): DecalageDuProgramme {
  return {
    id: idDeTest(n),
    cours,
    unite: cours,
    type: 'decalage',
    resultat: { decalages },
    repondu_a: reponduA,
    appareil: APPAREIL_DE_TEST,
    v: 1,
  };
}

/** L'étape ou l'examen de palier `unite` ouvert (ADR-0029) depuis ce jour, écrit à `reponduA`. */
export function ouvertureDeTest(
  cours: string,
  n: number,
  unite: string,
  depuis: string,
  reponduA = `${depuis}T08:00:00.000+00:00`,
): Ouverture {
  return {
    id: idDeTest(n),
    cours,
    unite,
    type: 'etape',
    resultat: { depuis },
    repondu_a: reponduA,
    appareil: APPAREIL_DE_TEST,
    v: 1,
  };
}

/** Le temps prévu par jour (ADR-0029), choisi à `reponduA`. */
export function tempsPrevuDeTest(
  cours: string,
  n: number,
  reponduA: string,
  minutes: number | null,
): TempsPrevu {
  return {
    id: idDeTest(n),
    cours,
    unite: cours,
    type: 'rythme',
    resultat: { minutes },
    repondu_a: reponduA,
    appareil: APPAREIL_DE_TEST,
    v: 1,
  };
}
