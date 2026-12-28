/*
 * Les bips de l'écoute (E1-D7) : montant pour « je savais », descendant pour « à revoir ». Ils
 * se jouent par-dessus le silence qui ouvre la carte suivante. Le son se calcule ici : aucun fichier.
 */
const ECHANTILLONS_PAR_S = 16000;
const DUREE_D_UNE_NOTE_S = 0.12;
const NIVEAU = 0.35;

/** Un fichier WAV mono de 16 bits qui joue `notes` (en hertz) l'une après l'autre. */
export function bip(notes: readonly number[]): Blob {
  const parNote = Math.round(ECHANTILLONS_PAR_S * DUREE_D_UNE_NOTE_S);
  const taille = notes.length * parNote * 2;
  const vue = new DataView(new ArrayBuffer(44 + taille));
  const ecrire = (position: number, texte: string) => {
    for (let i = 0; i < texte.length; i++) vue.setUint8(position + i, texte.charCodeAt(i));
  };
  ecrire(0, 'RIFF');
  vue.setUint32(4, 36 + taille, true);
  ecrire(8, 'WAVEfmt ');
  vue.setUint32(16, 16, true);
  vue.setUint16(20, 1, true);
  vue.setUint16(22, 1, true);
  vue.setUint32(24, ECHANTILLONS_PAR_S, true);
  vue.setUint32(28, ECHANTILLONS_PAR_S * 2, true);
  vue.setUint16(32, 2, true);
  vue.setUint16(34, 16, true);
  ecrire(36, 'data');
  vue.setUint32(40, taille, true);
  notes.forEach((frequence, rang) => {
    for (let i = 0; i < parNote; i++) {
      // Une enveloppe en cloche : une note coupée net claque.
      const force = NIVEAU * Math.sin((Math.PI * i) / parNote);
      const onde = Math.sin((2 * Math.PI * frequence * i) / ECHANTILLONS_PAR_S);
      vue.setInt16(44 + (rang * parNote + i) * 2, Math.round(force * onde * 32767), true);
    }
  });
  return new Blob([vue], { type: 'audio/wav' });
}

export const NOTES_SU = [660, 990] as const;
export const NOTES_A_REVOIR = [440, 290] as const;
/** « Parle » : une note seule, avant que le micro n'écoute (E2-D6). */
export const NOTES_PARLE = [780] as const;
/** « Je ne suis pas sûr » : deux fois la même note. */
export const NOTES_DOUTE = [520, 520] as const;
