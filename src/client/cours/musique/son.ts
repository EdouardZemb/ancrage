/*
 * Le son d'un extrait de musique (lot MU1, MU1-D7) : un fichier WAV calculé dans la page, joué par un
 * élément audio comme les bips de l'écoute. Aucun fichier ne s'ajoute au cours, et la carte marche
 * hors ligne. Le timbre est simple : une fondamentale et trois harmoniques, qui font entendre une note
 * grave sur le haut-parleur d'un téléphone, sous une enveloppe qui décroît comme une corde frappée.
 */
import type { Son } from '../../../domaine/musique/extrait.js';
import { wav } from '../ecoute/wav.js';

export const ECHANTILLONS_PAR_S = 22050;
/** Le tempo, fixe : assez lent pour suivre une double croche. */
export const NOIRES_PAR_MINUTE = 72;
const ATTAQUE_S = 0.008;
/** Ce qu'une note résonne après sa durée, et le silence qui ferme le fichier. */
const RESONANCE_S = 0.25;
const NIVEAU = 0.8;
const HARMONIQUES = [1, 0.5, 0.25, 0.12];

/** La fréquence d'une hauteur en demi-tons : 69 est le la de 440 Hz. */
export function frequence(hauteur: number): number {
  return 440 * 2 ** ((hauteur - 69) / 12);
}

/** Les échantillons de `sons`, mêlés : ce qui commence ensemble sonne ensemble. */
export function echantillons(sons: readonly Son[]): Int16Array {
  const noire = 60 / NOIRES_PAR_MINUTE;
  const fin = Math.max(0, ...sons.map((son) => (son.debut + son.duree) * noire));
  const melange = new Float32Array(Math.ceil((fin + RESONANCE_S) * ECHANTILLONS_PAR_S));
  for (const son of sons) {
    const depart = Math.round(son.debut * noire * ECHANTILLONS_PAR_S);
    const tenue = son.duree * noire;
    const longueur = Math.round((tenue + RESONANCE_S) * ECHANTILLONS_PAR_S);
    const pulsation = (2 * Math.PI * frequence(son.hauteur)) / ECHANTILLONS_PAR_S;
    for (let i = 0; i < longueur && depart + i < melange.length; i++) {
      const t = i / ECHANTILLONS_PAR_S;
      const attaque = Math.min(1, t / ATTAQUE_S);
      // La note décroît pendant sa tenue, puis s'éteint vite : deux notes de suite se détachent.
      const extinction = t <= tenue ? 1 : Math.max(0, 1 - (t - tenue) / RESONANCE_S);
      const force = attaque * Math.exp((-1.6 * t) / Math.max(tenue, 0.6)) * extinction;
      let onde = 0;
      HARMONIQUES.forEach((poids, rang) => {
        // Au-delà de la moitié de la cadence, un harmonique se replierait en un son faux.
        if (pulsation * (rang + 1) < Math.PI) onde += poids * Math.sin(pulsation * (rang + 1) * i);
      });
      melange[depart + i] += force * onde;
    }
  }
  // Ramené à un niveau fixe : un accord de cinq notes ne sature pas, une note seule s'entend.
  const sommet = melange.reduce((max, x) => Math.max(max, Math.abs(x)), 0);
  const gain = sommet === 0 ? 0 : (NIVEAU * 32767) / sommet;
  return Int16Array.from(melange, (x) => Math.round(x * gain));
}

export function fichierDuSon(sons: readonly Son[]): Blob {
  return wav(echantillons(sons), ECHANTILLONS_PAR_S);
}

let lecteur: HTMLAudioElement | undefined;
let adresse: string | undefined;

/**
 * Joue `fichier` sur un seul élément audio, réemployé : le premier geste de la personne le débloque
 * pour les extraits suivants. Rend faux si le navigateur refuse (une lecture sans geste).
 */
export async function jouer(fichier: Blob): Promise<boolean> {
  lecteur ??= new Audio();
  if (adresse !== undefined) URL.revokeObjectURL(adresse);
  adresse = URL.createObjectURL(fichier);
  lecteur.src = adresse;
  try {
    await lecteur.play();
    return true;
  } catch {
    return false;
  }
}

/** Arrête le son en cours : une carte qui part ne continue pas de jouer. */
export function taire(): void {
  lecteur?.pause();
}
