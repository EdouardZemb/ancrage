import { morceauxDePhrase } from '../contenu/feuille.js';
import type { PhraseATrous } from '../contenu/modele.js';
import { formeDuTrou } from './correction.js';

/*
 * La phrase d'avant (V1-D4, V1-D5) : sur la fiche, « Dort… » ou « Sie… » se lit après la phrase
 * qu'elle continue ; tirée seule dans la Prüfung, elle a besoin d'elle.
 */

const ensemble = (...lignes: string[]) => new Set(lignes.flatMap((mots) => mots.split(' ')));

/** Les mots qui renvoient à ce qui précède, en allemand puis en français. */
const RENVOIS = ensemble(
  'dort dorthin hier dabei dadurch damit danach daran darauf daraus darin darunter darüber davon dazu',
  'sie er es ihn ihm deren dessen dies diese diesem diesen dieser dieses',
  'il elle ils elles ce cet cette ces celui celle ceux celles ensuite',
);

/**
 * Ceux qui ne renvoient avant qu'en tête : un possessif, plus loin, vise d'ordinaire le sujet, et un
 * « c » n'est « c'est » qu'au début.
 */
const RENVOIS_EN_TETE = ensemble(
  'ihr ihre ihrem ihren ihrer seine seinem seinen seiner',
  'leur leurs son sa ses c',
);

/**
 * La phrase renvoie à la précédente : sa première proposition porte un mot de renvoi. Plus loin, le
 * mot vise d'ordinaire la phrase même. Une phrase prise à tort ne coûte qu'une ligne de contexte.
 */
function renvoieAvant(texte: string): boolean {
  const [proposition] = texte.toLowerCase().split(/[.,:;!?]/);
  const mots = Array.from(proposition.matchAll(/\p{L}+/gu), ([mot]) => mot);
  return mots.some((mot, rang) => RENVOIS.has(mot) || (rang === 0 && RENVOIS_EN_TETE.has(mot)));
}

/**
 * Les phrases de la tâche à lire avant celle du rang `rang`, dans l'ordre de la fiche : la
 * précédente si celle-ci y renvoie, et ainsi de suite tant que la précédente renvoie elle-même.
 */
export function phrasesDAvant(phrases: readonly PhraseATrous[], rang: number): PhraseATrous[] {
  let debut = rang;
  while (debut > 0 && renvoieAvant(phrases[debut].texte)) debut--;
  return phrases.slice(debut, rang);
}

/** `texte`, où chaque `mots` écrit en entier, à la casse près, devient « … ». */
function cacher(texte: string, mots: string): string {
  const litteral = mots.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
  return texte.replace(
    new RegExp(`(^|[^\\p{L}\\p{N}])${litteral}(?![\\p{L}\\p{N}])`, 'giu'),
    '$1…',
  );
}

/**
 * Le texte de ces phrases, leurs trous remplis, sans rien souffler de l'examen (V1-D5) : « … » prend
 * la place d'un trou dont la réponse est celle d'une question, quelle qu'elle soit (`attendues`), et
 * de toute réponse d'une phrase à trou (`desTrous`), même dans le texte.
 */
export function contexteDe(
  phrases: readonly PhraseATrous[],
  attendues: readonly string[],
  desTrous: readonly string[],
): string {
  const formes = new Set([...attendues, ...desTrous].map(formeDuTrou));
  const rempli = phrases
    .map(({ texte, reponses }) =>
      morceauxDePhrase(texte).reduce((debut, morceau, rang) => {
        const reponse = reponses[rang - 1];
        return debut + (formes.has(formeDuTrou(reponse)) ? '…' : reponse) + morceau;
      }),
    )
    .join(' ');
  return desTrous.reduce(cacher, rempli);
}
