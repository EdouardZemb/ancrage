import * as z from 'zod';
import { estDateIso } from '../journal/temps.js';
import { codeDeFaute } from '../phrases/faute.js';
import {
  FAUTES_MAXIMUM,
  FAUTES_MINIMUM,
  poidsFsrsValides,
  SEMAINE_MAX,
} from '../progression/reglages.js';
import type { ErreurContenu } from './erreurs.js';
import { estIdentifiant, REGLE_IDENTIFIANT } from './identifiants.js';
import { siteDuLien } from './lien.js';
import type { Statut } from './modele.js';

/*
 * Les schémas des fichiers du format 1, tels qu'ils sont écrits (clés en snake_case). Ils sont
 * stricts : toute clé inconnue est refusée, et un texte doit être une chaîne YAML. Rien n'est
 * converti : `recto: 1.0` est un nombre, donc une erreur.
 *
 * Ils portent les règles qui ne regardent qu'une valeur ou qu'un objet. Les règles qui comparent
 * des éléments entre eux sont dans `analyse.ts`.
 */

const identifiant = z.string().refine(estIdentifiant, {
  error: `Identifiant mal formé : attendu ${REGLE_IDENTIFIANT}.`,
});

/** Une date qui existe, `AAAA-MM-JJ`. Celle de `notice.yaml` aussi (`notice.ts`). */
export const date = z.string().refine(estDateIso, {
  error: 'Date invalide : attendu une date qui existe, au format AAAA-MM-JJ.',
});

const entierPositif = z.int().positive({ error: 'Attendu un nombre entier positif.' });

/** Facultatif ; s'il est écrit, il n'est pas vide (un texte fait d'espaces est vide). */
function texteFacultatif(message: string) {
  return z
    .string()
    .refine((texte) => texte.trim() !== '', { error: message })
    .optional();
}

const description = texteFacultatif('La description est vide.');
const consigne = texteFacultatif('La consigne est vide.');

/** Une part de réponses justes : de 0 (exclu) à 1. */
const partReussie = z.number().refine((valeur) => valeur > 0 && valeur <= 1, {
  error: 'Attendu un nombre entre 0 (exclu) et 1.',
});

const statut = z.enum(['source', 'à vérifier', 'vérifié']);

/** Un élément qui a un `id` peut surcharger le statut de son module. */
const etatFacultatif = { statut: statut.optional(), verifie_le: date.optional() };
const etatDuModule = { statut, verifie_le: date.optional() };

/** `vérifié` exige `verifie_le`, et `verifie_le` n'est admis qu'avec `vérifié`, dans le même objet. */
function controlerStatut(objet: { statut?: Statut; verifie_le?: string }, ctx: z.RefinementCtx) {
  if (objet.statut === 'vérifié' && objet.verifie_le === undefined) {
    ctx.addIssue({
      code: 'custom',
      path: ['statut'],
      message: 'Le statut « vérifié » exige verifie_le (AAAA-MM-JJ).',
    });
  } else if (objet.statut !== 'vérifié' && objet.verifie_le !== undefined) {
    ctx.addIssue({
      code: 'custom',
      path: ['verifie_le'],
      message: "verifie_le n'est admis qu'avec le statut « vérifié ».",
    });
  }
}

/** La longueur au plus d'une aide, comptée comme JavaScript compte une chaîne (T2-D6). */
export const LONGUEUR_MAXIMALE_D_UNE_AIDE = 300;

export const texteDeCarte = z
  .string()
  .min(1, { error: 'Le texte est vide.' })
  .refine((texte) => !/^\s|\s$/.test(texte), {
    error: 'Le texte commence ou finit par un espace.',
  })
  .refine((texte) => !/[\t\n\r]/.test(texte), {
    error: 'Le texte contient une tabulation ou un saut de ligne.',
  });

/** L'explication d'un élément de fiche : la règle de l'aide d'une carte (M10-D1). */
const explication = texteDeCarte.max(LONGUEUR_MAXIMALE_D_UNE_AIDE, {
  error: `L'explication dépasse ${LONGUEUR_MAXIMALE_D_UNE_AIDE} caractères.`,
});

const listeDeDistracteurs = z
  .array(texteDeCarte)
  .min(1, { error: 'La liste est vide.' })
  .optional();

/** Les mauvaises réponses d'une carte (F2-D3) ; l'analyse les compare aux réponses de la carte. */
const distracteursDeCarte = z
  .strictObject({ recto: listeDeDistracteurs, verso: listeDeDistracteurs })
  .refine(({ recto, verso }) => recto !== undefined || verso !== undefined, {
    error: 'Attendu recto, verso ou les deux.',
  });

export const aideDeCarte = texteDeCarte.max(LONGUEUR_MAXIMALE_D_UNE_AIDE, {
  error: `L'aide dépasse ${LONGUEUR_MAXIMALE_D_UNE_AIDE} caractères.`,
});

const liens = z.array(identifiant).min(1, { error: 'La liste est vide.' });

const communDeQuestion = {
  id: identifiant,
  question: texteDeCarte,
  aide: aideDeCarte.optional(),
  emploie: liens.optional(),
};

const POINTS_MINIMUM = 2;

const pointsACocher = z
  .array(texteDeCarte)
  .min(POINTS_MINIMUM, { error: `Attendu au moins ${POINTS_MINIMUM} points.` });

