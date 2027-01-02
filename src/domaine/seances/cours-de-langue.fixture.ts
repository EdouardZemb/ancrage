import { coursAvecChampsDElement, coursAvecDeuxGroupesDeTextes } from '../cours/cours.fixture.js';
import { preparerCours } from '../cours/prepare.js';
import type { CoursServi } from '../cours/servi.js';

/*
 * Un cours de langue factice, écrit à la main (invariant 7), que partagent les tests de la journée et
 * ceux du programme qui suit l'effort. Exclu de la construction, comme tout `*.fixture.ts`.
 */

/** Ce qu'un test change au cours. */
export interface CoursDeLangue {
  langue?: string | null;
  /** L'étape de la famille « Artikel » ; `null` : aucune. */
  famille?: string | null;
  explication?: string;
  /** Les parties de la fiche qui enseignent la règle, par leur rang. */
  regles?: number[];
  /** Les textes qui s'écoutent ; tous par défaut. */
  sonores?: string[];
  questions?: string[];
}

/** Le cours de test, dit d'anglais : des cartes, une famille d'exercices, une fiche et deux textes. */
export function coursDeLangueDeTest({
  langue = 'en',
  famille = 'ex000001',
  explication,
  regles = [],
  sonores,
  questions = ['fb000013'],
}: CoursDeLangue = {}) {
  // Une phrase à un trou, pour qu'elle se pose seule.
  const servi = coursAvecChampsDElement(coursAvecDeuxGroupesDeTextes(), 'fb000010', {
    texte: 'Das ___ hat vier Kammern.',
    reponses: ['Herz'],
  });
  const modules = servi.modules.map((module) => {
    if (module.type === 'exercices') {
      const [artikel, ...autres] = module.familles;
      const champs = {
        ...(famille === null ? {} : { etape: famille }),
        ...(explication === undefined ? {} : { regle: explication }),
      };
      return { ...module, familles: [{ ...artikel, ...champs }, ...autres] };
    }
    if (module.type === 'feuille') {
      return {
        ...module,
        parties: module.parties.map((partie, rang) => ({
          ...partie,
          ...(regles.includes(rang) ? { regle: true } : {}),
          taches: partie.taches.map((tache) =>
            tache.genre === 'ouverte'
              ? {
                  ...tache,
                  questions: questions.map((id) => ({
                    id,
                    question: `Frage ${id}`,
                    reponse: 'Antwort',
                    statut: 'source',
                  })),
                }
              : tache,
          ),
        })),
      };
    }
    if (module.type !== 'texte-annote') return module;
    return {
      ...module,
      textes: module.textes.map((texte) =>
        sonores === undefined || sonores.includes(texte.id) ? { ...texte, aEcouter: true } : texte,
      ),
    };
  });
  return preparerCours({
    ...servi,
    modules,
    ...(langue === null ? {} : { langueApprise: langue }),
  } as CoursServi);
}
