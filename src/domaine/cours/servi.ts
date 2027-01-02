import { z } from 'zod';
import { avecLien } from '../contenu/lien.js';
import type {
  Carte,
  Cours,
  DefinitionEnPoints,
  DistracteursDeCarte,
  EtapeDExplication,
  Etat,
  Exercice,
  ExplicationDeCarte,
  GenreDeTache,
  LangueApprise,
  Module,
  MusiqueDeCarte,
  QuestionDeCarte,
  ReglagesLeitner,
  ReglagesMemoire,
  SegmentDeTexte,
  Tache,
  TacheAVenir,
} from '../contenu/modele.js';
import { lireReglagesDeMemoire, lireSeuilDesRebelles } from '../progression/reglages.js';

/*
 * Ce que `GET /api/cours/:id` rend, et que le client range hors-ligne : le modèle résolu du cours
 * (lot 1b), sans ce qui ne regarde que le serveur (le dossier du cours, le fichier de chaque
 * module) ni ce qui regarde l'administration (la dérogation de diffusion). Le client ne reçoit
 * jamais un `Cours` : il reçoit un `CoursServi`.
 */

type SansFichier<M> = M extends unknown ? Omit<M, 'fichier'> : never;

/** Chaque variante de `Module`, sans son `fichier`. */
export type ModuleServi = SansFichier<Module>;

export interface CoursServi {
  id: string;
  titre: string;
  langue: string;
  /** La langue des rectos (LG1-D1). Absente : ce n'est pas un cours de langue. */
  langueApprise?: LangueApprise;
  typesDeCarte: Record<string, string>;
  leitner: ReglagesLeitner;
  /** Absent : le cours n'a pas écrit son algorithme de mémoire. À lire par `memoireDuCours`. */
  memoire?: unknown;
  /** Absent : le cours n'a pas de planning. À lire par `planningDuCours`. */
  planning?: unknown;
  /** Absent : le cours ne nomme pas ses manuels. À lire par `lireManuels`. */
  manuels?: unknown;
  /** Absent : le cours ne dit pas sa pose des cartes. À lire par `poseDuCours`. */
  poseDesCartes?: unknown;
  /** Absent : le cours ne dit pas son seuil d'éléments rebelles. À lire par `seuilDesRebelles`. */
  rebelles?: unknown;
  /** Vrai : des cartes du cours s'écoutent (ADR-0017). Absent : aucune. */
  sons?: unknown;
  /** Dans l'ordre de `cours.yaml`. */
  modules: ModuleServi[];
}

/** L'état de relecture d'un élément : `verifieLe` n'est servi que s'il existe. */
function etatServi({ statut, verifieLe }: Etat): Etat {
  return verifieLe === undefined ? { statut } : { statut, verifieLe };
}

/** La clé `description` n'est servie que si le module en a une. */
function descriptionServie({ description }: { description?: string }): { description?: string } {
  return description === undefined ? {} : { description };
}

function distracteursServis({ recto, verso }: DistracteursDeCarte): DistracteursDeCarte {
  return {
    ...(recto === undefined ? {} : { recto: [...recto] }),
    ...(verso === undefined ? {} : { verso: [...verso] }),
  };
}

/** Une question d'un niveau haut (N3-D15), construite champ par champ, comme sa carte. */
function questionServie(question: QuestionDeCarte): QuestionDeCarte {
  const commun = {
    id: question.id,
    question: question.question,
    ...(question.aide === undefined ? {} : { aide: question.aide }),
    ...(question.emploie === undefined ? {} : { emploie: [...question.emploie] }),
  };
  return question.niveau === 'discerner'
    ? { ...commun, niveau: question.niveau, reponse: question.reponse }
    : { ...commun, niveau: question.niveau, points: [...question.points] };
}

function etapeServie(etape: EtapeDExplication): EtapeDExplication {
  const { titre, texte, formule, symboles, calcul, tableau, dessin } = etape;
  return {
    ...(titre === undefined ? {} : { titre }),
    texte,
    ...(formule === undefined ? {} : { formule }),
    ...(symboles === undefined
      ? {}
      : { symboles: symboles.map(({ signe, nom }) => ({ signe, nom })) }),
    ...(calcul === undefined ? {} : { calcul: [...calcul] }),
    ...(tableau === undefined
      ? {}
      : {
          tableau: {
            colonnes: [...tableau.colonnes],
            lignes: tableau.lignes.map((ligne) => [...ligne]),
          },
        }),
    ...(dessin === undefined ? {} : { dessin: { viewbox: dessin.viewbox, dessin: dessin.dessin } }),
  };
}

