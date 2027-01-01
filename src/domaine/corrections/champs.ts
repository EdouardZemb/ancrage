/*
 * Ce qui se corrige d'une carte dans l'application (ADR-0024) : son texte, et rien d'autre. Ni son
 * identifiant, ni son type, ni ses liens, ni ses questions d'un niveau haut.
 *
 * Les valeurs d'une carte ont toujours la même forme : tous les champs, `null` pour celui que la
 * carte n'a pas, et les clés dans le même ordre. Deux valeurs se comparent donc par leur JSON.
 */
import type { Carte, DefinitionEnPoints, DistracteursDeCarte } from '../contenu/modele.js';

export const CHAMPS = ['recto', 'verso', 'aide', 'reponses', 'definition', 'distracteurs'] as const;

export type Champ = (typeof CHAMPS)[number];

export interface ValeursDeCarte {
  recto: string;
  verso: string;
  aide: string | null;
  reponses: string[] | null;
  definition: DefinitionEnPoints | null;
  distracteurs: DistracteursDeCarte | null;
}

export type Valeur = ValeursDeCarte[Champ];

/** Une carte à explication ne se corrige pas encore : l'explication dirait l'ancien texte. */
export function carteModifiable(carte: Pick<Carte, 'explication'>): boolean {
  return carte.explication === undefined;
}

type Textes = Pick<Carte, 'recto' | 'verso' | 'aide' | 'reponses' | 'definition' | 'distracteurs'>;

/** Les valeurs d'une carte ; une clé absente y vaut `null`. */
export function valeursDe(carte: Textes): ValeursDeCarte {
  const { definition, distracteurs } = carte;
  return {
    recto: carte.recto,
    verso: carte.verso,
    aide: carte.aide ?? null,
    reponses: carte.reponses === undefined ? null : [...carte.reponses],
    definition:
      definition === undefined
        ? null
        : {
            indispensables: [...definition.indispensables],
            ...(definition.enPlus === undefined ? {} : { enPlus: [...definition.enPlus] }),
            ...(definition.aNePasDire === undefined
              ? {}
              : {
                  aNePasDire: definition.aNePasDire.map(({ texte, pourquoi }) =>
                    pourquoi === undefined ? { texte } : { texte, pourquoi },
                  ),
                }),
          },
    distracteurs:
      distracteurs === undefined
        ? null
        : {
            ...(distracteurs.recto === undefined ? {} : { recto: [...distracteurs.recto] }),
            ...(distracteurs.verso === undefined ? {} : { verso: [...distracteurs.verso] }),
          },
  };
}

/** L'inverse : la carte avec ces valeurs, sans les clés qui valent `null`. */
export function avecLesValeurs<C extends Textes>(carte: C, valeurs: Partial<ValeursDeCarte>): C {
  const { recto, verso, aide, reponses, definition, distracteurs, ...reste } = {
    ...carte,
    ...valeurs,
  };
  return {
    ...reste,
    recto,
    verso,
    ...(aide == null ? {} : { aide }),
    ...(reponses == null ? {} : { reponses }),
    ...(definition == null ? {} : { definition }),
    ...(distracteurs == null ? {} : { distracteurs }),
  } as unknown as C;
}

export function memeValeur(a: Valeur, b: Valeur): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** La longueur au plus d'un texte corrigé : la plus longue réponse d'un cours en reste loin. */
export const LONGUEUR_MAXIMALE = 2000;
/** Le nombre au plus de réponses acceptées, et de mauvais choix de chaque côté. */
export const LISTE_MAXIMALE = 20;
/** Celle d'une aide, que le contenu borne (`schemas.ts`) : l'écran la dit sans charger les schémas. */
export const AIDE_MAXIMALE = 300;
