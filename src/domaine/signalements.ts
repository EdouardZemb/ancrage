/*
 * Le signalement d'une erreur de contenu (ADR-0016) : un élément du cours et un motif pris dans une
 * liste fermée. Aucun texte libre, et rien de la personne : le message n'a pas de champ pour elle.
 * `id` est tiré au hasard par le téléphone pour ce seul signalement : un second envoi ne compte pas
 * deux fois.
 */
import * as z from 'zod';
import { FORMAT_IDENTIFIANT } from './contenu/identifiants.js';
import type { ElementDeFeuille, Module, Tache } from './contenu/modele.js';

/** Les motifs, dans l'ordre où l'écran les propose. On en ajoute, on n'en renomme pas. Un motif
 * ajouté entre au serveur une version avant l'écran : un serveur qui l'ignore répond 400, et le
 * téléphone oublie alors le signalement. */
export const MOTIFS = [
  'reponse_fausse',
  'reponse_refusee',
  'question_confuse',
  'faute_de_frappe',
  'autre',
] as const;

export type Motif = (typeof MOTIFS)[number];

export const schemaSignalement = z.strictObject({
  // Un UUID v7 porterait l'heure du geste, à la milliseconde.
  id: z.uuidv4(),
  element: z.string().regex(FORMAT_IDENTIFIANT),
  motif: z.enum(MOTIFS),
});

export type Signalement = z.infer<typeof schemaSignalement>;

/** De quoi retrouver un élément dans le contenu : son fichier, et ce que sa question demande. */
export interface ElementSignalable {
  fichier: string;
  texte: string;
}

/** Le texte d'une tâche de fiche, élément par élément, dans l'ordre du papier. */
function textesDeLaTache(tache: Tache): [string, string][] {
  const paires = <E extends ElementDeFeuille>(
    elements: readonly E[],
    texte: (element: E) => string,
  ): [string, string][] => elements.map((element) => [element.id, texte(element)]);
  switch (tache.genre) {
    case 'appariement':
      return paires(tache.paires, ({ terme }) => terme);
    case 'classement':
      return paires(tache.elements, ({ terme }) => terme);
    case 'qcm':
      return paires(tache.questions, ({ question }) => question);
    case 'vrai-faux':
      return paires(tache.affirmations, ({ affirmation }) => affirmation);
    case 'trous':
      return paires(tache.phrases, ({ texte }) => texte);
    case 'orthographe':
      return paires(tache.mots, ({ fautif }) => fautif);
    case 'ouverte':
      return paires(tache.questions, ({ question }) => question);
  }
}

/** L'identifiant et le texte de chaque élément du module sur lequel une question porte. */
function textesDuModule(module: Module): [string, string][] {
  switch (module.type) {
    case 'cartes':
      return module.cartes.map(({ id, recto }) => [id, recto]);
    case 'morphologie':
      return module.mots.map(({ id, mot }) => [id, mot]);
    case 'schema':
      return module.points.map(({ id, terme }) => [id, `${module.titre}: ${terme}`]);
    case 'texte-annote':
      return module.textes.flatMap(({ id, titre, segments, questions }): [string, string][] => [
        [id, titre],
        ...segments.flatMap((segment): [string, string][] =>
          'jeton' in segment ? [[segment.jeton.id, `${titre}: ${segment.jeton.forme}`]] : [],
        ),
        ...questions.map(({ id, question }): [string, string] => [id, question]),
      ]);
    case 'exercices':
      return module.familles.flatMap(({ exercices }) =>
        exercices.map(({ id, invite }): [string, string] => [id, invite]),
      );
    case 'feuille':
      return module.parties.flatMap(({ taches }) => taches.flatMap(textesDeLaTache));
    case 'feuille-a-venir':
    case 'examen':
      return [];
  }
}

/** Les éléments qu'un signalement peut nommer, dans l'ordre du cours. */
export function elementsSignalables(
  modules: readonly Module[],
): ReadonlyMap<string, ElementSignalable> {
  return new Map(
    modules.flatMap((module) =>
      textesDuModule(module).map(([id, texte]): [string, ElementSignalable] => [
        id,
        { fichier: module.fichier, texte },
      ]),
    ),
  );
}