/** L'explication d'une carte (N5-D8), construite champ par champ, comme elle. */
function explicationDeCarteServie(explication: ExplicationDeCarte): ExplicationDeCarte {
  const { idee, formule, theorie, retenir } = explication;
  return {
    idee: idee.map(etapeServie),
    ...(formule === undefined ? {} : { formule: formule.map(etapeServie) }),
    ...(theorie === undefined ? {} : { theorie: theorie.map(etapeServie) }),
    ...(retenir === undefined ? {} : { retenir: [...retenir] }),
  };
}

/** La définition en points d'une carte (N6-D4), construite champ par champ, comme elle. */
function definitionServie(definition: DefinitionEnPoints): DefinitionEnPoints {
  const { indispensables, enPlus, aNePasDire } = definition;
  return {
    indispensables: [...indispensables],
    ...(enPlus === undefined ? {} : { enPlus: [...enPlus] }),
    ...(aNePasDire === undefined
      ? {}
      : {
          aNePasDire: aNePasDire.map(({ texte, pourquoi }) =>
            pourquoi === undefined ? { texte } : { texte, pourquoi },
          ),
        }),
  };
}

function musiqueServie(musique: MusiqueDeCarte): MusiqueDeCarte {
  const { question, reponse, distracteurs, tirage } = musique;
  return {
    ...(tirage === undefined ? {} : { tirage: { ...tirage } }),
    ...(question === undefined ? {} : { question: { ...question } }),
    ...(reponse === undefined ? {} : { reponse: { ...reponse } }),
    ...(distracteurs === undefined ? {} : { distracteurs: distracteurs.map((x) => ({ ...x })) }),
  };
}

function carteServie(carte: Carte): Carte {
  return {
    id: carte.id,
    type: carte.type,
    recto: carte.recto,
    verso: carte.verso,
    ...(carte.reponses === undefined ? {} : { reponses: [...carte.reponses] }),
    ...(carte.aide === undefined ? {} : { aide: carte.aide }),
    ...(carte.confonduAvec === undefined ? {} : { confonduAvec: carte.confonduAvec }),
    ...(carte.emploie === undefined ? {} : { emploie: [...carte.emploie] }),
    ...(carte.questions === undefined ? {} : { questions: carte.questions.map(questionServie) }),
    ...(carte.explication === undefined
      ? {}
      : { explication: explicationDeCarteServie(carte.explication) }),
    ...(carte.definition === undefined ? {} : { definition: definitionServie(carte.definition) }),
    ...(carte.musique === undefined ? {} : { musique: musiqueServie(carte.musique) }),
    ...(carte.distracteurs === undefined
      ? {}
      : { distracteurs: distracteursServis(carte.distracteurs) }),
    ...etatServi(carte),
  };
}

function segmentServi(segment: SegmentDeTexte): SegmentDeTexte {
  if ('jeton' in segment) {
    const { id, forme, sens } = segment.jeton;
    return { jeton: { id, forme, sens } };
  }
  return { texte: segment.texte };
}

function exerciceServi(exercice: Exercice): Exercice {
  return {
    id: exercice.id,
    invite: exercice.invite,
    reponse: exercice.reponse,
    ...(exercice.options === undefined ? {} : { options: [...exercice.options] }),
    ...(exercice.regle === undefined ? {} : { regle: exercice.regle }),
    ...etatServi(exercice),
  };
}

/** L'explication d'un élément de feuille, seulement s'il en porte une (M10). */
function explicationServie(element: { explication?: string }): { explication?: string } {
  return element.explication === undefined ? {} : { explication: element.explication };
}

