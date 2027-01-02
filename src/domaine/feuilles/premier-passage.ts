import { idsDeFeuille } from '../contenu/feuille.js';
import { avecLien } from '../contenu/lien.js';
import type { PartieDeFeuille, Tache, TacheAVenir } from '../contenu/modele.js';
import type { ModuleServiDe } from '../cours/prepare.js';
import { graineDe, hasardDeterministe, melanger } from '../hasard.js';
import type { ModeDeReponse } from '../journal/evenement.js';

/*
 * Le premier passage d'une fiche corrigée (ancrage#241) : tant qu'aucun de ses éléments n'a de
 * réponse, elle se remplit en entier comme une fiche à venir, sans rien voir de sa correction, puis
 * « Abgeben » la juge d'un coup. Rien de neuf n'est gardé pour le savoir : le journal le dit. Une
 * fiche entamée avant cette règle a donc sa correction ouverte.
 */

/** La fiche n'a encore reçu aucune réponse au journal, d'aucun mode : sa correction est fermée. */
export function correctionFermee(
  feuille: { parties: readonly PartieDeFeuille[] },
  repondus: { has(element: string): boolean },
): boolean {
  return !idsDeFeuille(feuille).some((id) => repondus.has(id));
}

/**
 * La première fiche à remplir d'une liste déjà rangée (U2-D5, U2-D31) : une fiche à venir, ou une
 * fiche corrigée dont la correction est encore fermée, que la personne n'a pas rendue. C'est elle
 * que la liste des fiches met en avant ; la fin d'une séance ne la cherche que dans la fiche de la
 * semaine.
 */
export function premiereARemplir<
  F extends ModuleServiDe<'feuille'> | ModuleServiDe<'feuille-a-venir'>,
>(
  fiches: readonly F[],
  repondus: { has(element: string): boolean },
  rendue: (fiche: string) => boolean,
): F | undefined {
  return fiches.find(
    (fiche) =>
      (fiche.type === 'feuille-a-venir' || correctionFermee(fiche, repondus)) && !rendue(fiche.id),
  );
}

/**
 * La tâche sans aucune de ses réponses. L'ordre du contenu les trahirait (la réponse d'un QCM
 * d'abord, chaque cible en face de son terme) : les choix sont mélangés, toujours de la même façon
 * pour un même élément, si bien qu'une fiche reprise les retrouve à leur place.
 */
function sansReponses(tache: Tache): TacheAVenir | undefined {
  const { id, consigne } = tache;
  const melangees = (options: readonly string[], cle: string) =>
    melanger([...new Set(options)], hasardDeterministe(graineDe(cle)));
  switch (tache.genre) {
    case 'appariement':
      return {
        id,
        consigne,
        genre: 'appariement',
        paires: tache.paires.map((paire) => ({ id: paire.id, terme: paire.terme })),
        cibles: melangees(
          tache.paires.map((paire) => paire.cible),
          id,
        ),
      };
    case 'classement':
      return {
        id,
        consigne,
        genre: 'classement',
        categories: tache.categories,
        elements: tache.elements.map((element) => ({ id: element.id, terme: element.terme })),
      };
    case 'qcm':
      return {
        id,
        consigne,
        genre: 'qcm',
        questions: tache.questions.map((question) => ({
          id: question.id,
          question: question.question,
          options: melangees([question.reponse, ...question.distracteurs], question.id),
        })),
      };
    case 'vrai-faux':
      return {
        id,
        consigne,
        genre: 'vrai-faux',
        affirmations: tache.affirmations.map(({ id, affirmation }) => ({ id, affirmation })),
      };
    case 'trous':
      return {
        id,
        consigne,
        genre: 'trous',
        ...(tache.liste === undefined ? {} : { liste: tache.liste }),
        phrases: tache.phrases.map((phrase) => ({ id: phrase.id, texte: phrase.texte })),
      };
    case 'orthographe':
      return {
        id,
        consigne,
        genre: 'orthographe',
        mots: tache.mots.map((mot) => ({ id: mot.id, fautif: mot.fautif })),
      };
    case 'ouverte':
      return {
        id,
        consigne,
        genre: 'ouverte',
        questions: tache.questions.map(({ id, question }) => ({ id, question })),
      };
    // Stryker disable next-line ConditionalExpression,BlockStatement: équivalent, sans ce cas la fonction rend aussi `undefined`
    default: {
      // Un genre nouveau doit dire ici ce qui s'en remplit : `pnpm types` échoue tant que ce n'est
      // pas fait. Une tâche d'un genre inconnu, servie par une version suivante, est sautée (F1-D11).
      const _exhaustif: never = tache;
      return undefined;
    }
  }
}

/** La fiche corrigée, à remplir : la forme d'une fiche à venir, sous les mêmes identifiants. */
export function ficheARemplir(feuille: ModuleServiDe<'feuille'>): ModuleServiDe<'feuille-a-venir'> {
  return {
    type: 'feuille-a-venir',
    id: feuille.id,
    numero: feuille.numero,
    titre: feuille.titre,
    parties: feuille.parties.map((partie) => ({
      titre: partie.titre,
      taches: partie.taches.flatMap((tache) => {
        const aRemplir = sansReponses(tache);
        return aRemplir === undefined ? [] : [avecLien(aRemplir, tache.lien)];
      }),
    })),
  };
}

/** Le geste d'une réponse donnée au premier passage, celui de la fiche corrigée (ADR-0013). */
export function modeDuPremierPassage(tache: Tache): ModeDeReponse {
  switch (tache.genre) {
    case 'appariement':
    case 'classement':
      return 'association';
    case 'trous':
      return tache.liste === undefined ? 'saisie' : 'choix';
    case 'orthographe':
      return 'saisie';
    case 'ouverte':
      return 'montree';
    default:
      return 'choix';
  }
}
