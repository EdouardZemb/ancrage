import { indexerReponses, reponsesAcceptees, unitesDeCartes } from '../../domaine/cartes/unites.js';
import {
  type CompteDesStatuts,
  coursAVerifier,
  statutsDuModule,
} from '../../domaine/contenu/acces-cours.js';
import { avecLien } from '../../domaine/contenu/lien.js';
import type {
  Cours,
  DefinitionEnPoints,
  Etat,
  ExplicationDeCarte,
  ModuleCartes,
  ModuleExamen,
  ModuleExercices,
  ModuleFeuille,
  ModuleFeuilleAVenir,
  ModuleMorphologie,
  ModuleSchema,
  ModuleTexteAnnote,
  MusiqueDeCarte,
  QuestionDeCarte,
  Tache,
  TacheAVenir,
  TirageExamen,
} from '../../domaine/contenu/modele.js';
import { copieDuPlanning } from '../../domaine/contenu/planning.js';
import { tacheAVenirServie } from '../../domaine/cours/servi.js';
import type { Notice, ValeursDeNotice } from '../../domaine/notice.js';
import { type LangueDeNotice, noticeComposee } from '../../domaine/notice-gabarit.js';

/** `T`, dont les éléments de chaque liste perdent leur état de relecture (statut et date). */
type SansEtats<T> = T extends unknown
  ? {
      [K in keyof T]: T[K] extends readonly (infer E)[]
        ? E extends Etat
          ? Omit<E, keyof Etat>[]
          : T[K]
        : T[K];
    }
  : never;

/** Une tâche de feuille, sans les statuts de ses éléments. */
export type TacheDeReference = SansEtats<Tache>;

/*
 * La référence d'un cours : ce que le contenu donne une fois résolu, écrit dans
 * `<références>/<dossier>.reference.json`. L'ordre des clés est celui du fichier. Les
 * statuts des éléments n'y figurent pas un par un : `diffusion` en garde l'état du cours et les
 * comptes par module. L'analyse contrôle leur forme, et `contenus:a-verifier` liste les éléments à
 * relire.
 */