/** Une question d'un niveau haut (ADR-0020) : une réponse à juger, ou des points à cocher. */
const questionDeCarte = z.discriminatedUnion(
  'niveau',
  [
    z.strictObject({
      ...communDeQuestion,
      niveau: z.literal('discerner'),
      reponse: texteDeCarte,
    }),
    z.strictObject({
      ...communDeQuestion,
      niveau: z.enum(['expliquer', 'transferer']),
      points: pointsACocher,
    }),
  ],
  {
    // Zod passe aussi ici ce qui n'est pas un objet, que son type ne dit pas : `enFrancais` le dit.
    error: ({ code, input }) => {
      if ((code as string) === 'invalid_type') return undefined;
      return (input as { niveau?: unknown }).niveau === undefined
        ? 'Champ obligatoire absent.'
        : 'Niveau inconnu : attendu « discerner », « expliquer » ou « transferer ».';
    },
  },
);

const COLONNES = { error: 'Attendu de 2 à 5 colonnes.' };
const LIGNES = { error: 'Attendu de 1 à 10 lignes.' };

/** Un petit tableau (N5-D3) : il se lit sur un téléphone. */
const tableau = z
  .strictObject({
    colonnes: z.array(texteDeCarte).min(2, COLONNES).max(5, COLONNES),
    lignes: z.array(z.array(texteDeCarte)).min(1, LIGNES).max(10, LIGNES),
  })
  .superRefine(({ colonnes, lignes }, ctx) => {
    lignes.forEach((ligne, rang) => {
      if (ligne.length === colonnes.length) return;
      ctx.addIssue({
        code: 'custom',
        path: ['lignes', rang],
        message: `Attendu ${colonnes.length} cases, une par colonne.`,
      });
    });
  });

/** Une étape d'une explication (N5-D1) ; la formule se lit dans l'analyse, avec ses signes. */
const etapeDExplication = z
  .strictObject({
    titre: texteDeCarte.optional(),
    texte: texteDeCarte,
    formule: texteDeCarte.optional(),
    symboles: z
      .array(z.strictObject({ signe: texteDeCarte, nom: texteDeCarte }))
      .min(1, { error: 'La liste est vide.' })
      .optional(),
    calcul: z.array(texteDeCarte).min(1, { error: 'La liste est vide.' }).optional(),
    tableau: tableau.optional(),
    dessin: z.string().optional(),
  })
  .superRefine(({ titre, symboles, formule, dessin }, ctx) => {
    if (symboles !== undefined && formule === undefined) {
      ctx.addIssue({ code: 'custom', path: ['symboles'], message: 'symboles demande formule.' });
    }
    if (dessin !== undefined && titre === undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['dessin'],
        message: "Un dessin demande un titre : c'est son nom pour un lecteur d'écran.",
      });
    }
  });

const etage = z.array(etapeDExplication).min(1, { error: 'La liste est vide.' });

/** Le mécanisme derrière une notion (lot N5) : l'idée, puis la formule et la théorie s'il y en a. */
const explicationDeCarte = z.strictObject({
  idee: etage,
  formule: etage.optional(),
  theorie: etage.optional(),
  retenir: liens.optional(),
});

/** Une liste de `min` à `max` points : au-delà, la carte ne se lit plus sur un téléphone (N6-D1). */
export const listeDePoints = <T extends z.ZodType>(point: T, min: number, max: number) => {
  const nombre = { error: `Attendu de ${min} à ${max} points.` };
  return z.array(point).min(min, nombre).max(max, nombre);
};

/** Le verso découpé en points à cocher (lot N6). */
const definitionDeCarte = z.strictObject({
  indispensables: listeDePoints(texteDeCarte, 2, 4),
  en_plus: listeDePoints(texteDeCarte, 1, 3).optional(),
  a_ne_pas_dire: listeDePoints(
    z.strictObject({ texte: texteDeCarte, pourquoi: texteDeCarte.optional() }),
    1,
    3,
  ).optional(),
});

/** Un extrait de musique (lot MU1) ; ses notes se lisent dans l'analyse. */
const extraitDeMusique = {
  portee: z.enum(['sol', 'sol-8', 'fa', 'piano']),
  armure: z.string().optional(),
  mesure: z.string().optional(),
  notes: z.string().optional(),
  haut: z.string().optional(),
  bas: z.string().optional(),
};

const EXTRAITS = { error: 'Attendu de 1 à 3 extraits.' };

/** Ce qu'une carte montre ou fait entendre (MU1-D1) : seul l'extrait de la question dit son mode. */
const musiqueDeCarte = z.strictObject({
  question: z
    .strictObject({
      ...extraitDeMusique,
      mode: z.enum(['vue', 'oreille', 'les-deux']).optional(),
    })
    .optional(),
  reponse: z.strictObject(extraitDeMusique).optional(),
  distracteurs: z
    .array(z.strictObject(extraitDeMusique))
    .min(1, EXTRAITS)
    .max(3, EXTRAITS)
    .optional(),
  /** Des notes tirées dans une étendue (MU2-D1) ; ses bornes se lisent dans l'analyse. */
  tirage: z
    .strictObject({
      portee: z.enum(['sol', 'sol-8', 'fa']),
      armure: z.string().optional(),
      de: z.string(),
      a: z.string(),
      secondes: z.number(),
      seuil: z.number(),
    })
    .optional(),
});

const carte = z
  .strictObject({
    id: identifiant,
    type: z.string(),
    recto: texteDeCarte,
    verso: texteDeCarte,
    reponses: z
      .array(z.string().min(1, { error: 'Le texte est vide.' }))
      .min(1, { error: 'La liste est vide.' })
      .optional(),
    aide: aideDeCarte.optional(),
    confondu_avec: identifiant.optional(),
    distracteurs: distracteursDeCarte.optional(),
    emploie: liens.optional(),
    questions: z.array(questionDeCarte).min(1, { error: 'La liste est vide.' }).optional(),
    explication: explicationDeCarte.optional(),
    definition: definitionDeCarte.optional(),
    musique: musiqueDeCarte.optional(),
    ...etatFacultatif,
  })
  .superRefine(controlerStatut);

