import type { Carte, ReglagesLeitner, ReglagesMemoire } from '../contenu/modele.js';
import { type CoursPrepare, preparerCours } from '../cours/prepare.js';
import type { ModuleServi } from '../cours/servi.js';
import { CHAPITRE_INVENTE, COURS_INVENTE, uniteInventee } from './journal-invente.js';

/*
 * Le cours inventé de la mesure (M11-C5) : les passes de « Heute » (les dues, les neuves, les
 * révisions, le pré-test) demandent un cours, et la mesure du coût d'une réponse le prépare hors du
 * chronomètre. Ce fichier part dans le client construit, comme `journal-invente.ts` : ses textes
 * (`question 17`, `réponse 17`, des titres d'étape) ne sont ceux d'aucun cours, et la fonction est
 * pure (pas d'horloge, pas de hasard).
 */

/** Les trois modules de cartes du cours inventé. */
export const MODULES_INVENTES = [CHAPITRE_INVENTE, 'chapitre-impair', 'chapitre-neuf'] as const;

/** Le nombre de cartes jamais répondues du cours inventé. */
export const NEUVES_INVENTEES = 100;

const [MODULE_PAIR, MODULE_IMPAIR, MODULE_NEUF] = MODULES_INVENTES;

const carteInventee = (rang: number): Carte => ({
  id: uniteInventee(rang),
  type: 'q',
  recto: `question ${rang}`,
  verso: `réponse ${rang}`,
  statut: 'vérifié',
});

function moduleDeCartes(
  id: string,
  numero: number,
  cartes: readonly Carte[],
): Extract<ModuleServi, { type: 'cartes' }> {
  return { type: 'cartes', id, numero, titre: `Module inventé ${numero}`, cartes: [...cartes] };
}

/**
 * Le cours inventé de la mesure (M11-C5), préparé par `preparerCours` : `unites` cartes, une par
 * unité du journal inventé (`uniteInventee(rang)`), les paires dans `CHAPITRE_INVENTE`, les
 * impaires dans `chapitre-impair`, puis `NEUVES_INVENTEES` cartes jamais répondues
 * (`uniteInventee(unites + i)`) dans `chapitre-neuf`. Des cartes de type `q`, donc sans sens
 * inverse, aux textes inventés (`question 17`, `réponse 17`), `statut: 'vérifié'`. Le planning,
 * daté, a trois étapes aux titres inventés (`Étape inventée 1`, `Révision inventée`,
 * `Étape inventée 3`) : `cours` le `2026-09-01` (les deux premiers modules), `revision` le
 * `2026-10-26` (les mêmes), `cours` le `2026-11-04` (`chapitre-neuf`). Le jour de la réponse de
 * plus (le `2026-11-01` ou le `2026-11-02`) tombe dans l'étape de révision, à deux ou trois jours
 * d'une étape de cours aux cartes neuves : `revisionsDuJour` et `pretestDuJour` font tout leur
 * travail, journal compris.
 */
export function coursInvente(
  unites: number,
  leitner: ReglagesLeitner,
  memoire: ReglagesMemoire,
): CoursPrepare {
  const rangs = Array.from({ length: unites }, (_, rang) => rang);
  const neuves = Array.from({ length: NEUVES_INVENTEES }, (_, i) => unites + i);
  const ouverts = [MODULE_PAIR, MODULE_IMPAIR];
  return preparerCours({
    id: COURS_INVENTE,
    titre: 'Cours inventé',
    langue: 'fr',
    typesDeCarte: { q: 'Question' },
    leitner,
    memoire,
    planning: {
      etapes: [
        { titre: 'Étape inventée 1', seance: '2026-09-01', genre: 'cours', modules: ouverts },
        { titre: 'Révision inventée', seance: '2026-10-26', genre: 'revision', modules: ouverts },
        { titre: 'Étape inventée 3', seance: '2026-11-04', genre: 'cours', modules: [MODULE_NEUF] },
      ],
    },
    modules: [
      moduleDeCartes(MODULE_PAIR, 1, rangs.filter((rang) => rang % 2 === 0).map(carteInventee)),
      moduleDeCartes(MODULE_IMPAIR, 2, rangs.filter((rang) => rang % 2 === 1).map(carteInventee)),
      moduleDeCartes(MODULE_NEUF, 3, neuves.map(carteInventee)),
    ],
  });
}
