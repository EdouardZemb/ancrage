import { cransDesUnites } from '../../domaine/cartes/questions.js';
import type { CoursPrepare } from '../../domaine/cours/prepare.js';
import { memoireDuCours } from '../../domaine/cours/servi.js';
import type { Evenement } from '../../domaine/journal/evenement.js';
import {
  type Memoires,
  memoiresDe,
  type Ordonnanceur,
  type Rejeu,
  rejeuDe,
} from '../../domaine/progression/ordonnanceur.js';

/*
 * Le rejeu d'un cours préparé : l'algorithme de son manifeste, et, pour `par-chapitre`, le chapitre
 * de chaque unité de carte, qui est son module (les deux sens d'une carte vont ensemble). Les mots,
 * les points, les exercices et les fiches n'ont pas de chapitre : ils restent en Leitner. Les cartes qui
 * portent des questions y donnent leurs crans (ADR-0020). Le rejeu
 * rend l'ordonnanceur et la part de chaque unité, ce que la copie tenue lit (`etatTenu`, M11).
 * `useProgression` et les contextes de test s'en servent, pour calculer d'une seule façon.
 */
export function rejeuDuCours(cours: CoursPrepare): Rejeu {
  const chapitres = new Map(cours.unites.map((unite) => [unite.id, unite.module]));
  return rejeuDe({
    leitner: cours.cours.leitner,
    memoire: memoireDuCours(cours.cours),
    chapitreDe: (unite) => chapitres.get(unite),
    cransDe: cransDesUnites(cours.unites),
  });
}

/** L'ordonnanceur du cours : celui de son rejeu (l'outillage s'en sert encore). */
export function ordonnanceurDuCours(cours: CoursPrepare): Ordonnanceur {
  return rejeuDuCours(cours).ordonnanceur;
}

/**
 * Les mémoires du cours (M25-D6) : ce que FSRS garde de chaque unité, pour un cours tout en FSRS ;
 * `undefined` pour tout autre cours. La fonction garde son dernier rejeu, et le rend tant qu'elle
 * reçoit les mêmes événements : la portion du jour lit ceux du matin, qu'une réponse du jour ne
 * change pas, et le coût d'une réponse ne grandit pas avec le journal (M11).
 */
export function memoiresDuCours(cours: CoursPrepare): Memoires | undefined {
  const rejouer = memoiresDe({ memoire: memoireDuCours(cours.cours) });
  if (rejouer === undefined) return undefined;
  let lus: readonly Evenement[] | undefined;
  let rendues: ReturnType<Memoires> = new Map();
  return (evenements) => {
    if (lus === undefined || !memesEvenements(lus, evenements)) {
      rendues = rejouer(evenements);
      lus = evenements;
    }
    return rendues;
  };
}

/** Deux listes des mêmes événements, un à un : le journal garde les siens d'une réponse à l'autre. */
function memesEvenements(a: readonly Evenement[], b: readonly Evenement[]): boolean {
  return a.length === b.length && a.every((evenement, rang) => evenement === b[rang]);
}
