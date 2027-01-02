import * as z from 'zod';
import { cartesDuCours } from '../contenu/cartes-du-cours.js';
import type { Cours, Pont } from '../contenu/modele.js';

/*
 * Ce que `GET /api/ponts` rend (ADR-0028) : chaque pont avec ses deux notions, de quoi le poser et montrer
 * les deux cartes, même hors ligne. Ni statut, ni fichier : ils ne regardent pas qui apprend.
 */

/** Une des deux notions d'un pont : sa carte, et le cours où elle s'apprend. */
export interface NotionServie {
  cours: { id: string; titre: string; langue: string };
  carte: { id: string; recto: string; verso: string; aide?: string };
}

export interface PontServi {
  id: string;
  question: string;
  points: string[];
  aide?: string;
  /** La première est du cours d'attache, où les réponses sont rangées (P2-D2). */
  notions: [NotionServie, NotionServie];
}

function notionServie(cours: Cours | undefined, id: string): NotionServie | undefined {
  const carte = cours && cartesDuCours(cours).get(id);
  if (cours === undefined || carte === undefined) return undefined;
  const { recto, verso, aide } = carte;
  return {
    cours: { id: cours.id, titre: cours.titre, langue: cours.langue },
    carte: { id, recto, verso, ...(aide === undefined ? {} : { aide }) },
  };
}

/** Le pont, ses notions lues dans `cours`, donnés dans son ordre ; `undefined` si l'une y manque. */
export function versPontServi(pont: Pont, cours: readonly Cours[]): PontServi | undefined {
  const { id, question, points, aide } = pont;
  const attache = notionServie(cours[0], pont.notions[0]);
  const autre = notionServie(cours[1], pont.notions[1]);
  if (attache === undefined || autre === undefined) return undefined;
  return {
    id,
    question,
    points: [...points],
    ...(aide === undefined ? {} : { aide }),
    notions: [attache, autre],
  };
}

const schemaNotion = z.object({
  cours: z.object({ id: z.string(), titre: z.string(), langue: z.string() }),
  carte: z.object({
    id: z.string(),
    recto: z.string(),
    verso: z.string(),
    aide: z.string().optional(),
  }),
});

const schemaPont = z.object({
  id: z.string(),
  question: z.string(),
  points: z.array(z.string()).min(1),
  aide: z.string().optional(),
  notions: z.tuple([schemaNotion, schemaNotion]),
});

/**
 * Les ponts de ce que le serveur a rendu, ou de ce que l'appareil garde : ceux qui ont la forme attendue.
 * Une autre version du serveur ou de l'application a pu les écrire autrement : les autres s'ignorent.
 */
export function lirePonts(lu: unknown): PontServi[] {
  if (!Array.isArray(lu)) return [];
  return lu.flatMap((pont) => schemaPont.safeParse(pont).data ?? []);
}
