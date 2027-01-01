/*
 * La forme d'une correction envoyée par le téléphone (ADR-0024). À part des champs : l'écran lit les
 * champs sans emporter les schémas du contenu.
 */
import * as z from 'zod';
import { aideDeCarte, listeDePoints, texteDeCarte } from '../contenu/schemas.js';
import { type Champ, LISTE_MAXIMALE, LONGUEUR_MAXIMALE, type ValeursDeCarte } from './champs.js';

const texte = texteDeCarte.max(LONGUEUR_MAXIMALE);
const liste = z.array(texte).min(1).max(LISTE_MAXIMALE);

/*
 * La forme des valeurs qu'un envoi propose. Zod rend les clés d'un objet dans l'ordre du schéma :
 * celui de `valeursDe`. Les règles qui comparent les textes entre eux sont au contrôle du contenu.
 */
const VALEURS = {
  recto: texte,
  verso: texte,
  aide: aideDeCarte.nullable(),
  reponses: liste.nullable(),
  definition: z
    .strictObject({
      indispensables: listeDePoints(texte, 2, 4),
      enPlus: listeDePoints(texte, 1, 3).optional(),
      aNePasDire: listeDePoints(
        z.strictObject({ texte, pourquoi: texte.optional() }),
        1,
        3,
      ).optional(),
    })
    .nullable(),
  distracteurs: z
    .strictObject({ recto: liste.optional(), verso: liste.optional() })
    .refine(({ recto, verso }) => recto !== undefined || verso !== undefined)
    .nullable(),
} satisfies { [C in Champ]: z.ZodType<ValeursDeCarte[C]> };

/** Un champ proposé : le texte que l'écran montrait, et celui qui le remplace. */
const propose = <V extends z.ZodType>(apres: V) =>
  z.strictObject({ avant: z.unknown(), apres }).optional();

/** Le corps d'une correction : au moins un champ. */
export const schemaDeCorrection = z.strictObject({
  champs: z
    .strictObject({
      recto: propose(VALEURS.recto),
      verso: propose(VALEURS.verso),
      aide: propose(VALEURS.aide),
      reponses: propose(VALEURS.reponses),
      definition: propose(VALEURS.definition),
      distracteurs: propose(VALEURS.distracteurs),
    })
    .refine((champs) => Object.keys(champs).length > 0),
});

export type CorrectionProposee = z.infer<typeof schemaDeCorrection>['champs'];