export interface Reference {
  /** Les clés du cours que l'instantané garde, dans l'ordre où il les écrit (les facultatives après `leitner`, seulement si le cours les écrit). */
  cours: Pick<
    Cours,
    | 'id'
    | 'titre'
    | 'langue'
    | 'langueApprise'
    | 'typesDeCarte'
    | 'leitner'
    | 'memoire'
    | 'planning'
    | 'manuels'
    | 'poseDesCartes'
    | 'rebelles'
  >;
  /**
   * L'état de relecture du cours : `aVerifier` s'il a au moins un élément « à vérifier », sa
   * dérogation de diffusion, et pour chaque module à statut (tous, sauf l'examen), dans l'ordre du
   * cours, le nombre de ses éléments de chaque statut. La section change quand le cours passe d'un
   * état à l'autre, quand sa dérogation change (motif et date compris), et quand le nombre
   * d'éléments d'un statut change dans un module. L'instantané est le seul contrôle qui voit ces
   * changements, dont dépendent l'accès d'un groupe (invariant 9) et la sincérité du statut
   * `source` (ADR-0003). Limite : deux changements de sens contraire dans un même module se
   * compensent dans ses comptes, et ne se voient pas.
   */
  diffusion: {
    aVerifier: boolean;
    derogation: { motif: string; date: string } | null;
    statuts: ({ module: string } & CompteDesStatuts)[];
  };
  /** Le graphe des notions (N1-D9), seulement si le cours en écrit une clé. */
  notions?: {
    public?: string;
    acquis?: string[];
    liens: { carte: string; emploie: string[] }[];
  };
  /** Les questions des niveaux hauts (ADR-0020), seulement si une carte en a. */
  questions?: ({ carte: string } & QuestionDeCarte)[];
  /** Les explications des cartes (N5-D7), seulement si une carte en a. */
  explications?: ({ carte: string } & ExplicationDeCarte)[];
  /** Les définitions en points (N6-D3), seulement si une carte en a. */
  definitions?: ({ carte: string } & DefinitionEnPoints)[];
  /** Les extraits de musique (MU1-D19), seulement si une carte en a. */
  musiques?: ({ carte: string } & MusiqueDeCarte)[];
  /** `manuel`, `chapitre` et `unit` ne sont écrits que si le module les porte. */
  chapitres: {
    module: string;
    numero: number;
    titre: string;
    manuel?: string;
    chapitre?: number;
    unit?: number;
  }[];
  /** `acceptees` est triée. */
  unites: {
    id: string;
    numero: number;
    type: string;
    sens: 'direct' | 'inverse';
    question: string;
    reponse: string;
    aide?: string;
    confonduAvec?: string;
    distracteurs?: string[];
    acceptees: string[];
  }[];
  morphemes: { id: string; categorie: string; forme: string; sens: string }[];
  mots: {
    id: string;
    mot: string;
    segments: { texte: string; morpheme: string }[];
    sens: string;
  }[];
  schemas: {
    id: string;
    titre: string;
    /** Présent seulement si le schéma le dit. */
    manuel?: string;
    viewbox: string;
    dessin: string;
    note: string;
    points: { id: string; x: number; y: number; terme: string; sens: string }[];
  }[];
  textes: {
    id: string;
    titre: string;
    /** `jeton` est l'identifiant du jeton. */
    segments: ({ texte: string } | { jeton: string; forme: string; sens: string })[];
    questions: { id: string; question: string; reponse: string; distracteurs: string[] }[];
  }[];
  exercices: {
    id: string;
    famille: string;
    libelle: string;
    invite: string;
    type: 'tapee' | 'choix';
    options?: string[];
    reponse: string;
    regle?: string;
  }[];
  /** Dans l'ordre du cours. */
  feuilles: {
    id: string;
    numero: number;
    titre: string;
    parties: { titre: string; taches: TacheDeReference[] }[];
  }[];
  /**
   * Dans l'ordre du cours, les fiches à venir (F4-D6), écrites comme le serveur les sert. La clé
   * n'existe que si le cours en a une : l'instantané d'un cours qui n'en a pas reste celui d'avant.
   */
  fichesAVenir?: {
    id: string;
    numero: number;
    titre: string;
    parties: { titre: string; taches: TacheAVenir[] }[];
  }[];
  /** Dans l'ordre du cours : les modules qui ont une `description`. */
  descriptions: { module: string; description: string }[];
  /** Dans l'ordre du cours : les modules de textes annotés qui ont une `consigne`. */
  consignes: { module: string; consigne: string }[];
  /**
   * La réussite d'un texte annoté et les réglages de l'examen. Une clé est absente si le cours n'a
   * pas le module.
   */
  reglages: {
    /** Celle du premier module de textes. */
    reussite?: number;
    /** Celle des modules de textes suivants : absente si le cours n'en a qu'un. */
    autresReussites?: { module: string; reussite: number }[];
    examen?: {
      module: string;
      titre: string;
      tailles: number[];
      tailleParDefaut: number;
      secondesParQuestion: number;
      minutesMinimum: number;
      noteSuffisante: number;
      seuilChapitre: number;
      seuilNote4?: number;
      tirage: TirageExamen;
    };
  };
}

/** Les modules du cours, rangés par type, dans l'ordre du cours. */
function modulesParType(cours: Cours) {
  const rangees = {
    cartes: [] as ModuleCartes[],
    morphologie: [] as ModuleMorphologie[],
    schemas: [] as ModuleSchema[],
    textes: [] as ModuleTexteAnnote[],
    exercices: [] as ModuleExercices[],
    feuilles: [] as ModuleFeuille[],
    fichesAVenir: [] as ModuleFeuilleAVenir[],
    examens: [] as ModuleExamen[],
  };
  for (const module of cours.modules) {
    switch (module.type) {
      case 'cartes':
        rangees.cartes.push(module);
        break;
      case 'morphologie':
        rangees.morphologie.push(module);
        break;
      case 'schema':
        rangees.schemas.push(module);
        break;
      case 'texte-annote':
        rangees.textes.push(module);
        break;
      case 'exercices':
        rangees.exercices.push(module);
        break;
      case 'feuille':
        rangees.feuilles.push(module);
        break;
      case 'feuille-a-venir':
        rangees.fichesAVenir.push(module);
        break;
      case 'examen':
        rangees.examens.push(module);
        break;
      default: {
        // Un nouveau type de module doit dire ici ce que la référence en retient : `pnpm types`
        // échoue tant que ce n'est pas fait.
        const _exhaustif: never = module;
        throw new Error('type de module non géré');
      }
    }
  }
  return rangees;
}