const moduleCartes = z
  .strictObject({
    type: z.literal('cartes'),
    id: identifiant,
    numero: entierPositif,
    titre: z.string(),
    manuel: identifiant.optional(),
    chapitre: entierPositif.optional(),
    unit: entierPositif.optional(),
    ...etatDuModule,
    cartes: z.array(carte),
  })
  .superRefine(controlerStatut);

const morpheme = z
  .strictObject({
    id: identifiant,
    categorie: z.enum(['p', 's', 'x']),
    forme: z.string(),
    sens: z.string(),
    ...etatFacultatif,
  })
  .superRefine(controlerStatut);

const mot = z
  .strictObject({
    id: identifiant,
    mot: z.string(),
    segments: z.array(z.strictObject({ texte: z.string(), morpheme: identifiant })),
    sens: z.string(),
    ...etatFacultatif,
  })
  .superRefine(controlerStatut);

const moduleMorphologie = z
  .strictObject({
    type: z.literal('morphologie'),
    id: identifiant,
    titre: z.string(),
    description,
    ...etatDuModule,
    chapitres: z.array(identifiant),
    morphemes: z.array(morpheme),
    mots: z.array(mot),
  })
  .superRefine(controlerStatut);

/** Les points héritent toujours du statut de leur schéma. */
const point = z.strictObject({
  id: identifiant,
  x: z.number(),
  y: z.number(),
  terme: z.string(),
  sens: z.string(),
});

const moduleSchema = z
  .strictObject({
    type: z.literal('schema'),
    id: identifiant,
    titre: z.string(),
    manuel: identifiant.optional(),
    description,
    ...etatDuModule,
    dessin: z.string(),
    note: z.string(),
    points: z.array(point),
  })
  .superRefine(controlerStatut);

const distracteurs = z.array(z.string()).length(3, { error: 'Attendu exactement 3 distracteurs.' });

/** Les questions héritent toujours du statut de leur texte. */
const question = z.strictObject({
  id: identifiant,
  question: z.string(),
  reponse: z.string(),
  distracteurs,
});

const texteAnnote = z
  .strictObject({
    id: identifiant,
    titre: z.string(),
    texte: z.string(),
    questions: z.array(question),
    ...etatFacultatif,
  })
  .superRefine(controlerStatut);

const moduleTexteAnnote = z
  .strictObject({
    type: z.literal('texte-annote'),
    id: identifiant,
    titre: z.string(),
    description,
    ...etatDuModule,
    consigne,
    reussite: partReussie,
    textes: z.array(texteAnnote),
  })
  .superRefine(controlerStatut);

const exercice = z
  .strictObject({
    id: identifiant,
    invite: z.string(),
    reponse: z.string(),
    options: z.array(z.string()).optional(),
    regle: z.string().optional(),
    ...etatFacultatif,
  })
  .superRefine(controlerStatut);

/** Le nom d'une place, d'une forme, d'un champ ou d'un sens : ce que `{place.champ}` peut citer. */
const nomCite = z.string().regex(/^\p{L}[\p{L}\d_-]*$/u, {
  error: 'Attendu un nom : une lettre, puis des lettres, des chiffres, « - » ou « _ ».',
});
const champsDeMot = z.record(nomCite, z.string());

/** Un mot d'une place : son texte, sa forme, ses sens, et les champs que les modèles citent (LG6-D2). */
const motCompose = z
  .object({
    texte: z.string(),
    forme: nomCite.optional(),
    sens: z.array(nomCite).min(1).optional(),
  })
  .catchall(z.string());

/** Ce qui compose les phrases d'une famille (lot LG6) ; les contrôles croisés sont dans `analyse-composees.ts`. */
const regleComposee = z.strictObject({
  id: identifiant,
  invite: z.string(),
  reponse: z.string(),
  formes: z.record(nomCite, champsDeMot).optional(),
  places: z.record(nomCite, z.array(motCompose).min(1)),
  fautes: z.array(
    z.strictObject({
      code: codeDeFaute,
      nom: z.string().trim().min(1),
      reponses: z.array(z.string()).min(1),
      explication: z.string(),
    }),
  ),
});
export type RegleEcrite = z.infer<typeof regleComposee>;

const famille = z
  .strictObject({
    code: z.string(),
    libelle: z.string(),
    /** Un module que cite l'étape du planning où la famille se travaille (LG5-D3). */
    etape: identifiant.optional(),
    options: z.array(z.string()).optional(),
    regle: z.string().optional(),
    compose: regleComposee.optional(),
    exercices: z.array(exercice),
  })
  // La règle composée se révise après son étape, et une faute imprévue montre la règle (LG6-D5, LG6-D8).
  .refine(({ compose, regle, etape }) => compose === undefined || (!!regle && !!etape), {
    path: ['compose'],
    error: 'Une famille qui compose ses phrases écrit aussi sa regle et son etape.',
  });

const moduleExercices = z
  .strictObject({
    type: z.literal('exercices'),
    id: identifiant,
    titre: z.string(),
    description,
    ...etatDuModule,
    familles: z.array(famille),
  })
  .superRefine(controlerStatut);

/*
 * Les éléments d'une feuille : chacun a son identifiant, et peut surcharger le statut de la
 * feuille (F1-D2).
 */
