import type { Evenement, ResultatExamen } from '../journal/evenement.js';
import { jourDe } from '../journal/temps.js';
import { journalSansDoublon } from './etat.js';

/** Un examen remis, son jour local, et les unités qu'il a vues manquées, dans son ordre. */
export interface ExamenRelu {
  jour: string;
  resultat: ResultatExamen;
  manquees: string[];
}

/**
 * Les examens remis, du plus ancien au plus récent, avec leurs fautes (M15-D6). Une remise écrit une
 * réponse par unité puis l'examen, une milliseconde entre deux, sur le même appareil : on remonte
 * cette suite depuis l'examen, sans dépasser le nombre de ses questions. Une question sans unité (un
 * jeton) n'a pas de réponse au journal : ses fautes ne se retrouvent pas ici.
 */
export function examensRelus(evenements: readonly Evenement[]): ExamenRelu[] {
  // Sans examen, la table de toutes les réponses ne servirait à rien (H2-D8).
  if (!evenements.some(({ type }) => type === 'examen')) return [];
  const journal = journalSansDoublon(evenements);
  const place = (appareil: string, instant: number): string => `${appareil}|${instant}`;
  const reponses = new Map(
    journal.map((evenement) => [
      place(evenement.appareil, Date.parse(evenement.repondu_a)),
      evenement,
    ]),
  );
  return journal.flatMap((examen) => {
    if (examen.type !== 'examen') return [];
    const { resultat, appareil, repondu_a } = examen;
    const remise = Date.parse(repondu_a);
    const manquees: string[] = [];
    for (let n = 1; n <= resultat.questions; n++) {
      const reponse = reponses.get(place(appareil, remise - n));
      if (reponse?.type !== 'reponse') break;
      if (!reponse.resultat.juste) manquees.unshift(reponse.unite);
    }
    return [{ jour: jourDe(repondu_a), resultat, manquees }];
  });
}
