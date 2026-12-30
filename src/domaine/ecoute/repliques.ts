/*
 * Un texte à écouter, dans un cours de langue : ses répliques, chacune dite par sa voix. Un texte qui
 * commence par « — » est un dialogue (LG1-D11), dont deux voix se répondent tour à tour ; un autre n'a
 * qu'une voix.
 */
import type { SegmentDeTexte, TexteAnnote } from '../contenu/modele.js';
import { silence } from './montage.js';

/** L'espace devant le tiret d'une réplique. */
export const ENTRE_REPLIQUES = /\s(?=— )/;

/** Vrai si le texte s'ouvre sur le tiret d'une réplique. */
export function estUnDialogue([premier]: readonly SegmentDeTexte[]): boolean {
  return premier !== undefined && 'texte' in premier && premier.texte.startsWith('— ');
}

/** Ce que dit chaque réplique, sans son tiret ni les sens des termes ; un seul élément hors dialogue. */
export function repliquesDuTexte({ segments }: Pick<TexteAnnote, 'segments'>): string[] {
  const texte = segments.map((s) => ('texte' in s ? s.texte : s.jeton.forme)).join('');
  if (!estUnDialogue(segments)) return [texte];
  return texte.split(ENTRE_REPLIQUES).map((replique) => replique.slice('— '.length));
}

/** Avant la première réplique, et entre deux. */
export const ENTRE_REPLIQUES_S = 0.6;

/** Le son d'un texte : ses répliques bout à bout, un silence devant chacune. */
export function sonDuTexte(repliques: readonly Uint8Array[]): Uint8Array {
  const pause = silence(ENTRE_REPLIQUES_S);
  const morceaux = repliques.flatMap((replique) => [pause, replique]);
  const son = new Uint8Array(morceaux.reduce((somme, { length }) => somme + length, 0));
  let place = 0;
  for (const morceau of morceaux) {
    son.set(morceau, place);
    place += morceau.length;
  }
  return son;
}
