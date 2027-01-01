import { empreinte, lireExtrait } from '../musique/extrait.js';
import { type Analyse, aDesDoublons, signaler } from './analyse-commun.js';
import type { Carte, MusiqueDeCarte } from './modele.js';

/**
 * Les extraits de musique d'une carte (MU1-D1 à D4). Un extrait mal écrit dit sa clé, sa place et sa
 * raison. Aucun message ne cite un texte du cours : la notation n'en est pas un (MU1-D10).
 */
export function resoudreMusique(
  analyse: Analyse,
  fichier: string,
  lieuDeLaCarte: string,
  carte: Pick<Carte, 'definition'>,
  musique: MusiqueDeCarte,
): MusiqueDeCarte {
  const lieu = `${lieuDeLaCarte}.musique`;
  const refuser = (message: string, ou = '') => signaler(analyse, fichier, `${lieu}${ou}`, message);
  const { question, reponse, distracteurs = [] } = musique;
  if (question === undefined && reponse === undefined) {
    refuser('musique demande question ou reponse.');
  }
  if (carte.definition !== undefined) {
    // Au lieu de la clé en trop : une correction faite dans l'application y trouve son champ.
    signaler(
      analyse,
      fichier,
      `${lieuDeLaCarte}.definition`,
      'Une carte à extrait n’a pas de points.',
    );
  }
  const extraits = [
    ['.question', question],
    ['.reponse', reponse],
    ...distracteurs.map((extrait, rang) => [`.distracteurs[${rang}]`, extrait] as const),
  ] as const;
  for (const [ou, extrait] of extraits) {
    if (extrait === undefined) continue;
    const lu = lireExtrait(extrait);
    if (!lu.ok) for (const faute of lu.fautes) refuser(faute, ou);
  }
  if (musique.distracteurs === undefined) return musique;
  if (reponse === undefined) {
    refuser('distracteurs demande reponse.', '.distracteurs');
    return musique;
  }
  const empreintes = distracteurs.map(empreinte);
  if (aDesDoublons(empreintes)) refuser('Extraits en double.', '.distracteurs');
  if (empreintes.includes(empreinte(reponse))) {
    refuser('Un mauvais extrait est celui de la réponse.', '.distracteurs');
  }
  return musique;
}

/**
 * Ce qui fait d'une carte une question à part dans son module (MU1-D8) : son recto, et l'extrait
 * de sa question avec son mode, car lire une note et la reconnaître à l'oreille sont deux questions.
 */
export function questionDeLaCarte({ recto, musique }: Pick<Carte, 'recto' | 'musique'>): string {
  const question = musique?.question;
  if (question === undefined) return recto;
  return `${recto}\u0000${empreinte(question)}\u0000${question.mode ?? 'vue'}`;
}
