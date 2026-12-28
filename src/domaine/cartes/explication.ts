import { z } from 'zod';
import type { ExplicationDeCarte } from '../contenu/modele.js';

/*
 * L'explication d'une carte telle que le client la lit (N5-D8), sans rigueur : une étape illisible est
 * ignorée, un étage sans étape lisible ne se montre pas, et sans idée il n'y a pas d'explication. Ce
 * fichier n'est pas muté, comme `questions.ts` et pour la même raison.
 */

const texte = z.string();

/** Une clé facultative illisible est ignorée : l'étape reste. */
const facultatif = <T extends z.ZodType>(forme: T) => forme.optional().catch(undefined);

const etape = z.object({
  titre: facultatif(texte),
  texte,
  formule: facultatif(texte),
  symboles: facultatif(z.array(z.object({ signe: texte, nom: texte }))),
  calcul: facultatif(z.array(texte)),
  tableau: facultatif(z.object({ colonnes: z.array(texte), lignes: z.array(z.array(texte)) })),
  dessin: facultatif(z.object({ viewbox: texte, dessin: texte })),
});

const etage = z
  .array(z.unknown())
  .transform((etapes) =>
    etapes.flatMap((lue) => {
      const { success, data } = etape.safeParse(lue);
      return success ? [data] : [];
    }),
  )
  .refine((etapes) => etapes.length > 0);

const explication = z.object({
  idee: etage,
  formule: facultatif(etage),
  theorie: facultatif(etage),
  retenir: facultatif(z.array(texte)),
});

export function lireExplication(lue: unknown): ExplicationDeCarte | undefined {
  return explication.safeParse(lue).data;
}
