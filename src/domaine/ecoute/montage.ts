/*
 * Une séance à écouter, en un seul son (lot E1, E1-D3) : pour chaque carte, son thème, la question, le temps
 * de répondre, la réponse, le temps de la juger. Les sons d'un cours sont des MP3 à débit constant, sans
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
/** Entre le thème et la question : une courte pause. */
export const APRES_LE_THEME_S = 0.48;
/** Après la question : le temps de répondre dans sa tête. */
export const POUR_REPONDRE_S = 4.992;
/** Après la question d'une carte à dire : le temps de répondre à voix haute, puis d'être jugé (E2-D6). */
export const POUR_DIRE_S = 8.016;
/** Après la réponse : le temps de dire si on la savait. */
export const POUR_JUGER_S = 3.984;

/** Les sons d'une carte ; son thème peut manquer. */
export interface SonsDeCarte {
  theme?: Uint8Array | undefined;
  question: Uint8Array;
  reponse: Uint8Array;
  /** La réponse se dit à voix haute (lot E2). */
  aDire?: boolean;
}

/** Où commence une carte dans la séance, sa réponse, et où elle finit, en secondes. */
export interface Repere {
  debut: number;
  reponse: number;
  fin: number;
  /** Où commence le temps de répondre, si la réponse se dit à voix haute. */
  parole?: number;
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
export function dureeDeCarte({ theme, question, reponse, aDire }: SonsDeCarte): number {
  const annonce = theme === undefined ? 0 : duree(theme) + APRES_LE_THEME_S;
  const attente = aDire ? POUR_DIRE_S : POUR_REPONDRE_S;
  return AVANT_S + annonce + duree(question) + attente + duree(reponse) + POUR_JUGER_S;
}

/** La séance de `cartes` : ses morceaux, à mettre bout à bout, et les repères de chaque carte. */
export function monter(cartes: readonly SonsDeCarte[]): {
  morceaux: Uint8Array[];
  reperes: Repere[];
} {
  const avant = silence(AVANT_S);
  const apresLeTheme = silence(APRES_LE_THEME_S);
  const pourRepondre = silence(POUR_REPONDRE_S);
  const pourDire = silence(POUR_DIRE_S);
  const pourJuger = silence(POUR_JUGER_S);
  const morceaux: Uint8Array[] = [];
  const reperes: Repere[] = [];
  let debut = 0;
  for (const { theme, question, reponse, aDire } of cartes) {
    const attente = aDire ? pourDire : pourRepondre;
    const jusquALaReponse = [
      avant,
      ...(theme === undefined ? [] : [theme, apresLeTheme]),
      question,
      attente,
    ];
    morceaux.push(...jusquALaReponse, reponse, pourJuger);
    const debutDeLaReponse = jusquALaReponse.reduce((somme, son) => somme + duree(son), debut);
    const fin = debutDeLaReponse + duree(reponse) + duree(pourJuger);
    reperes.push({
      debut,
      reponse: debutDeLaReponse,
      fin,
      ...(aDire && { parole: debutDeLaReponse - duree(attente) }),
    });
    debut = fin;
  }
  return { morceaux, reperes };
}
