import type { QuestionDeCarte } from './modele.js';

/** La réponse d'une question de carte (ADR-0020), en lignes : une seule, ou une par point. */
export function lignesDeReponse(question: QuestionDeCarte): readonly string[] {
  return 'points' in question ? question.points : [question.reponse];
}
