/*
 * Les bips de l'écoute (E1-D7) : montant pour « je savais », descendant pour « à revoir ». Ils
 * se jouent par-dessus le silence qui ouvre la carte suivante. Le son se calcule ici : aucun fichier.
 */
import { wav } from './wav.js';

const ECHANTILLONS_PAR_S = 16000;
const DUREE_D_UNE_NOTE_S = 0.12;
const NIVEAU = 0.35;

/** Un fichier WAV mono de 16 bits qui joue `notes` (en hertz) l'une après l'autre. */
export function bip(notes: readonly number[]): Blob {
  const parNote = Math.round(ECHANTILLONS_PAR_S * DUREE_D_UNE_NOTE_S);
  const echantillons = new Int16Array(notes.length * parNote);
  notes.forEach((frequence, rang) => {
    for (let i = 0; i < parNote; i++) {
      // Une enveloppe en cloche : une note coupée net claque.
      const force = NIVEAU * Math.sin((Math.PI * i) / parNote);
      const onde = Math.sin((2 * Math.PI * frequence * i) / ECHANTILLONS_PAR_S);
      echantillons[rang * parNote + i] = Math.round(force * onde * 32767);
    }
  });
  return wav(echantillons, ECHANTILLONS_PAR_S);
}

export const NOTES_SU = [660, 990] as const;
export const NOTES_A_REVOIR = [440, 290] as const;
/** « Parle » : une note seule, avant que le micro n'écoute (E2-D6). */
export const NOTES_PARLE = [780] as const;
/** « Je ne suis pas sûr » : deux fois la même note. */
export const NOTES_DOUTE = [520, 520] as const;
