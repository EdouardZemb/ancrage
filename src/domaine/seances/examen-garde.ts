import { z } from 'zod';
import type { CoursPrepare } from '../cours/prepare.js';
import {
  avecContextes,
  type CorrectionExamen,
  corrigerExamen,
  type Examen,
  idDeQuestion,
  type QuestionExamen,
  type ReponseExamen,
  reponseAttendue,
} from './examen.js';
import { elementsTirables, GENRES_TIRABLES } from './feuilles.js';
import { jetonsDuTexte, textesAnnotes } from './textes.js';

/*
 * Une Prüfung gardée le temps d'un rechargement (M15) : des renvois au cours, jamais ses questions, et
 * ce que la personne a répondu. À la relecture, chaque renvoi se retrouve dans le cours, ou tout est
 * abandonné : corriger la moitié d'un examen mentirait sur la note.
 */

/** Un examen remis : la correction, et la durée réelle en minutes. */
export interface Remis {
  correction: CorrectionExamen;
  minutes: number;
}

/** Un examen commencé. `resultat` est vide jusqu'à la remise. */
export interface Passage {
  examen: Examen;
  /** `reponses[i]` : l'indice de l'option choisie, la saisie, ou rien. */
  reponses: ReponseExamen[];
  indice: number;
  /** Les instants (`Date.now()`) du début et de la fin du temps accordé ; sans chrono, `null`. */
  debut: number;
  echeance: number | null;
  /** La liste des questions, d'où l'examen se rend, est affichée (U3-D5). */
  confirmer: boolean;
  resultat: Remis | null;
}

const schemaGarde = z.strictObject({
  v: z.literal(1),
  /** L'identifiant de chaque question, et ses options dans l'ordre où elles ont été montrées. */
  questions: z.array(z.strictObject({ id: z.string(), options: z.array(z.string()).optional() })),
  chapitres: z.array(z.string()),
  minutes: z.number(),
  chrono: z.boolean(),
  /** Le palier jugé, s'il y en a un (M26-D17). */
  palier: z.string().optional(),
  /** Une question sans réponse vaut `null`, qu'un trou de tableau devient en JSON. */
  reponses: z.array(z.union([z.number(), z.string(), z.null()])),
  indice: z.number(),
  debut: z.number(),
  echeance: z.number().nullable(),
  confirmer: z.boolean(),
  /** La durée d'un examen remis ; `null` avant la remise. La correction, elle, se recalcule. */
  remis: z.number().nullable(),
});

export type PassageGarde = z.infer<typeof schemaGarde>;

/** Ce qui se garde d'un passage (M15-D2). */
export function garderPassage(passage: Passage): PassageGarde {
  const { examen, reponses, indice, debut, echeance, confirmer, resultat } = passage;
  return {
    v: 1,
    questions: examen.questions.map((question) => ({
      id: idDeQuestion(question),
      options: question.options,
    })),
    chapitres: examen.chapitres,
    minutes: examen.minutes,
    chrono: examen.chrono,
    ...(examen.palier === undefined ? {} : { palier: examen.palier }),
    reponses: examen.questions.map((_, i) => reponses[i] ?? null),
    indice,
    debut,
    echeance,
    confirmer,
    remis: resultat?.minutes ?? null,
  };
}

/** Une question du cours, pas encore posée : ses options viennent du passage gardé. */
type QuestionDuCours = (options: string[] | undefined) => QuestionExamen | undefined;

/** Chaque question que le cours sait poser, par son identifiant (`idDeQuestion`). */
function questionsDuCours(cours: CoursPrepare): ReadonlyMap<string, QuestionDuCours> {
  /** Une question qui se tape quand elle n'a pas d'options. */
  const libre =
    (question: QuestionExamen): QuestionDuCours =>
    (options) =>
      options === undefined ? question : { ...question, options };
  /** Une question toujours à choix : sans options, elle ne se pose pas. */
  const aChoix =
    (poser: (options: string[]) => QuestionExamen): QuestionDuCours =>
    (options) =>
      options === undefined ? undefined : poser(options);
  return new Map([
    ...cours.unites.map((unite): [string, QuestionDuCours] => [
      unite.id,
      libre({ genre: 'carte', chapitre: unite.module, unite }),
    ]),
    // Stryker disable next-line ArrayDeclaration: équivalent, l'intrus du mutant n'a pas d'identifiant : il ne range qu'une entrée sous `undefined`, qu'aucun renvoi ne nomme
    ...(cours.morphologie?.mots ?? []).map((mot): [string, QuestionDuCours] => [
      mot.id,
      aChoix((options) => ({ genre: 'mot', mot, options })),
    ]),
    ...cours.schemas.flatMap((schema) =>
      schema.points.map(({ id }, point): [string, QuestionDuCours] => [
        id,
        aChoix((options) => ({ genre: 'schema', schema, point, options })),
      ]),
    ),
    ...textesAnnotes(cours).flatMap(({ texte }) =>
      jetonsDuTexte(texte).map((jeton): [string, QuestionDuCours] => [
        jeton.id,
        aChoix((options) => ({ genre: 'jeton', texte, jeton, options })),
      ]),
    ),
    ...(cours.exercices?.familles ?? []).flatMap((famille) =>
      famille.exercices.map((exercice): [string, QuestionDuCours] => [
        exercice.id,
        libre({ genre: 'exercice', famille, exercice }),
      ]),
    ),
    ...elementsTirables(cours.feuilles, GENRES_TIRABLES).map(
      ({ feuille, element }): [string, QuestionDuCours] => {
        const question: QuestionExamen = { genre: 'feuille', feuille, element };
        return [idDeQuestion(question), libre(question)];
      },
    ),
  ]);
}

/**
 * Le passage gardé, sur les questions du cours d'aujourd'hui, ou `undefined` : une forme inconnue, une
 * question que le cours n'a plus, ou dont la bonne réponse n'est plus parmi les options montrées. La
 * correction d'un examen remis se recalcule (M15-D3).
 */
export function relirePassage(lu: unknown, cours: CoursPrepare): Passage | undefined {
  const resultat = schemaGarde.safeParse(lu);
  if (!resultat.success) return undefined;
  const garde = resultat.data;
  const duCours = questionsDuCours(cours);
  const questions = garde.questions.flatMap(({ id, options }) => {
    const question = duCours.get(id)?.(options);
    if (question === undefined) return [];
    return options === undefined || options.includes(reponseAttendue(question)) ? [question] : [];
  });
  if (questions.length !== garde.questions.length || questions[garde.indice] === undefined) {
    return undefined;
  }
  const { chapitres, minutes, chrono, indice, debut, echeance, confirmer, remis } = garde;
  const examen: Examen = {
    questions: avecContextes(questions),
    chapitres,
    minutes,
    chrono,
    ...(garde.palier === undefined ? {} : { palier: garde.palier }),
  };
  const reponses = garde.reponses.map((reponse) => reponse ?? undefined);
  return {
    examen,
    reponses,
    indice,
    debut,
    echeance,
    confirmer,
    resultat:
      remis === null
        ? null
        : { correction: corrigerExamen(cours, examen, reponses), minutes: remis },
  };
}