const paireAppariee = z
  .strictObject({
    id: identifiant,
    terme: z.string(),
    cible: z.string(),
    explication: explication.optional(),
    ...etatFacultatif,
  })
  .superRefine(controlerStatut);

/** Une question d'une feuille a trois ou quatre choix, comme sur le papier (ancrage#133). */
const DEUX_OU_TROIS = { error: 'Attendu 2 ou 3 distracteurs.' };
const distracteursDeFeuille = z.array(z.string()).min(2, DEUX_OU_TROIS).max(3, DEUX_OU_TROIS);
const TROIS_OU_QUATRE = { error: 'Attendu 3 ou 4 options.' };
const optionsAVenir = z.array(z.string()).min(3, TROIS_OU_QUATRE).max(4, TROIS_OU_QUATRE);

const elementAClasser = z
  .strictObject({ id: identifiant, terme: z.string(), categorie: z.string(), ...etatFacultatif })
  .superRefine(controlerStatut);

const questionAChoix = z
  .strictObject({
    id: identifiant,
    question: z.string(),
    reponse: z.string(),
    distracteurs: distracteursDeFeuille,
    explication: explication.optional(),
    // Les valeurs se contrôlent dans l'analyse : l'erreur d'une valeur porterait la clé (un texte
    // du cours) dans son chemin, donc dans son lieu (M10-D1).
    explications_distracteurs: z.record(z.string(), z.unknown()).optional(),
    ...etatFacultatif,
  })
  .superRefine(controlerStatut);

const affirmation = z
  .strictObject({
    id: identifiant,
    affirmation: z.string(),
    vrai: z.boolean(),
    correction: z.string().optional(),
    ...etatFacultatif,
  })
  .superRefine(controlerStatut);

const phraseATrous = z
  .strictObject({
    id: identifiant,
    texte: z.string(),
    reponses: z.array(z.string()).min(1, { error: 'Attendu au moins une réponse.' }),
    variantes: z.array(z.array(texteDeCarte)).optional(),
    ordre_libre: z.literal(true).optional(),
    exacte: z.literal(true).optional(),
    explication: explication.optional(),
    ...etatFacultatif,
  })
  .superRefine(controlerStatut);

const motACorriger = z
  .strictObject({ id: identifiant, fautif: z.string(), reponse: z.string(), ...etatFacultatif })
  .superRefine(controlerStatut);

const questionOuverte = z
  .strictObject({ id: identifiant, question: z.string(), reponse: z.string(), ...etatFacultatif })
  .superRefine(controlerStatut);

/** Une tâche sans élément n'a rien à faire faire. */
function listeDElements<Element extends z.ZodType>(element: Element) {
  return z.array(element).min(1, { error: 'La tâche est vide : attendu au moins un élément.' });
}

const GENRE_INCONNU =
  'Genre de tâche inconnu : attendu « appariement », « classement », « qcm », « vrai-faux », « trous », « orthographe » ou « ouverte ».';

/** Une tâche a un identifiant et une consigne, mais pas de statut (F1-D2). */
const tacheCommune = { id: identifiant, consigne: z.string() };

/**
 * Le lien d'une tâche de feuille (ancrage#495). Une fiche à venir n'en admet pas : sa forme est
 * celle du papier.
 */
const lienDeTache = z.strictObject({
  texte: texteDeCarte,
  adresse: z.string().refine((adresse) => siteDuLien(adresse) !== undefined, {
    error: 'Adresse refusée : attendu une adresse complète en https://, sans espace.',
  }),
});

const tacheDeFeuille = { ...tacheCommune, lien: lienDeTache.optional() };

const tache = z.discriminatedUnion(
  'genre',
  [
    z.strictObject({
      ...tacheDeFeuille,
      genre: z.literal('appariement'),
      paires: listeDElements(paireAppariee),
    }),
    z.strictObject({
      ...tacheDeFeuille,
      genre: z.literal('classement'),
      categories: z.array(z.string()),
      elements: listeDElements(elementAClasser),
    }),
    z.strictObject({
      ...tacheDeFeuille,
      genre: z.literal('qcm'),
      questions: listeDElements(questionAChoix),
    }),
    z.strictObject({
      ...tacheDeFeuille,
      genre: z.literal('vrai-faux'),
      affirmations: listeDElements(affirmation),
    }),
    z.strictObject({
      ...tacheDeFeuille,
      genre: z.literal('trous'),
      liste: z.array(z.string()).optional(),
      phrases: listeDElements(phraseATrous),
    }),
    z.strictObject({
      ...tacheDeFeuille,
      genre: z.literal('orthographe'),
      mots: listeDElements(motACorriger),
    }),
    z.strictObject({
      ...tacheDeFeuille,
      genre: z.literal('ouverte'),
      questions: listeDElements(questionOuverte),
    }),
  ],
  { error: GENRE_INCONNU },
);

/**
 * Les parties d'une feuille, ou d'une fiche à venir : au moins une, chacune d'au moins une tâche.
 * `propres` sont les clés qu'une seule des deux connaît.
 */
function partiesDe<Tache extends z.ZodType, Propres extends z.ZodRawShape>(
  tache: Tache,
  propres: Propres,
) {
  return z
    .array(
      z.strictObject({
        titre: z.string(),
        ...propres,
        taches: z
          .array(tache)
          .min(1, { error: 'La partie est vide : attendu au moins une tâche.' }),
      }),
    )
    .min(1, { error: 'La feuille est vide : attendu au moins une partie.' });
}

