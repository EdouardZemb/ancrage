import type { Cours, Pont } from '../contenu/modele.js';
import { cartesDuCours } from '../contenu/ponts.js';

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
