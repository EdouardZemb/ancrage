/** Un fichier WAV mono de 16 bits : le son se calcule dans la page, aucun fichier ne se charge. */
export function wav(echantillons: Int16Array, parSeconde: number): Blob {
  const taille = echantillons.length * 2;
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
  vue.setUint32(24, parSeconde, true);
  vue.setUint32(28, parSeconde * 2, true);
  vue.setUint16(32, 2, true);
  vue.setUint16(34, 16, true);
  ecrire(36, 'data');
  vue.setUint32(40, taille, true);
  echantillons.forEach((valeur, i) => {
    vue.setInt16(44 + i * 2, valeur, true);
  });
  return new Blob([vue], { type: 'audio/wav' });
}
