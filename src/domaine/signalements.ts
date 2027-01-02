/*
 * Le signalement d'une erreur de contenu (ADR-0016) : un élément du cours et un motif pris dans une
 * liste fermée. Aucun texte libre, et rien de la personne : le message n'a pas de champ pour elle.
 * `id` est tiré au hasard par le téléphone pour ce seul signalement : un second envoi ne compte pas
 * deux fois.
 */
import * as z from 'zod';
import { pointsDeLaDefinition } from './cartes/definition.js';
import { FORMAT_IDENTIFIANT } from './contenu/identifiants.js';
import type { DefinitionEnPoints, Module, Pont, Tache } from './contenu/modele.js';
import { FICHIER_PONTS } from './contenu/ponts.js';
import { lignesDeReponse } from './contenu/questions-de-carte.js';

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

/**
 * De quoi retrouver un élément dans le contenu, et juger le signalement sans l'ouvrir : son fichier,
 * ce que sa question demande, et la réponse attendue (AD2-D5). Un texte annoté entier n'en a pas.
 */
export interface ElementSignalable {
  fichier: string;
  texte: string;
  reponse?: string;
  /** Les points de sa définition, s'il en a (N6-D3) : hors de la réponse, que l'autre sens demande. */
  points?: readonly string[];
}

/** La réponse que voit qui traite un signalement : elle, puis les points de la définition. */
export function reponseSignalee({ reponse, points = [] }: ElementSignalable): string | null {
  return reponse === undefined ? null : [reponse, ...points].join(' · ');
}

/** Un élément : son identifiant, son texte, sa réponse attendue, les points de sa définition. */
type Ligne = [id: string, texte: string, reponse?: string, points?: readonly string[]];

/** Chaque élément d'une tâche de fiche, dans l'ordre du papier. */
function lignesDeLaTache(tache: Tache): Ligne[] {
  switch (tache.genre) {
    case 'appariement':
      return tache.paires.map(({ id, terme, cible }) => [id, terme, cible]);
    case 'classement':
      return tache.elements.map(({ id, terme, categorie }) => [id, terme, categorie]);
    case 'qcm':
    case 'ouverte':
      return tache.questions.map(({ id, question, reponse }) => [id, question, reponse]);
    case 'vrai-faux':
      // En français, la langue de l'administration, seule à lire ce texte.
      return tache.affirmations.map(({ id, affirmation, vrai, correction }) => [
        id,
        affirmation,
        [vrai ? 'vrai' : 'faux', correction].filter((x) => x !== undefined).join(' : '),
      ]);
    case 'trous':
      return tache.phrases.map(({ id, texte, reponses }) => [id, texte, reponses.join(' · ')]);
    case 'orthographe':
      return tache.mots.map(({ id, fautif, reponse }) => [id, fautif, reponse]);
  }
}

/** Les points d'une définition ; en français, comme le reste de l'administration. */
function pointsSignales(definition: DefinitionEnPoints): string[] {
  return pointsDeLaDefinition(definition).map(({ sorte, texte, pourquoi }) => {
    if (sorte !== 'a_ne_pas_dire') return texte;
    return `à ne pas dire : ${texte}${pourquoi === undefined ? '' : ` (${pourquoi})`}`;
  });
}

/** Chaque élément du module sur lequel une question porte. */
function lignesDuModule(module: Module): Ligne[] {
  switch (module.type) {
    case 'cartes':
      return module.cartes.flatMap(({ id, recto, verso, definition, questions = [] }): Ligne[] => [
        definition === undefined
          ? [id, recto, verso]
          : [id, recto, verso, pointsSignales(definition)],
        ...questions.map((q): Ligne => [q.id, q.question, lignesDeReponse(q).join(' · ')]),
      ]);
    case 'morphologie':
      return module.mots.map(({ id, mot, sens }) => [id, mot, sens]);
    case 'schema':
      return module.points.map(({ id, terme, sens }) => [id, `${module.titre}: ${terme}`, sens]);
    case 'texte-annote':
      return module.textes.flatMap(({ id, titre, segments, questions }): Ligne[] => [
        [id, titre],
        ...segments.flatMap((segment): Ligne[] =>
          'jeton' in segment
            ? [[segment.jeton.id, `${titre}: ${segment.jeton.forme}`, segment.jeton.sens]]
            : [],
        ),
        ...questions.map(({ id, question, reponse }): Ligne => [id, question, reponse]),
      ]);
    case 'exercices':
      return module.familles.flatMap(({ exercices, libelle, compose }): Ligne[] => [
        ...exercices.map(({ id, invite, reponse }): Ligne => [id, invite, reponse]),
        // Une phrase composée n'a pas d'identifiant : c'est sa règle qui se signale (LG6-D6).
        ...(compose === undefined ? [] : [[compose.id, libelle] as Ligne]),
      ]);
    case 'feuille':
      return module.parties.flatMap(({ taches }) => taches.flatMap(lignesDeLaTache));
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
      lignesDuModule(module).map(([id, texte, reponse, points]): [string, ElementSignalable] => [
        id,
        {
          fichier: module.fichier,
          texte,
          ...(reponse === undefined ? {} : { reponse }),
          ...(points === undefined ? {} : { points }),
        },
      ]),
    ),
  );
}

/** Les ponts attachés au cours `cours` (ADR-0028) : leurs signalements s'y rangent, comme leurs réponses. */
export function pontsSignalables(
  cours: string,
  ponts: readonly Pont[],
): ReadonlyMap<string, ElementSignalable> {
  return new Map(
    ponts
      .filter((pont) => pont.cours[0] === cours)
      .map(({ id, question, points }) => [
        id,
        { fichier: FICHIER_PONTS, texte: question, reponse: points.join(' · ') },
      ]),
  );
}
