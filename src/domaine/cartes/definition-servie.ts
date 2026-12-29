import { z } from 'zod';
import type { DefinitionEnPoints } from '../contenu/modele.js';

/*
 * La définition en points telle que le client la lit (N6-D4), tout ou rien : ôter le seul point illisible
 * changerait la règle du verdict sans le dire. Ce fichier n'est pas muté, comme `questions.ts` et pour la
 * même raison.
 */

const texte = z.string();
const definition = z.object({
  indispensables: z.array(texte).min(1),
  enPlus: z.array(texte).optional(),
  aNePasDire: z.array(z.object({ texte, pourquoi: texte.optional() })).optional(),
});

export function lireDefinition(lue: unknown): DefinitionEnPoints | undefined {
  return definition.safeParse(lue).data;
}