/** Une tâche de feuille, construite champ par champ, ses éléments compris. */
function tacheServie(tache: Tache): Tache {
  const { id, consigne } = tache;
  switch (tache.genre) {
    case 'appariement':
      return {
        id,
        genre: 'appariement',
        consigne,
        paires: tache.paires.map((paire) => ({
          id: paire.id,
          terme: paire.terme,
          cible: paire.cible,
          ...explicationServie(paire),
          ...etatServi(paire),
        })),
      };
    case 'classement':
      return {
        id,
        genre: 'classement',
        consigne,
        categories: [...tache.categories],
        elements: tache.elements.map((element) => ({
          id: element.id,
          terme: element.terme,
          categorie: element.categorie,
          ...etatServi(element),
        })),
      };
    case 'qcm':
      return {
        id,
        genre: 'qcm',
        consigne,
        questions: tache.questions.map((question) => ({
          id: question.id,
          question: question.question,
          reponse: question.reponse,
          distracteurs: [...question.distracteurs],
          ...explicationServie(question),
          ...(question.explicationsDistracteurs === undefined
            ? {}
            : { explicationsDistracteurs: { ...question.explicationsDistracteurs } }),
          ...etatServi(question),
        })),
      };
    case 'vrai-faux':
      return {
        id,
        genre: 'vrai-faux',
        consigne,
        affirmations: tache.affirmations.map((affirmation) => ({
          id: affirmation.id,
          affirmation: affirmation.affirmation,
          vrai: affirmation.vrai,
          ...(affirmation.correction === undefined ? {} : { correction: affirmation.correction }),
          ...etatServi(affirmation),
        })),
      };
    case 'trous':
      return {
        id,
        genre: 'trous',
        consigne,
        ...(tache.liste === undefined ? {} : { liste: [...tache.liste] }),
        phrases: tache.phrases.map((phrase) => ({
          id: phrase.id,
          texte: phrase.texte,
          reponses: [...phrase.reponses],
          ...(phrase.variantes === undefined
            ? {}
            : { variantes: phrase.variantes.map((duTrou) => [...duTrou]) }),
          ...(phrase.ordreLibre === undefined ? {} : { ordreLibre: phrase.ordreLibre }),
          ...(phrase.exacte === undefined ? {} : { exacte: phrase.exacte }),
          ...explicationServie(phrase),
          ...etatServi(phrase),
        })),
      };
    case 'orthographe':
      return {
        id,
        genre: 'orthographe',
        consigne,
        mots: tache.mots.map((mot) => ({
          id: mot.id,
          fautif: mot.fautif,
          reponse: mot.reponse,
          ...etatServi(mot),
        })),
      };
    case 'ouverte':
      return {
        id,
        genre: 'ouverte',
        consigne,
        questions: tache.questions.map((question) => ({
          id: question.id,
          question: question.question,
          reponse: question.reponse,
          ...etatServi(question),
        })),
      };
    default: {
      // Un nouveau genre de tâche doit dire ici ce qu'il sert.
      const _exhaustif: never = tache;
      return _exhaustif;
    }
  }
}

/**
 * Une tâche de fiche à venir (F4-S2), construite champ par champ : les identifiants et les textes,
 * les choix dans l'ordre écrit, et rien d'autre. Le modèle n'a aucune réponse (F4-S3) ; cette liste
 * n'en ajouterait pas une qu'il gagnerait. L'instantané de référence l'écrit de même.
 */
export function tacheAVenirServie(tache: TacheAVenir): TacheAVenir {
  // L'en-tête de chaque genre ; `genre` est redit plus bas, où TypeScript le connaît.
  const entete = { id: tache.id, genre: tache.genre, consigne: tache.consigne };
  switch (tache.genre) {
    case 'appariement':
      return {
        ...entete,
        genre: tache.genre,
        paires: tache.paires.map(({ id, terme }) => ({ id, terme })),
        cibles: [...tache.cibles],
      };
    case 'classement':
      return {
        ...entete,
        genre: tache.genre,
        categories: [...tache.categories],
        elements: tache.elements.map(({ id, terme }) => ({ id, terme })),
      };
    case 'qcm':
      return {
        ...entete,
        genre: tache.genre,
        questions: tache.questions.map(({ id, question, options }) => ({
          id,
          question,
          options: [...options],
        })),
      };
    case 'vrai-faux':
      return {
        ...entete,
        genre: tache.genre,
        affirmations: tache.affirmations.map(({ id, affirmation }) => ({ id, affirmation })),
      };
    case 'trous':
      return {
        ...entete,
        genre: tache.genre,
        ...(tache.liste === undefined ? {} : { liste: [...tache.liste] }),
        phrases: tache.phrases.map(({ id, texte }) => ({ id, texte })),
      };
    case 'orthographe':
      return {
        ...entete,
        genre: tache.genre,
        mots: tache.mots.map(({ id, fautif }) => ({ id, fautif })),
      };
    case 'ouverte':
      return {
        ...entete,
        genre: tache.genre,
        questions: tache.questions.map(({ id, question }) => ({ id, question })),
      };
    default: {
      // Un nouveau genre de tâche doit dire ici ce qu'il sert.
      const _exhaustif: never = tache;
      return _exhaustif;
    }
  }
}