const moduleFeuille = z
  .strictObject({
    type: z.literal('feuille'),
    id: identifiant,
    numero: entierPositif,
    titre: z.string(),
    ...etatDuModule,
    parties: partiesDe(tache, { regle: z.literal(true).optional() }),
  })
  .superRefine(controlerStatut);

/*
 * Une fiche à venir (F4-S1) : la feuille d'une Unit écrite avant sa correction. Elle ne porte
 * aucune réponse, aucune explication ni aucun statut : chaque élément n'a que son identifiant et son
 * texte, et toute autre clé est refusée comme inconnue, avec son lieu.
 */
const termeAVenir = z.strictObject({ id: identifiant, terme: z.string() });

const tacheAVenir = z.discriminatedUnion(
  'genre',
  [
    z.strictObject({
      ...tacheCommune,
      genre: z.literal('appariement'),
      paires: listeDElements(termeAVenir),
      // Les cibles, une par paire, dans l'ordre du papier : rien ne dit laquelle va avec quel terme.
      cibles: z.array(z.string()),
    }),
    z.strictObject({
      ...tacheCommune,
      genre: z.literal('classement'),
      categories: z.array(z.string()).min(1, { error: 'Attendu au moins une catégorie.' }),
      elements: listeDElements(termeAVenir),
    }),
    z.strictObject({
      ...tacheCommune,
      genre: z.literal('qcm'),
      questions: listeDElements(
        z.strictObject({
          id: identifiant,
          question: z.string(),
          // `enFrancais` ne traduit pas les erreurs de taille : le message est écrit ici.
          options: optionsAVenir,
        }),
      ),
    }),
    z.strictObject({
      ...tacheCommune,
      genre: z.literal('vrai-faux'),
      affirmations: listeDElements(z.strictObject({ id: identifiant, affirmation: z.string() })),
    }),
    z.strictObject({
      ...tacheCommune,
      genre: z.literal('trous'),
      liste: z
        .array(z.string())
        .min(1, { error: 'La liste est vide : attendu au moins un mot.' })
        .optional(),
      phrases: listeDElements(z.strictObject({ id: identifiant, texte: z.string() })),
    }),
    z.strictObject({
      ...tacheCommune,
      genre: z.literal('orthographe'),
      mots: listeDElements(z.strictObject({ id: identifiant, fautif: z.string() })),
    }),
    z.strictObject({
      ...tacheCommune,
      genre: z.literal('ouverte'),
      questions: listeDElements(z.strictObject({ id: identifiant, question: z.string() })),
    }),
  ],
  { error: GENRE_INCONNU },
);

const moduleFeuilleAVenir = z.strictObject({
  type: z.literal('feuille-a-venir'),
  id: identifiant,
  numero: entierPositif,
  titre: z.string(),
  parties: partiesDe(tacheAVenir, {}),
});

/** Des entiers positifs, chacun plus grand que le précédent. */
const taillesCroissantes = z
  .array(entierPositif)
  .min(1, { error: 'Attendu au moins une taille.' })
  .superRefine((tailles, ctx) => {
    tailles.forEach((taille, rang) => {
      if (rang > 0 && taille <= tailles[rang - 1]) {
        ctx.addIssue({
          code: 'custom',
          path: [rang],
          message: 'Les tailles doivent croître strictement.',
        });
      }
    });
  });

const seuilDeTirage = z
  .number()
  .refine((valeur) => valeur >= 0 && valeur <= 1, { error: 'Attendu un nombre entre 0 et 1.' });

/**
 * Les quatre premiers seuils se cumulent : `schema` ≤ `texte` ≤ `exercice` ≤ `feuille`, et les
 * trois derniers aussi : `mot` ≤ `direct` ≤ `a_taper`.
 * `feuille` est obligatoire ici ; seule la forme servie s'en passe (F1-D6).
 */
const tirage = z
  .strictObject({
    schema: seuilDeTirage,
    texte: seuilDeTirage,
    exercice: seuilDeTirage,
    feuille: seuilDeTirage,
    mot: seuilDeTirage,
    direct: seuilDeTirage,
    a_taper: seuilDeTirage,
  })
  .superRefine((seuils, ctx) => {
    const message = 'Les seuils du tirage se cumulent : schema ≤ texte ≤ exercice ≤ feuille.';
    if (seuils.schema > seuils.texte) ctx.addIssue({ code: 'custom', path: ['texte'], message });
    if (seuils.texte > seuils.exercice) {
      ctx.addIssue({ code: 'custom', path: ['exercice'], message });
    }
    if (seuils.exercice > seuils.feuille) {
      ctx.addIssue({ code: 'custom', path: ['feuille'], message });
    }
    const messageDeLaFin = 'Les seuils de la fin du tirage se cumulent : mot ≤ direct ≤ a_taper.';
    if (seuils.mot > seuils.direct) {
      ctx.addIssue({ code: 'custom', path: ['direct'], message: messageDeLaFin });
    }
    if (seuils.direct > seuils.a_taper) {
      ctx.addIssue({ code: 'custom', path: ['a_taper'], message: messageDeLaFin });
    }
  });

/** Les réglages de l'examen : pas de statut, ce n'est pas un contenu à relire. */
const moduleExamen = z
  .strictObject({
    type: z.literal('examen'),
    id: identifiant,
    titre: z.string(),
    tailles: taillesCroissantes,
    taille_par_defaut: z.int(),
    secondes_par_question: entierPositif,
    minutes_minimum: entierPositif,
    note_suffisante: z
      .number()
      .refine((note) => note >= 1 && note <= 6, { error: 'Attendu un nombre entre 1 et 6.' }),
    seuil_chapitre: partReussie,
    seuil_note_4: z
      .number()
      .refine((part) => part > 0 && part < 1, { error: 'Attendu un nombre entre 0 et 1, exclus.' })
      .optional(),
    tirage,
  })
  .superRefine((examen, ctx) => {
    if (!examen.tailles.includes(examen.taille_par_defaut)) {
      ctx.addIssue({
        code: 'custom',
        path: ['taille_par_defaut'],
        message: 'La taille par défaut ne figure pas parmi les tailles.',
      });
    }
  });