function notionsDeReference(
  cours: Cours,
  modules: readonly ModuleCartes[],
): Pick<Reference, 'notions'> {
  const liens = modules.flatMap((module) =>
    module.cartes.flatMap(({ id, emploie }) =>
      emploie === undefined ? [] : [{ carte: id, emploie: [...emploie] }],
    ),
  );
  if (cours.public === undefined && liens.length === 0) return {};
  return {
    notions: {
      ...(cours.public === undefined ? {} : { public: cours.public }),
      ...(cours.acquis === undefined ? {} : { acquis: [...cours.acquis] }),
      liens,
    },
  };
}

function questionsDeReference(modules: readonly ModuleCartes[]): Pick<Reference, 'questions'> {
  const questions = modules.flatMap((module) =>
    module.cartes.flatMap(({ id, questions = [] }) => questions.map((q) => ({ carte: id, ...q }))),
  );
  return questions.length === 0 ? {} : { questions };
}

function explicationsDeReference(
  modules: readonly ModuleCartes[],
): Pick<Reference, 'explications'> {
  const explications = modules.flatMap((module) =>
    module.cartes.flatMap(({ id, explication }) =>
      explication === undefined ? [] : [{ carte: id, ...explication }],
    ),
  );
  return explications.length === 0 ? {} : { explications };
}

function definitionsDeReference(modules: readonly ModuleCartes[]): Pick<Reference, 'definitions'> {
  const definitions = modules.flatMap((module) =>
    module.cartes.flatMap(({ id, definition }) =>
      definition === undefined ? [] : [{ carte: id, ...definition }],
    ),
  );
  return definitions.length === 0 ? {} : { definitions };
}

function musiquesDeReference(modules: readonly ModuleCartes[]): Pick<Reference, 'musiques'> {
  const musiques = modules.flatMap((module) =>
    module.cartes.flatMap(({ id, musique }) =>
      musique === undefined ? [] : [{ carte: id, ...musique }],
    ),
  );
  return musiques.length === 0 ? {} : { musiques };
}