/**
 * Un module tel que l'API le sert, construit champ par champ, éléments imbriqués compris : ce que
 * le modèle ajoute à un module ne part pas tant qu'on ne l'a pas écrit ici. `ModuleServi` est le
 * module sans son `fichier` : un type de module de plus fait échouer la garde `never`. Un champ
 * facultatif de plus au modèle, lui, ne fait pas échouer `pnpm types` : un littéral qui l'oublie
 * reste bien typé. Ce qui le voit, c'est `COURS_SOURCE`, qui porte la clé, avec
 * `contenu_servi_avec_droit` (il compare le cours servi au modèle) et
 * `cles_servies_de_chaque_type_de_module` (`routes-cours.test.ts`, une liste exacte des clés).
 */
export function moduleServi(
  module: Module,
  aEcouter: ReadonlySet<string> = new Set(),
): ModuleServi {
  switch (module.type) {
    case 'cartes':
      return {
        type: 'cartes',
        id: module.id,
        numero: module.numero,
        titre: module.titre,
        ...(module.manuel === undefined ? {} : { manuel: module.manuel }),
        ...(module.chapitre === undefined ? {} : { chapitre: module.chapitre }),
        ...(module.unit === undefined ? {} : { unit: module.unit }),
        cartes: module.cartes.map(carteServie),
      };
    case 'morphologie':
      return {
        type: 'morphologie',
        id: module.id,
        titre: module.titre,
        ...descriptionServie(module),
        chapitres: [...module.chapitres],
        morphemes: module.morphemes.map((morpheme) => ({
          id: morpheme.id,
          categorie: morpheme.categorie,
          forme: morpheme.forme,
          sens: morpheme.sens,
          ...etatServi(morpheme),
        })),
        mots: module.mots.map((mot) => ({
          id: mot.id,
          mot: mot.mot,
          segments: mot.segments.map(({ texte, morpheme }) => ({ texte, morpheme })),
          sens: mot.sens,
          ...etatServi(mot),
        })),
      };
    case 'schema':
      return {
        type: 'schema',
        id: module.id,
        titre: module.titre,
        ...(module.manuel === undefined ? {} : { manuel: module.manuel }),
        ...descriptionServie(module),
        viewbox: module.viewbox,
        dessin: module.dessin,
        note: module.note,
        points: module.points.map(({ id, x, y, terme, sens }) => ({ id, x, y, terme, sens })),
        ...etatServi(module),
      };
    case 'texte-annote':
      return {
        type: 'texte-annote',
        id: module.id,
        titre: module.titre,
        ...descriptionServie(module),
        ...(module.consigne === undefined ? {} : { consigne: module.consigne }),
        reussite: module.reussite,
        textes: module.textes.map((texte) => ({
          id: texte.id,
          titre: texte.titre,
          texte: texte.texte,
          segments: texte.segments.map(segmentServi),
          questions: texte.questions.map(({ id, question, reponse, distracteurs }) => ({
            id,
            question,
            reponse,
            distracteurs: [...distracteurs],
          })),
          ...(aEcouter.has(texte.id) ? { aEcouter: true as const } : {}),
          ...etatServi(texte),
        })),
      };
    case 'exercices':
      return {
        type: 'exercices',
        id: module.id,
        titre: module.titre,
        ...descriptionServie(module),
        familles: module.familles.map((famille) => ({
          code: famille.code,
          libelle: famille.libelle,
          ...(famille.regle === undefined ? {} : { regle: famille.regle }),
          ...(famille.etape === undefined ? {} : { etape: famille.etape }),
          ...(famille.compose === undefined ? {} : { compose: famille.compose }),
          exercices: famille.exercices.map(exerciceServi),
        })),
      };
    case 'feuille':
      return {
        type: 'feuille',
        id: module.id,
        numero: module.numero,
        titre: module.titre,
        parties: module.parties.map((partie) => ({
          titre: partie.titre,
          ...(partie.regle === undefined ? {} : { regle: partie.regle }),
          taches: partie.taches.map((tache) => avecLien(tacheServie(tache), tache.lien)),
        })),
      };
    case 'feuille-a-venir':
      return {
        type: 'feuille-a-venir',
        id: module.id,
        numero: module.numero,
        titre: module.titre,
        parties: module.parties.map((partie) => ({
          titre: partie.titre,
          taches: partie.taches.map(tacheAVenirServie),
        })),
      };
    case 'examen':
      return {
        type: 'examen',
        id: module.id,
        titre: module.titre,
        tailles: [...module.tailles],
        tailleParDefaut: module.tailleParDefaut,
        secondesParQuestion: module.secondesParQuestion,
        minutesMinimum: module.minutesMinimum,
        noteSuffisante: module.noteSuffisante,
        seuilChapitre: module.seuilChapitre,
        ...(module.seuilNote4 === undefined ? {} : { seuilNote4: module.seuilNote4 }),
        tirage: {
          schema: module.tirage.schema,
          texte: module.tirage.texte,
          exercice: module.tirage.exercice,
          ...(module.tirage.feuille === undefined ? {} : { feuille: module.tirage.feuille }),
          mot: module.tirage.mot,
          direct: module.tirage.direct,
          aTaper: module.tirage.aTaper,
        },
      };
    default: {
      // Un nouveau type de module doit dire ici ce qu'il sert.
      const _exhaustif: never = module;
      return _exhaustif;
    }
  }
}