export const schemaDeModule = z.discriminatedUnion(
  'type',
  [
    moduleCartes,
    moduleMorphologie,
    moduleSchema,
    moduleTexteAnnote,
    moduleExercices,
    moduleFeuille,
    moduleFeuilleAVenir,
    moduleExamen,
  ],
  {
    error:
      'Type de module inconnu : attendu « cartes », « morphologie », « schema », « texte-annote », « exercices », « feuille », « feuille-a-venir » ou « examen ».',
  },
);

/**
 * La dérogation écrite qui ouvre à un groupe un cours « à vérifier » (invariant 9, ADR-0001). Le
 * motif dit pourquoi, la date quand : un motif qui ne contient que des espaces n'en est pas un.
 */
const derogationDiffusion = z.strictObject({
  motif: z.string().refine((texte) => texte.trim() !== '', { error: 'Le motif est vide.' }),
  date,
});

/**
 * Six entiers, un par boîte de 0 à 5 : le premier, celui de la boîte 0 (les cartes neuves), vaut 0,
 * puis aucun n'est plus petit que le précédent (deux intervalles égaux sont permis). Le premier
 * n'est jamais lu : une réponse juste mène au moins en boîte 1, et une carte neuve n'est jamais
 * due (`estDue`).
 */
const intervallesDeLeitner = z
  .array(z.int())
  .length(6, { error: 'Attendu exactement 6 intervalles, un par boîte.' })
  .superRefine((intervalles, ctx) => {
    if (intervalles.length > 0 && intervalles[0] !== 0) {
      ctx.addIssue({
        code: 'custom',
        path: [0],
        message: 'Le premier intervalle, celui de la boîte 0 (les cartes neuves), vaut 0.',
      });
    }
    intervalles.forEach((jours, rang) => {
      if (rang > 0 && jours < intervalles[rang - 1]) {
        ctx.addIssue({
          code: 'custom',
          path: [rang],
          message: 'Les intervalles ne peuvent pas décroître.',
        });
      }
    });
  });

const reglagesLeitner = z.strictObject({
  intervalles: intervallesDeLeitner,
  nouvelles_par_seance: z
    .int()
    .min(1, { error: 'Attendu un nombre entier entre 1 et 100.' })
    .max(100, { error: 'Attendu un nombre entier entre 1 et 100.' }),
});

const MESSAGE_DE_RETENTION = 'Attendu un nombre entre 0,80 et 0,95.';

const MESSAGE_DE_POIDS =
  'Attendu 21 poids valides pour FSRS-6 (des nombres dans les bornes du modèle).';
const MESSAGE_FSRS_SEUL = "N'est admis qu'avec l'algorithme « fsrs » ou « par-chapitre ».";

const reglagesMemoire = z
  .strictObject({
    // Absent, une énumération signale une valeur non admise : on y rend le message « obligatoire ».
    algorithme: z.enum(['leitner', 'fsrs', 'par-chapitre'], {
      error: (issue) => (issue.input === undefined ? 'Champ obligatoire absent.' : undefined),
    }),
    retention: z
      .number()
      .min(0.8, { error: MESSAGE_DE_RETENTION })
      .max(0.95, { error: MESSAGE_DE_RETENTION })
      .default(0.9),
    parametres: z
      .array(z.number())
      .refine(poidsFsrsValides, { error: MESSAGE_DE_POIDS })
      .optional(),
    examen: date.optional(),
    chapitres: z.array(identifiant).optional(),
  })
  .superRefine((memoire, ctx) => {
    const signaler = (cle: string, message: string) =>
      ctx.addIssue({ code: 'custom', path: [cle], message });
    if (memoire.algorithme === 'leitner') {
      if (memoire.parametres !== undefined) signaler('parametres', MESSAGE_FSRS_SEUL);
      if (memoire.examen !== undefined) signaler('examen', MESSAGE_FSRS_SEUL);
    }
    if (memoire.algorithme !== 'par-chapitre') {
      if (memoire.chapitres !== undefined) {
        signaler('chapitres', "N'est admis qu'avec l'algorithme « par-chapitre ».");
      }
    } else if (memoire.chapitres === undefined) {
      signaler('chapitres', "Obligatoire avec l'algorithme « par-chapitre ».");
    } else if (memoire.chapitres.length === 0) {
      signaler('chapitres', 'Attendu au moins un chapitre : un identifiant de module de cartes.');
    }
  });

const MESSAGE_DE_SEMAINE = `Attendu un nombre entier entre 1 et ${SEMAINE_MAX}.`;

const semaineDePlanning = z
  .int()
  .min(1, { error: MESSAGE_DE_SEMAINE })
  .max(SEMAINE_MAX, { error: MESSAGE_DE_SEMAINE });

const texteNonVide = (message: string) =>
  z.string().refine((texte) => texte.trim() !== '', { error: message });

const MESSAGE_D_OBJECTIFS = 'Attendu de un à cinq objectifs.';

