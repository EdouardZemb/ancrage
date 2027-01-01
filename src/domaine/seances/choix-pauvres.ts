import { unitesHorsSerie } from '../cartes/unites.js';
import type { ErreurContenu } from '../contenu/erreurs.js';
import type { Cours, Module } from '../contenu/modele.js';
import { type CoursPrepare, preparerCours } from '../cours/prepare.js';
import { versCoursServi } from '../cours/servi.js';
import { type Hasard, hasardDeterministe } from '../hasard.js';
import { examenAvecMotsPossible, optionsDeMot } from './examen.js';
import { optionsDeSens } from './mots.js';
import { optionsQcm } from './quiz.js';
import { optionsDuPoint } from './schemas.js';
import { jetonsDuModule, jetonsDuTexte, optionsDeJeton } from './textes.js';

/*
 * Les questions à choix qui se devinent, faute d'options (lot Q1). `contenus:verifier` les dit à
 * l'auteur du cours ; l'application n'en sait rien. Les options tirées se comptent par la fonction
 * même qui les tire, si bien que le contrôle suit ses règles quand elles changent.
 */

/** Le moins d'options qu'une question montre : celui d'un QCM de feuille, qui en a 3 ou 4. */
export const OPTIONS_MINIMUM = 3;

/** Le nombre d'options d'une question ne dépend pas du hasard, seuls leur choix et leur ordre. */
const HASARD: Hasard = hasardDeterministe(1);

/** Une question à choix : où elle est écrite dans son module, et ses options. */
interface QuestionAuChoix {
  lieu: string;
  options: readonly unknown[];
  /** Ce qui distingue deux questions du même lieu. */
  precision?: string;
}

const SENS = { direct: 'sens direct', inverse: 'sens inverse' } as const;

/**
 * Les questions à choix d'un module. Le vrai/faux n'en est pas (deux options y sont voulues), ni le
 * QCM d'une feuille ou la question sur un texte, dont le schéma fixe déjà les distracteurs. Un
 * classement et un appariement non plus : ils se jugent sur toute la tâche, et leurs catégories et
 * leurs paires sont celles du papier.
 */
function questionsAuChoix(module: Module, cours: CoursPrepare): QuestionAuChoix[] {
  switch (module.type) {
    case 'cartes': {
      // Le Quiz et une Prüfung d'un seul chapitre tirent dans le chapitre : le cas le plus pauvre.
      // Une carte tirée ne se pose jamais par choix (MU2-D8).
      const chapitre = unitesHorsSerie(cours.unites).filter((unite) => unite.module === module.id);
      const rangs = new Map(module.cartes.map((carte, rang) => [carte.id, rang]));
      return chapitre.map((unite) => ({
        lieu: `cartes[${rangs.get(unite.carte)}]`,
        options: optionsQcm(unite, chapitre, cours.index, HASARD),
        precision: SENS[unite.sens],
      }));
    }
    case 'morphologie': {
      // Un morphème ne se demande que dans un mot qui l'emploie, et un mot entier que dans une
      // Prüfung qui en tire.
      const employes = new Set(module.mots.flatMap((mot) => mot.segments.map((s) => s.morpheme)));
      const mots = module.mots.filter(() => examenAvecMotsPossible(cours));
      return [
        ...module.morphemes.flatMap((morpheme, rang) =>
          employes.has(morpheme.id)
            ? [
                {
                  lieu: `morphemes[${rang}]`,
                  options: optionsDeSens(morpheme, module.morphemes, HASARD),
                },
              ]
            : [],
        ),
        ...mots.map((mot, rang) => ({
          lieu: `mots[${rang}]`,
          options: optionsDeMot(mot, module.mots, HASARD),
        })),
      ];
    }
    case 'schema':
      return module.points.map((_, rang) => ({
        lieu: `points[${rang}]`,
        options: optionsDuPoint(module, rang, HASARD),
      }));
    case 'texte-annote': {
      const tous = jetonsDuModule(module);
      return module.textes.flatMap((texte, rang) =>
        jetonsDuTexte(texte).map((jeton, n) => ({
          lieu: `textes[${rang}].texte.jetons[${n}]`,
          options: optionsDeJeton(jeton, tous, HASARD),
        })),
      );
    }
    case 'exercices':
      return module.familles.flatMap(({ exercices }, rang) => {
        // Des options que toute la famille partage se disent une fois.
        const listes = new Set(exercices.map(({ options }) => JSON.stringify(options)));
        const commune = exercices.length > 1 && listes.size === 1;
        return (commune ? exercices.slice(0, 1) : exercices).flatMap(({ options }, n) =>
          options === undefined
            ? []
            : [{ lieu: `familles[${rang}]${commune ? '' : `.exercices[${n}]`}`, options }],
        );
      });
    case 'feuille':
      return module.parties.flatMap((partie, rang) =>
        partie.taches.flatMap((tache, n) =>
          // Stryker disable next-line ConditionalExpression: le genre seul est équivalent, aucune autre tâche n'a de liste ; la condition entière et la présence de la liste sont tenues par `liste_de_deux_mots_signalee_une_fois_pour_sa_tache`
          tache.genre === 'trous' && tache.liste !== undefined
            ? [{ lieu: `parties[${rang}].taches[${n}].liste`, options: tache.liste }]
            : [],
        ),
      );
    case 'feuille-a-venir':
    case 'examen':
      return [];
  }
}

/**
 * Un avertissement par question à choix du cours qui montre moins de `OPTIONS_MINIMUM` options, dans
 * l'ordre du cours. Aucun ne cite un texte du cours (invariant 1).
 */
export function avertissementsDeChoix(cours: Cours): ErreurContenu[] {
  const prepare = preparerCours(versCoursServi(cours));
  return cours.modules.flatMap((module) =>
    questionsAuChoix(module, prepare)
      .filter(({ options }) => options.length < OPTIONS_MINIMUM)
      .map(({ lieu, options, precision }) => ({
        fichier: module.fichier,
        lieu,
        message: `Question trop pauvre en choix${precision === undefined ? '' : ` (${precision})`} : options montrées, ${options.length} ; attendu au moins ${OPTIONS_MINIMUM}.`,
      })),
  );
}