/**
 * Le cours tel que l'API le sert (`GET /api/cours/:id`), et tel que les tests du vrai cours le
 * préparent. Les champs du cours sont nommés un à un, et ceux de chaque module par `moduleServi` :
 * rien ne part sans avoir été décidé (liste blanche, ancrage-donnees#79). `aEcouter` nomme les textes
 * annotés qui ont leur son en entier (`sonsParTexte`).
 */
export function versCoursServi(cours: Cours, aEcouter?: ReadonlySet<string>): CoursServi {
  return {
    id: cours.id,
    titre: cours.titre,
    langue: cours.langue,
    ...(cours.langueApprise === undefined ? {} : { langueApprise: cours.langueApprise }),
    typesDeCarte: cours.typesDeCarte,
    leitner: cours.leitner,
    ...(cours.memoire === undefined ? {} : { memoire: cours.memoire }),
    ...(cours.planning === undefined ? {} : { planning: cours.planning }),
    ...(cours.manuels === undefined
      ? {}
      : { manuels: cours.manuels.map(({ id, titre }) => ({ id, titre })) }),
    ...(cours.poseDesCartes === undefined ? {} : { poseDesCartes: cours.poseDesCartes }),
    ...(cours.rebelles === undefined ? {} : { rebelles: { fautes: cours.rebelles.fautes } }),
    ...(cours.sons === undefined ? {} : { sons: true }),
    modules: cours.modules.map((module) => moduleServi(module, aEcouter)),
  };
}

/*
 * La forme d'un contenu servi dont l'affichage du cours dépend. Un client précaché peut parler à
 * un serveur d'une autre version : après un retour arrière vers la v0.3.0, il reçoit un cours sans
 * `leitner` ni `reussite`, et l'afficher le ferait planter. Les objets ne sont pas stricts : un
 * champ de plus, servi par une version suivante, ne gêne pas. Les statuts de relecture ne sont pas
 * contrôlés : le client ne les lit pas.
 */
const texte = z.string();
const liste = <T extends z.ZodType>(element: T) => z.array(element);

const leitner = z.object({ intervalles: liste(z.int()).length(6), nouvellesParSeance: z.int() });

/*
 * `memoire` n'est pas contrôlé avec le cours : un réglage que ce client ne connaît pas (un autre
 * algorithme, servi par une version suivante) ne rend pas le cours inutilisable. `memoireDuCours`
 * ne rend que ce que `lireReglagesDeMemoire` sait lire.
 */

/** Les réglages de mémoire du cours, ou `undefined` s'il n'en a pas ou si ce client ne les connaît pas. */
export function memoireDuCours(cours: CoursServi): ReglagesMemoire | undefined {
  return lireReglagesDeMemoire(cours.memoire);
}

/**
 * `poseDesCartes` n'est pas contrôlé avec le cours : une valeur que ce client ne connaît pas
 * (servie par une version suivante) ne rend pas le cours inutilisable, et vaut `ecrite`.
 */