const objectifs = z
  .array(z.strictObject({ id: identifiant, texte: texteNonVide('Le texte est vide.') }))
  .min(1, { error: MESSAGE_D_OBJECTIFS })
  .max(5, { error: MESSAGE_D_OBJECTIFS });

const MESSAGE_DE_TAILLE = 'Attendu un nombre entier de questions, entre 5 et 60.';
const MESSAGE_DE_BARRE = 'Attendu une part de bonnes réponses, entre 0.5 et 1.';

const palierDePlanning = z.strictObject({
  id: identifiant,
  titre: texteNonVide('Le titre est vide.'),
  but: texteNonVide('Le but est vide.'),
  examen: z
    .strictObject({
      date: date.optional(),
      semaine: semaineDePlanning.optional(),
      taille: z.int().min(5, { error: MESSAGE_DE_TAILLE }).max(60, { error: MESSAGE_DE_TAILLE }),
      barre: z.number().min(0.5, { error: MESSAGE_DE_BARRE }).max(1, { error: MESSAGE_DE_BARRE }),
    })
    .refine((examen) => (examen.date === undefined) !== (examen.semaine === undefined), {
      error: 'Attendu « date » ou « semaine », et une seule des deux.',
    })
    .optional(),
});

const etapeDePlanning = z
  .strictObject({
    /** Ce qui la nomme au journal, dans un programme qui suit l'effort (LG7-D1). */
    id: identifiant.optional(),
    titre: z.string().refine((texte) => texte.trim() !== '', { error: 'Le titre est vide.' }),
    seance: date.optional(),
    semaine: semaineDePlanning.optional(),
    genre: z.enum(['cours', 'revision']).default('cours'),
    modules: z.array(identifiant),
    objectifs: objectifs.optional(),
    palier: identifiant.optional(),
  })
  .superRefine((etape, ctx) => {
    const signaler = (cle: string, message: string) =>
      ctx.addIssue({ code: 'custom', path: [cle], message });
    if (etape.seance === undefined && etape.semaine === undefined) {
      signaler('seance', 'Attendu « seance » ou « semaine » : une date, ou un numéro de semaine.');
    } else if (etape.seance !== undefined && etape.semaine !== undefined) {
      signaler('semaine', 'Une étape porte « seance » ou « semaine », pas les deux.');
    }
    if (etape.genre === 'cours' && etape.modules.length === 0) {
      signaler(
        'modules',
        "Attendu au moins un module : seule une étape « revision » peut n'en citer aucun.",
      );
    }
  });

const MESSAGE_AVANT = "Sa séance (ou sa semaine) précède celle de l'étape d'avant.";

const aUneForme = (etape: { seance?: string; semaine?: number }) =>
  (etape.seance === undefined) !== (etape.semaine === undefined);
const semaineValide = (semaine: number | undefined): semaine is number =>
  semaine !== undefined && Number.isInteger(semaine) && semaine >= 1 && semaine <= SEMAINE_MAX;

const reglagesPlanning = z
  .strictObject({
    etapes: z.array(etapeDePlanning).min(1, { error: 'Attendu au moins une étape.' }),
    paliers: z.array(palierDePlanning).min(1, { error: 'Attendu au moins un palier.' }).optional(),
    decalage: z.boolean().optional(),
    effort: z.boolean().optional(),
  })
  .superRefine((planning, ctx) => {
    const signaler = (rang: number, cle: string, message: string) =>
      ctx.addIssue({ code: 'custom', path: ['etapes', rang, cle], message });
    // Une étape sans exactement une des deux formes est déjà signalée : elle ne sert ni de
    // référence, ni de point de comparaison.
    const relatif = planning.etapes.find(aUneForme)?.semaine !== undefined;
    const premiere = planning.etapes[0];
    if (
      premiere !== undefined &&
      aUneForme(premiere) &&
      semaineValide(premiere.semaine) &&
      premiere.semaine > 1
    ) {
      signaler(0, 'semaine', 'Un planning en semaines commence en semaine 1.');
    }
    // La dernière valeur valide d'avant, de la forme de référence.
    let avant: string | number | undefined;
    if (planning.effort === true) {
      planning.etapes.forEach(({ id }, rang) => {
        if (id === undefined) {
          signaler(rang, 'id', "Champ obligatoire absent : le programme suit l'effort.");
        }
      });
    }
    planning.etapes.forEach((etape, rang) => {
      if (!aUneForme(etape)) return;
      const cle = etape.seance === undefined ? 'semaine' : 'seance';
      if ((etape.semaine !== undefined) !== relatif) {
        signaler(
          rang,
          cle,
          'Toutes les étapes ont la même forme : toutes datées, ou toutes en semaines.',
        );
        return;
      }
      const valeur = etape.seance ?? etape.semaine;
      if (
        valeur === undefined ||
        (relatif ? !semaineValide(etape.semaine) : !estDateIso(`${valeur}`))
      )
        return;
      if (avant !== undefined && valeur < avant) signaler(rang, cle, MESSAGE_AVANT);
      avant = valeur;
    });
  });

/** Une liste, pour que l'ordre des divisions soit celui de l'écriture (A2-D1). */
const reglagesManuels = z
  .array(
    z.strictObject({
      id: identifiant,
      titre: z.string().refine((texte) => texte.trim() !== '', { error: 'Le titre est vide.' }),
    }),
  )
  .min(1, { error: 'Attendu au moins un manuel.' });

const MESSAGE_DE_FAUTES = `Attendu un nombre entier entre ${FAUTES_MINIMUM} et ${FAUTES_MAXIMUM}.`;

