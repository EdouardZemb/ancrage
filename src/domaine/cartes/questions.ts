import { z } from 'zod';
import type { QuestionDeCarte } from '../contenu/modele.js';
import { type CransDe, cransDesQuestions } from '../progression/niveaux.js';
import type { UniteDeCarte } from './unites.js';

/*
 * Les questions des niveaux au-dessus de la définition (ADR-0020), telles que le client les lit d'une
 * carte servie, et le verdict de leurs points à cocher (N3-D11, N3-D15).
 */

const texte = z.string();

/** Une clé facultative illisible est ignorée : la question reste. */
const commun = {
  id: texte,
  question: texte,
  aide: texte.optional().catch(undefined),
  emploie: z.array(texte).optional().catch(undefined),
};
const points = z.array(texte).min(1);

const questionServie = z.discriminatedUnion('niveau', [
  z.object({ ...commun, niveau: z.literal('discerner'), reponse: texte }),
  z.object({ ...commun, niveau: z.literal('expliquer'), points }),
  z.object({ ...commun, niveau: z.literal('transferer'), points }),
]);

/**
 * Les questions d'une carte, lues sans rigueur (N3-D15) : une question illisible, ou d'un niveau
 * qu'une version suivante ajouterait, est ignorée ; sa carte et les autres questions restent.
 */
export function lireQuestions(lues: unknown): QuestionDeCarte[] {
  if (!Array.isArray(lues)) return [];
  return lues.flatMap((lue) => {
    const question = questionServie.safeParse(lue);
    return question.success ? [question.data] : [];
  });
}

/** Les crans de chaque unité d'un cours : ceux de ses questions, aucun pour les autres (N3-D4). */
export function cransDesUnites(unites: readonly UniteDeCarte[]): CransDe {
  const crans = new Map(
    unites.flatMap(({ id, questions }) =>
      questions === undefined ? [] : [[id, cransDesQuestions(questions)] as const],
    ),
  );
  return (unite) => crans.get(unite) ?? [];
}

/** Le verdict d'une réponse en points (N3-D11) : juste à partir de deux tiers, sans arrondi. */
export function assezDePoints(coches: number, total: number): boolean {
  return coches * 3 >= total * 2;
}