export function poseDuCours(cours: CoursServi): 'ecrite' | 'retournee' {
  return cours.poseDesCartes === 'retournee' ? 'retournee' : 'ecrite';
}

/**
 * Le seuil de fautes d'un élément rebelle : `rebelles` n'est pas contrôlé avec le cours, et une
 * valeur que ce client ne comprend pas vaut le seuil par défaut (T1-D6).
 */
export function seuilDesRebelles(cours: CoursServi): number {
  return lireSeuilDesRebelles(cours.rebelles);
}

const moduleCartes = z.object({
  id: texte,
  numero: z.number(),
  titre: texte,
  cartes: liste(
    z.object({
      id: texte,
      type: texte,
      recto: texte,
      verso: texte,
      reponses: liste(texte).optional(),
    }),
  ),
});

const moduleMorphologie = z.object({
  id: texte,
  titre: texte,
  description: texte.optional(),
  chapitres: liste(texte),
  morphemes: liste(
    z.object({ id: texte, categorie: z.enum(['p', 's', 'x']), forme: texte, sens: texte }),
  ),
  mots: liste(
    z.object({
      id: texte,
      mot: texte,
      segments: liste(z.object({ texte, morpheme: texte })),
      sens: texte,
    }),
  ),
});

const moduleSchema = z.object({
  id: texte,
  titre: texte,
  description: texte.optional(),
  viewbox: texte,
  dessin: texte,
  note: texte,
  points: liste(z.object({ id: texte, x: z.number(), y: z.number(), terme: texte, sens: texte })),
});

const moduleTexteAnnote = z.object({
  id: texte,
  titre: texte,
  description: texte.optional(),
  consigne: texte.optional(),
  reussite: z.number(),
  textes: liste(
    z.object({
      id: texte,
      titre: texte,
      texte,
      segments: liste(
        z.union([
          z.object({ texte }),
          z.object({ jeton: z.object({ id: texte, forme: texte, sens: texte }) }),
        ]),
      ),
      questions: liste(
        z.object({ id: texte, question: texte, reponse: texte, distracteurs: liste(texte) }),
      ),
    }),
  ),
});

const moduleExercices = z.object({
  id: texte,
  titre: texte,
  description: texte.optional(),
  familles: liste(
    z.object({
      code: texte,
      libelle: texte,
      exercices: liste(
        z.object({
          id: texte,
          invite: texte,
          reponse: texte,
          options: liste(texte).optional(),
          regle: texte.optional(),
        }),
      ),
    }),
  ),
});

const moduleExamen = z.object({
  id: texte,
  titre: texte,
  tailles: liste(z.int()),
  tailleParDefaut: z.int(),
  secondesParQuestion: z.number(),
  minutesMinimum: z.number(),
  noteSuffisante: z.number(),
  seuilChapitre: z.number(),
  tirage: z.object({
    schema: z.number(),
    texte: z.number(),
    exercice: z.number(),
    // Facultatif : le contenu mis en cache par la version précédente n'en a pas (F1-D6).
    feuille: z.number().optional(),
    mot: z.number(),
    direct: z.number(),
    aTaper: z.number(),
  }),
});

/**
 * La forme propre à chaque genre de tâche que ce client sait afficher. `satisfies` fait échouer
 * `pnpm types` tant qu'un genre du modèle y manque.
 */
const FORMES_PAR_GENRE = {
  appariement: z.object({ paires: liste(z.object({ id: texte, terme: texte, cible: texte })) }),
  classement: z.object({
    categories: liste(texte),
    elements: liste(z.object({ id: texte, terme: texte, categorie: texte })),
  }),
  qcm: z.object({
    questions: liste(
      z.object({ id: texte, question: texte, reponse: texte, distracteurs: liste(texte) }),
    ),
  }),
  'vrai-faux': z.object({
    affirmations: liste(
      z.object({
        id: texte,
        affirmation: texte,
        vrai: z.boolean(),
        correction: texte.optional(),
      }),
    ),
  }),
  trous: z.object({
    liste: liste(texte).optional(),
    phrases: liste(z.object({ id: texte, texte, reponses: liste(texte) })),
  }),
  orthographe: z.object({ mots: liste(z.object({ id: texte, fautif: texte, reponse: texte })) }),
  ouverte: z.object({
    questions: liste(z.object({ id: texte, question: texte, reponse: texte })),
  }),
} satisfies Record<GenreDeTache, z.ZodType>;

