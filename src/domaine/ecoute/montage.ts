/*
 * Une séance à écouter, en un seul son (lot E1, E1-D3) : pour chaque carte, la question, le temps de
 * répondre, la réponse, le temps de la juger. Les sons d'un cours sont des MP3 à débit constant, sans
 * en-tête ni réservoir (ADR-0017) : ils se mettent bout à bout, un octet vaut toujours la même durée,
 * et le silence est une trame vide.
 */

/** 32 kbit/s. */
const OCTETS_PAR_SECONDE = 4000;
/** Une trame : 576 échantillons à 24 kHz, soit 24 ms. */
const OCTETS_PAR_TRAME = 96;
/** L'en-tête d'une trame des sons ; le reste d'une trame vide est à zéro. */
const EN_TETE = [0xff, 0xf3, 0x44, 0xc4] as const;

/** Avant chaque question : le temps d'entendre le bip de l'appui, et de finir le geste. */
export const AVANT_S = 0.96;
/** Après la question : le temps de répondre dans sa tête. */
export const POUR_REPONDRE_S = 4.992;
/** Après la réponse : le temps de dire si on la savait. */
export const POUR_JUGER_S = 3.984;

/** Les deux sons d'une carte. */
export interface SonsDeCarte {
  question: Uint8Array;
  reponse: Uint8Array;
}

/** Où commence une carte dans la séance, sa réponse, et où elle finit, en secondes. */
export interface Repere {
  debut: number;
  reponse: number;
  fin: number;
}

/** Un silence, arrondi à la trame. */
export function silence(secondes: number): Uint8Array<ArrayBuffer> {
  const trames = Math.round((secondes * OCTETS_PAR_SECONDE) / OCTETS_PAR_TRAME);
  const octets = new Uint8Array(trames * OCTETS_PAR_TRAME);
  for (let i = 0; i < octets.length; i += OCTETS_PAR_TRAME) octets.set(EN_TETE, i);
  return octets;
}

const duree = (son: Uint8Array): number => son.length / OCTETS_PAR_SECONDE;

/** La durée d'une carte dans la séance, silences compris, en secondes. */
export function dureeDeCarte({ question, reponse }: SonsDeCarte): number {
  return AVANT_S + duree(question) + POUR_REPONDRE_S + duree(reponse) + POUR_JUGER_S;
}

/** La séance de `cartes` : ses morceaux, à mettre bout à bout, et les repères de chaque carte. */
export function monter(cartes: readonly SonsDeCarte[]): {
  morceaux: Uint8Array[];
  reperes: Repere[];
} {
  const avant = silence(AVANT_S);
  const pourRepondre = silence(POUR_REPONDRE_S);
  const pourJuger = silence(POUR_JUGER_S);
  const morceaux: Uint8Array[] = [];
  const reperes: Repere[] = [];
  let debut = 0;
  for (const { question, reponse } of cartes) {
    morceaux.push(avant, question, pourRepondre, reponse, pourJuger);
    const debutDeLaReponse = debut + duree(avant) + duree(question) + duree(pourRepondre);
    const fin = debutDeLaReponse + duree(reponse) + duree(pourJuger);
    reperes.push({ debut, reponse: debutDeLaReponse, fin });
    debut = fin;
  }
  return { morceaux, reperes };
}
