/*
 * La phrase d'avant d'une question de fiche, que la question d'un examen et sa correction montrent
 * toutes deux (elle quitte `Examen.tsx`, lot U3).
 */
import type { QuestionExamen } from '../../../domaine/seances/examen.js';

/** La phrase d'avant, pour une phrase de fiche qui y renvoie (V1-D5) ; rien sinon. */
export function Contexte({ question }: { question: QuestionExamen }) {
  if (question.genre !== 'feuille' || question.contexte === undefined) return null;
  return <p class="contexte">{question.contexte}</p>;
}