/** Les mêmes formes, lues par le genre que porte la tâche reçue, connu ou non. */
const FORME_DES_TACHES: ReadonlyMap<string, z.ZodType> = new Map(Object.entries(FORMES_PAR_GENRE));

/**
 * Une tâche d'un genre connu a la forme de son genre. Celle d'un genre inconnu, ajouté par une
 * version suivante, passe : la vue l'ignore (F1-D11).
 */
const tache = z
  .looseObject({ id: texte, genre: texte, consigne: texte })
  .refine((lue) => FORME_DES_TACHES.get(lue.genre)?.safeParse(lue).success ?? true);

const moduleFeuille = z.object({
  id: texte,
  numero: z.number(),
  titre: texte,
  parties: liste(z.object({ titre: texte, taches: liste(tache) })),
});

/**
 * La forme propre à chaque genre de tâche d'une fiche à venir (F4-S2) : les identifiants, les textes
 * et les choix, sans réponse. `satisfies` fait échouer `pnpm types` tant qu'un genre y manque.
 */
const FORMES_A_VENIR_PAR_GENRE = {
  appariement: z.object({
    paires: liste(z.object({ id: texte, terme: texte })),
    cibles: liste(texte),
  }),
  classement: z.object({
    categories: liste(texte),
    elements: liste(z.object({ id: texte, terme: texte })),
  }),
  qcm: z.object({
    questions: liste(z.object({ id: texte, question: texte, options: liste(texte) })),
  }),
  'vrai-faux': z.object({ affirmations: liste(z.object({ id: texte, affirmation: texte })) }),
  trous: z.object({
    liste: liste(texte).optional(),
    phrases: liste(z.object({ id: texte, texte })),
  }),
  orthographe: z.object({ mots: liste(z.object({ id: texte, fautif: texte })) }),
  ouverte: z.object({ questions: liste(z.object({ id: texte, question: texte })) }),
} satisfies Record<TacheAVenir['genre'], z.ZodType>;

const FORME_DES_TACHES_A_VENIR: ReadonlyMap<string, z.ZodType> = new Map(
  Object.entries(FORMES_A_VENIR_PAR_GENRE),
);

/**
 * Une fiche à venir : la forme d'une feuille, ses tâches lues par genre. Comme pour une feuille,
 * une tâche d'un genre inconnu passe (F1-D11). La version N la contrôle sans la montrer : un cours
 * qui en porte une mal formée est refusé, et `preparerCours` ne la prend pas.
 */
const moduleFeuilleAVenir = z.object({
  id: texte,
  numero: z.number(),
  titre: texte,
  parties: liste(
    z.object({
      titre: texte,
      taches: liste(
        z
          .looseObject({ id: texte, genre: texte, consigne: texte })
          .refine((lue) => FORME_DES_TACHES_A_VENIR.get(lue.genre)?.safeParse(lue).success ?? true),
      ),
    }),
  ),
});

/** La forme de chaque type de module que ce client sait lire, qu'il le montre ou non. */
const FORME_DES_MODULES: ReadonlyMap<string, z.ZodType> = new Map<ModuleServi['type'], z.ZodType>([
  ['cartes', moduleCartes],
  ['morphologie', moduleMorphologie],
  ['schema', moduleSchema],
  ['texte-annote', moduleTexteAnnote],
  ['exercices', moduleExercices],
  ['feuille', moduleFeuille],
  ['feuille-a-venir', moduleFeuilleAVenir],
  ['examen', moduleExamen],
]);

const coursServi = z.object({
  id: texte,
  titre: texte,
  langue: texte,
  typesDeCarte: z.record(texte, texte),
  leitner,
  modules: liste(z.looseObject({ type: texte })),
});

/**
 * Vrai si `lu` (un contenu lu sur le réseau ou dans IndexedDB) a la forme d'un `CoursServi` que ce
 * client sait afficher. Un module d'un type qu'il ne connaît pas (ajouté par une version suivante)
 * ne compte pas : `preparerCours` l'ignore.
 */
export function coursServiUtilisable(lu: unknown): lu is CoursServi {
  const cours = coursServi.safeParse(lu);
  return (
    cours.success &&
    cours.data.modules.every(
      (module) => FORME_DES_MODULES.get(module.type)?.safeParse(module).success ?? true,
    )
  );
}