/** Calcule la référence d'un cours dont l'analyse n'a donné aucune erreur. */
export function calculerReference(cours: Cours): Reference {
  const modules = modulesParType(cours);
  const cartes = modules.cartes;
  // Les réponses acceptées se mettent en commun dans tout le cours, comme le `ACCEPT` du prototype :
  // deux modules peuvent poser la même question inverse.
  const unites = unitesDeCartes(cartes, cours.langueApprise);
  const index = indexerReponses(unites);

  return {
    cours: {
      id: cours.id,
      titre: cours.titre,
      langue: cours.langue,
      ...(cours.langueApprise === undefined ? {} : { langueApprise: cours.langueApprise }),
      typesDeCarte: cours.typesDeCarte,
      leitner: {
        intervalles: [...cours.leitner.intervalles],
        nouvellesParSeance: cours.leitner.nouvellesParSeance,
      },
      ...(cours.memoire === undefined
        ? {}
        : {
            memoire: {
              algorithme: cours.memoire.algorithme,
              retention: cours.memoire.retention,
              ...(cours.memoire.parametres === undefined
                ? {}
                : { parametres: [...cours.memoire.parametres] }),
              ...(cours.memoire.examen === undefined ? {} : { examen: cours.memoire.examen }),
              ...(cours.memoire.chapitres === undefined
                ? {}
                : { chapitres: [...cours.memoire.chapitres] }),
            },
          }),
      ...(cours.planning === undefined ? {} : { planning: copieDuPlanning(cours.planning) }),
      ...(cours.manuels === undefined
        ? {}
        : { manuels: cours.manuels.map(({ id, titre }) => ({ id, titre })) }),
      ...(cours.poseDesCartes === undefined ? {} : { poseDesCartes: cours.poseDesCartes }),
      ...(cours.rebelles === undefined ? {} : { rebelles: { fautes: cours.rebelles.fautes } }),
    },
    diffusion: {
      // La règle même de l'invariant 9, que le module `acces` applique à chaque requête.
      aVerifier: coursAVerifier(cours),
      derogation:
        cours.derogationDiffusion === undefined
          ? null
          : { motif: cours.derogationDiffusion.motif, date: cours.derogationDiffusion.date },
      statuts: cours.modules.flatMap((module) => {
        const compte = statutsDuModule(module);
        return compte === undefined ? [] : [{ module: module.id, ...compte }];
      }),
    },
    ...notionsDeReference(cours, cartes),
    ...questionsDeReference(cartes),
    ...explicationsDeReference(cartes),
    ...definitionsDeReference(cartes),
    ...musiquesDeReference(cartes),
    chapitres: cartes.map((module) => ({
      module: module.id,
      numero: module.numero,
      titre: module.titre,
      ...(module.manuel === undefined ? {} : { manuel: module.manuel }),
      ...(module.chapitre === undefined ? {} : { chapitre: module.chapitre }),
      ...(module.unit === undefined ? {} : { unit: module.unit }),
    })),
    unites: unites.map((unite) => ({
      id: unite.id,
      numero: unite.numero,
      type: unite.type,
      sens: unite.sens,
      question: unite.question,
      reponse: unite.reponse,
      ...(unite.aide === undefined ? {} : { aide: unite.aide }),
      ...(unite.confonduAvec === undefined ? {} : { confonduAvec: unite.confonduAvec }),
      ...(unite.distracteurs === undefined ? {} : { distracteurs: [...unite.distracteurs] }),
      acceptees: [...reponsesAcceptees(unite, index)].sort(),
    })),
    morphemes: modules.morphologie.flatMap((module) =>
      module.morphemes.map((morpheme) => ({
        id: morpheme.id,
        categorie: morpheme.categorie,
        forme: morpheme.forme,
        sens: morpheme.sens,
      })),
    ),
    mots: modules.morphologie.flatMap((module) =>
      module.mots.map((mot) => ({
        id: mot.id,
        mot: mot.mot,
        segments: mot.segments.map((segment) => ({
          texte: segment.texte,
          morpheme: segment.morpheme,
        })),
        sens: mot.sens,
      })),
    ),
    schemas: modules.schemas.map((schema) => ({
      id: schema.id,
      titre: schema.titre,
      ...(schema.manuel === undefined ? {} : { manuel: schema.manuel }),
      viewbox: schema.viewbox,
      dessin: schema.dessin,
      note: schema.note,
      points: schema.points.map((point) => ({
        id: point.id,
        x: point.x,
        y: point.y,
        terme: point.terme,
        sens: point.sens,
      })),
    })),
    textes: modules.textes.flatMap((module) =>
      module.textes.map((texte) => ({
        id: texte.id,
        titre: texte.titre,
        segments: texte.segments.map((segment) =>
          'jeton' in segment
            ? { jeton: segment.jeton.id, forme: segment.jeton.forme, sens: segment.jeton.sens }
            : { texte: segment.texte },
        ),
        questions: texte.questions.map((question) => ({
          id: question.id,
          question: question.question,
          reponse: question.reponse,
          distracteurs: [...question.distracteurs],
        })),
      })),
    ),
    exercices: modules.exercices.flatMap((module) =>
      module.familles.flatMap((famille) =>
        famille.exercices.map((exercice) => ({
          id: exercice.id,
          famille: famille.code,
          libelle: famille.libelle,
          invite: exercice.invite,
          type: exercice.options === undefined ? ('tapee' as const) : ('choix' as const),
          ...(exercice.options === undefined ? {} : { options: [...exercice.options] }),
          reponse: exercice.reponse,
          // Une règle vide vaut une règle absente.
          ...(exercice.regle === undefined || exercice.regle === ''
            ? {}
            : { regle: exercice.regle }),
        })),
      ),
    ),
    feuilles: modules.feuilles.map((feuille) => ({
      id: feuille.id,
      numero: feuille.numero,
      titre: feuille.titre,
      parties: feuille.parties.map((partie) => ({
        titre: partie.titre,
        taches: partie.taches.map((tache) => avecLien(tacheDeReference(tache), tache.lien)),
      })),
    })),
    ...(modules.fichesAVenir.length === 0
      ? {}
      : {
          fichesAVenir: modules.fichesAVenir.map((fiche) => ({
            id: fiche.id,
            numero: fiche.numero,
            titre: fiche.titre,
            parties: fiche.parties.map((partie) => ({
              titre: partie.titre,
              taches: partie.taches.map(tacheAVenirServie),
            })),
          })),
        }),
    descriptions: cours.modules.flatMap((module) =>
      'description' in module && module.description !== undefined
        ? [{ module: module.id, description: module.description }]
        : [],
    ),
    consignes: modules.textes.flatMap((module) =>
      module.consigne === undefined ? [] : [{ module: module.id, consigne: module.consigne }],
    ),
    reglages: reglagesDe(modules),
  };
}