/** Le seuil des éléments rebelles (M6, T1-D1) : `fautes` est obligatoire, un entier de 2 à 20. */
const reglagesRebelles = z.strictObject({
  fautes: z
    .int({
      error: (issue) =>
        issue.input === undefined ? 'Champ obligatoire absent.' : MESSAGE_DE_FAUTES,
    })
    .min(FAUTES_MINIMUM, { error: MESSAGE_DE_FAUTES })
    .max(FAUTES_MAXIMUM, { error: MESSAGE_DE_FAUTES }),
});

export const schemaDeCours = z.strictObject({
  format: z.literal(1),
  id: identifiant,
  titre: z.string(),
  langue: z.string(),
  langue_apprise: z
    .enum(['de', 'en', 'fr'], { error: 'Attendu « de », « en » ou « fr ».' })
    .optional(),
  types_de_carte: z.record(z.string(), z.string()),
  leitner: reglagesLeitner,
  memoire: reglagesMemoire.optional(),
  planning: reglagesPlanning.optional(),
  manuels: reglagesManuels.optional(),
  pose_des_cartes: z
    .enum(['ecrite', 'retournee'], { error: 'Attendu « ecrite » ou « retournee ».' })
    .optional(),
  rebelles: reglagesRebelles.optional(),
  derogation_diffusion: derogationDiffusion.optional(),
  public: texteDeCarte.optional(),
  acquis: z.array(texteDeCarte).min(1, { error: 'La liste est vide.' }).optional(),
  modules: z.array(z.string()),
});

export type CoursEcrit = z.infer<typeof schemaDeCours>;
export type ExplicationEcrite = z.infer<typeof explicationDeCarte>;
export type ModuleEcrit = z.infer<typeof schemaDeModule>;

const ATTENDUS: Record<string, string> = {
  string: 'un texte entre guillemets',
  number: 'un nombre',
  int: 'un nombre entier',
  object: 'des clés et leurs valeurs',
  record: 'des clés et leurs valeurs',
  array: 'une liste',
  boolean: 'un booléen (true ou false, sans guillemets)',
};

function nature(valeur: unknown): string {
  if (valeur === null) return 'une valeur vide';
  if (Array.isArray(valeur)) return 'une liste';
  switch (typeof valeur) {
    case 'string':
      return 'un texte';
    case 'number':
      return 'un nombre';
    case 'boolean':
      return 'un booléen';
    case 'object':
      return 'des clés et leurs valeurs';
    default:
      return typeof valeur;
  }
}

/** Les messages de zod en français, sans jamais citer le texte du cours. */
const deuxIdentifiants = z.tuple([identifiant, identifiant], {
  error: 'Attendu deux identifiants, entre crochets.',
});

/** `ponts.yaml`, à la racine du contenu (ADR-0028). */
export const schemaDesPonts = z.strictObject({
  format: z.literal(1),
  ponts: z
    .array(
      z
        .strictObject({
          id: identifiant,
          cours: deuxIdentifiants,
          notions: deuxIdentifiants,
          question: texteDeCarte,
          points: pointsACocher,
          aide: aideDeCarte.optional(),
          ...etatDuModule,
        })
        .superRefine(controlerStatut),
    )
    .min(1, { error: 'La liste est vide.' }),
});

export type PontsEcrits = z.infer<typeof schemaDesPonts>;

const enFrancais: z.core.$ZodErrorMap = (issue) => {
  switch (issue.code) {
    case 'invalid_type':
      return issue.input === undefined
        ? 'Champ obligatoire absent.'
        : `Attendu ${ATTENDUS[issue.expected] ?? issue.expected}, trouvé ${nature(issue.input)}.`;
    case 'invalid_value':
      return `Valeur non admise : attendu ${issue.values
        .map((valeur) => (typeof valeur === 'string' ? `« ${valeur} »` : String(valeur)))
        .join(' ou ')}.`;
    default:
      return undefined;
  }
};

/**
 * Les messages de la règle `explication` pour `valeur`, en français ; aucun pour une explication
 * admise. Ils ne citent jamais la valeur.
 */
export function messagesDExplication(valeur: unknown): string[] {
  const resultat = explication.safeParse(valeur, { error: enFrancais });
  return resultat.success ? [] : resultat.error.issues.map((issue) => issue.message);
}

/** `['cartes', 12, 'recto']` donne `cartes[12].recto`. */
export function lieuDe(chemin: readonly PropertyKey[]): string {
  let lieu = '';
  for (const cle of chemin) {
    if (typeof cle === 'number') lieu += `[${cle}]`;
    else lieu += lieu === '' ? String(cle) : `.${String(cle)}`;
  }
  return lieu;
}

function versErreurs(issue: z.core.$ZodIssue, fichier: string): ErreurContenu[] {
  if (issue.code === 'unrecognized_keys') {
    return issue.keys.map((cle) => ({
      fichier,
      lieu: lieuDe([...issue.path, cle]),
      message: "Clé inconnue : le format 1 ne l'admet pas ici.",
    }));
  }
  return [{ fichier, lieu: lieuDe(issue.path), message: issue.message }];
}

/**
 * Valide les données lues dans `fichier`. En cas d'échec, ajoute les erreurs à `erreurs` (une par
 * clé inconnue) et rend `undefined`.
 */
export function valider<T>(
  schema: z.ZodType<T>,
  donnees: unknown,
  fichier: string,
  erreurs: ErreurContenu[],
): T | undefined {
  const resultat = schema.safeParse(donnees, { error: enFrancais });
  if (resultat.success) return resultat.data;
  erreurs.push(...resultat.error.issues.flatMap((issue) => versErreurs(issue, fichier)));
  return undefined;
}