/**
 * Un élément de feuille, sans son état de relecture : ses autres champs, dans l'ordre du modèle.
 * Elle retire par exclusion et non par liste blanche, qui dupliquerait le modèle de chaque genre :
 * le champ nouveau d'un élément entre ainsi dans la référence, où le diff de l'instantané le fait
 * relire.
 */
function sansEtat<E extends Etat>({ statut: _statut, verifieLe: _verifieLe, ...reste }: E) {
  return reste;
}

/** Une tâche, sans le statut de ses éléments. */
function tacheDeReference(tache: Tache): TacheDeReference {
  const { id, consigne } = tache;
  switch (tache.genre) {
    case 'appariement':
      return { id, genre: tache.genre, consigne, paires: tache.paires.map(sansEtat) };
    case 'classement':
      return {
        id,
        genre: tache.genre,
        consigne,
        categories: tache.categories,
        elements: tache.elements.map(sansEtat),
      };
    case 'qcm':
      return { id, genre: tache.genre, consigne, questions: tache.questions.map(sansEtat) };
    case 'vrai-faux':
      return { id, genre: tache.genre, consigne, affirmations: tache.affirmations.map(sansEtat) };
    case 'trous':
      return {
        id,
        genre: tache.genre,
        consigne,
        ...(tache.liste === undefined ? {} : { liste: tache.liste }),
        phrases: tache.phrases.map(sansEtat),
      };
    case 'orthographe':
      return { id, genre: tache.genre, consigne, mots: tache.mots.map(sansEtat) };
    case 'ouverte':
      return { id, genre: tache.genre, consigne, questions: tache.questions.map(sansEtat) };
    default: {
      // Un nouveau genre de tâche doit dire ici ce que la référence en retient.
      const _exhaustif: never = tache;
      return _exhaustif;
    }
  }
}

/** L'analyse veille à un seul examen ; les textes annotés peuvent avoir plusieurs modules. */
function reglagesDe(modules: ReturnType<typeof modulesParType>): Reference['reglages'] {
  const [texteAnnote, ...autresTextes] = modules.textes;
  const [examen] = modules.examens;
  return {
    ...(texteAnnote === undefined ? {} : { reussite: texteAnnote.reussite }),
    ...(autresTextes.length === 0
      ? {}
      : { autresReussites: autresTextes.map(({ id, reussite }) => ({ module: id, reussite })) }),
    ...(examen === undefined
      ? {}
      : {
          examen: {
            module: examen.id,
            titre: examen.titre,
            tailles: [...examen.tailles],
            tailleParDefaut: examen.tailleParDefaut,
            secondesParQuestion: examen.secondesParQuestion,
            minutesMinimum: examen.minutesMinimum,
            noteSuffisante: examen.noteSuffisante,
            seuilChapitre: examen.seuilChapitre,
            ...(examen.seuilNote4 === undefined ? {} : { seuilNote4: examen.seuilNote4 }),
            tirage: { ...examen.tirage },
          },
        }),
  };
}

/** L'instantané des ponts, tels que l'analyse les rend (ADR-0028) ; absent sans `ponts.yaml`. */
export const FICHIER_REFERENCE_PONTS = 'ponts.json';

/** L'instantané de la notice, à côté de ceux des cours (S1-D10). */
export const FICHIER_REFERENCE_NOTICE = 'notice.json';

/**
 * La référence de la notice : ce que l'écran affiche, composé du gabarit et des valeurs, en
 * français puis en allemand.
 */
export function referenceDeNotice(valeurs: ValeursDeNotice): Record<LangueDeNotice, Notice> {
  return { fr: noticeComposee('fr', valeurs), de: noticeComposee('de', valeurs) };
}
