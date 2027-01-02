import type { Extrait } from '../musique/extrait.js';
import type { Tirage } from '../musique/tirage.js';
import type { NiveauHaut } from '../niveaux.js';
import type { ValeursDeNotice } from '../notice.js';
import type { ErreurContenu } from './erreurs.js';

/*
 * Le modèle **résolu** des contenus du format 1 : les statuts hérités et les options de famille y
 * sont appliqués. Les noms de champs des fichiers YAML (`verifie_le`, `types_de_carte`) sont ici
 * en camelCase.
 */

export type Statut = 'source' | 'à vérifier' | 'vérifié';

export interface Etat {
  statut: Statut;
  verifieLe?: string;
}

export interface Carte extends Etat {
  id: string;
  type: string;
  recto: string;
  verso: string;
  reponses?: string[];
  /** Un texte d'une ligne, montré à un élément rebelle (M6, T2-D6). */
  aide?: string;
  /** L'identifiant d'une autre carte du cours, avec laquelle celle-ci se confond (M6, T2-D6). */
  confonduAvec?: string;
  /** Les mauvaises réponses écrites : au moins l'une des deux listes (F2-D3). */
  distracteurs?: DistracteursDeCarte;
  /** Les cartes du cours qu'il faut comprendre avant celle-ci (N1-D1), servies depuis le lot N2. */
  emploie?: string[];
  /** Les questions des niveaux au-dessus de la définition (ADR-0020), dans l'ordre du fichier. */
  questions?: QuestionDeCarte[];
  /** Le mécanisme derrière la notion (lot N5), ouvert au verso, à la demande. */
  explication?: ExplicationDeCarte;
  /** Le verso découpé en points à cocher (lot N6) ; absent, la carte se juge en bloc. */
  definition?: DefinitionEnPoints;
  /** Les extraits de musique que la carte montre ou fait entendre (lot MU1). */
  musique?: MusiqueDeCarte;
}

/** Les extraits d'une carte (MU1-D1) : celui de la question, celui de la réponse, et les mauvais. */
export interface MusiqueDeCarte {
  question?: Extrait;
  reponse?: Omit<Extrait, 'mode'>;
  /** Les mauvais extraits du sens inverse, où l'on choisit parmi des portées (MU1-D9). */
  distracteurs?: Omit<Extrait, 'mode'>[];
  /** Des notes tirées au hasard dans une étendue, seules dans la clé (MU2-D1). */
  tirage?: Tirage;
}

/** Une définition en points (N6-D1) : sans un indispensable, ou avec un point à ne pas dire, pas sue. */
export interface DefinitionEnPoints {
  indispensables: string[];
  enPlus?: string[];
  aNePasDire?: { texte: string; pourquoi?: string }[];
}

/** Un dessin sans repères : sa viewBox, et l'intérieur de son SVG. */
export interface Dessin {
  viewbox: string;
  dessin: string;
}

/** Une étape d'un étage (N5-D1) : un texte, et ce qui l'appuie. */
export interface EtapeDExplication {
  titre?: string;
  texte: string;
  /** En texte ; chacun de ses signes est nommé dans `symboles` (N5-D2). */
  formule?: string;
  symboles?: { signe: string; nom: string }[];
  /** Le calcul fait avec de vrais nombres, une ligne par pas. */
  calcul?: string[];
  tableau?: { colonnes: string[]; lignes: string[][] };
  /** Son étape a un titre, qui le nomme (N5-D4). */
  dessin?: Dessin;
}

export type EtageDExplication = 'idee' | 'formule' | 'theorie';

/** Une à trois listes d'étapes, et les cartes nées de l'explication (N5-D5). */
export type ExplicationDeCarte = { idee: EtapeDExplication[] } & Partial<
  Record<Exclude<EtageDExplication, 'idee'>, EtapeDExplication[]>
> & { retenir?: string[] };

interface CommunDeQuestion {
  id: string;
  question: string;
  aide?: string;
  /** Les cartes que cette question fait travailler : hors du graphe des notions (N3-D1). */
  emploie?: string[];
}

/** Une question d'un niveau haut. « Discerner » a une réponse, les deux autres des points à cocher. */
export type QuestionDeCarte = CommunDeQuestion &
  (
    | { niveau: 'discerner'; reponse: string }
    | { niveau: Exclude<NiveauHaut, 'discerner'>; points: string[] }
  );

/** `recto` : de faux termes, pour le sens inverse. `verso` : de fausses définitions. */
export interface DistracteursDeCarte {
  recto?: string[];
  verso?: string[];
}

export interface ModuleCartes {
  type: 'cartes';
  id: string;
  fichier: string;
  numero: number;
  titre: string;
  /** L'identifiant d'un manuel du cours (A2-D2). Absent : le cours ne nomme pas ses manuels. */
  manuel?: string;
  /** Le numéro du chapitre dans ce manuel. */
  chapitre?: number;
  /** La Unit du chapitre. */
  unit?: number;
  cartes: Carte[];
}

export interface Morpheme extends Etat {
  id: string;
  categorie: 'p' | 's' | 'x';
  forme: string;
  sens: string;
}

export interface Mot extends Etat {
  id: string;
  mot: string;
  segments: { texte: string; morpheme: string }[];
  sens: string;
}

export interface ModuleMorphologie {
  type: 'morphologie';
  id: string;
  fichier: string;
  titre: string;
  /** Le sous-titre de l'aperçu du cours. */
  description?: string;
  chapitres: string[];
  morphemes: Morpheme[];
  mots: Mot[];
}

export interface PointDeSchema {
  id: string;
  x: number;
  y: number;
  terme: string;
  sens: string;
}

export interface ModuleSchema extends Etat {
  type: 'schema';
  id: string;
  fichier: string;
  titre: string;
  /** L'identifiant d'un manuel du cours. */
  manuel?: string;
  description?: string;
  viewbox: string;
  /** L'intérieur du SVG, sans son cadre. */
  dessin: string;
  note: string;
  points: PointDeSchema[];
}

export interface Jeton {
  id: string;
  forme: string;
  sens: string;
}

export type SegmentDeTexte = { texte: string } | { jeton: Jeton };

export interface Question {
  id: string;
  question: string;
  reponse: string;
  distracteurs: string[];
}

export interface TexteAnnote extends Etat {
  id: string;
  titre: string;
  texte: string;
  segments: SegmentDeTexte[];
  questions: Question[];
  /** Posé par le serveur, jamais par le contenu : le texte a son son, en entier. */
  aEcouter?: true;
}

export interface ModuleTexteAnnote {
  type: 'texte-annote';
  id: string;
  fichier: string;
  titre: string;
  description?: string;
  /** Le texte affiché en tête de l'onglet des comptes rendus. */
  consigne?: string;
  /** La part de réponses justes, dans ]0, 1], à partir de laquelle un texte est réussi. */
  reussite: number;
  textes: TexteAnnote[];
}

export interface Exercice extends Etat {
  id: string;
  invite: string;
  reponse: string;
  /** Absentes : l'exercice est « à taper ». */
  options?: string[];
  regle?: string;
}

/** Un mot d'une place : ses champs, que les modèles citent, ceux de sa forme compris (LG6-D2). */
export interface MotCompose {
  champs: Readonly<Record<string, string>>;
  /** Deux mots vont ensemble si l'un n'en a pas, ou s'ils en partagent un (LG6-D3). */
  sens?: string[];
}

/** La règle qui compose ses phrases (lot LG6) ; `id` est son unité au journal. */
export interface RegleComposee {
  id: string;
  /** Les modèles : `{place}` cite un mot, `{place.champ}` un de ses champs. */
  invite: string;
  reponse: string;
  places: { nom: string; mots: MotCompose[] }[];
  /** Les options de sa famille : la réponse se choisit alors, et se tape sinon (LG6-D10). */
  options?: string[];
  /** Les fautes prévues, dans l'ordre où elles se cherchent (LG6-D5) ; `nom` se lit au bilan (LG6-D9). */
  fautes: { code: string; nom: string; reponses: string[]; explication: string }[];
}

export interface FamilleExercices {
  code: string;
  libelle: string;
  /** La règle d'une famille qui a son étape ; ses exercices la portent toujours. */
  regle?: string;
  /** Un module que cite l'étape du planning où la famille se travaille (LG5-D3). */
  etape?: string;
  /** Ce qui compose des phrases neuves pour réviser la règle (LG6-D1). */
  compose?: RegleComposee;
  exercices: Exercice[];
}

export interface ModuleExercices {
  type: 'exercices';
  id: string;
  fichier: string;
  titre: string;
  description?: string;
  familles: FamilleExercices[];
}

/*
 * Une feuille, la fiche d'exercices d'une Unit (« Arbeitsblatt ») : des parties, faites de tâches,
 * faites d'éléments. Une tâche a un `id` mais pas de statut ; chaque élément a le sien, hérité de
 * la feuille ou surchargé (F1-D2), et reçoit une réponse.
 */

export interface PaireAppariee extends Etat {
  id: string;
  terme: string;
  cible: string;
  /** Ce qui explique la bonne réponse, après une faute (M10). */
  explication?: string;
}

export interface ElementAClasser extends Etat {
  id: string;
  terme: string;
  /** L'une des `categories` de la tâche. */
  categorie: string;
}

export interface QuestionAChoix extends Etat {
  id: string;
  question: string;
  reponse: string;
  /** Deux ou trois, distincts, sans la réponse. */
  distracteurs: string[];
  /** Ce qui explique la bonne réponse, après une faute (M10). */
  explication?: string;
  /** L'explication d'un distracteur, par son texte exact ; partielle (M10). */
  explicationsDistracteurs?: Readonly<Record<string, string>>;
}

export interface Affirmation extends Etat {
  id: string;
  affirmation: string;
  vrai: boolean;
  correction?: string;
}

export interface PhraseATrous extends Etat {
  id: string;
  /** Chaque trou y est marqué `___` (`MARQUE_DE_TROU`). */
  texte: string;
  /** Une par trou, dans l'ordre des trous. */
  reponses: string[];
  /** D'autres réponses admises : une liste par trou, vide s'il n'en a pas (V1-D2). */
  variantes?: string[][];
  /** Les réponses se tapent ou se placent dans n'importe quel ordre, chacune une fois (V2-D1). */
  ordreLibre?: true;
  /** Les trous tapés se comparent à la lettre près, comme un mot d'orthographe (V2-D2). */
  exacte?: true;
  /** Ce qui explique la bonne réponse, après une faute (M10). */
  explication?: string;
}

export interface MotACorriger extends Etat {
  id: string;
  fautif: string;
  reponse: string;
}

export interface QuestionOuverte extends Etat {
  id: string;
  question: string;
  /** La réponse modèle. */
  reponse: string;
}

/** Une page extérieure, à ouvrir hors de l'application (ancrage#495). */
export interface LienDeTache {
  texte: string;
  /** En `https://` : `siteDuLien` (`lien.ts`) en juge. */
  adresse: string;
}

export interface TacheCommune {
  id: string;
  consigne: string;
  /** Sur une feuille seulement : une fiche à venir écrite l'a refusé. */
  lien?: LienDeTache;
}

export type Tache = TacheCommune &
  (
    | { genre: 'appariement'; paires: PaireAppariee[] }
    | { genre: 'classement'; categories: string[]; elements: ElementAClasser[] }
    | { genre: 'qcm'; questions: QuestionAChoix[] }
    | { genre: 'vrai-faux'; affirmations: Affirmation[] }
    // `liste` : la liste de mots où l'on choisit chaque réponse. Absente, chaque trou se tape.
    | { genre: 'trous'; liste?: string[]; phrases: PhraseATrous[] }
    | { genre: 'orthographe'; mots: MotACorriger[] }
    | { genre: 'ouverte'; questions: QuestionOuverte[] }
  );

export type GenreDeTache = Tache['genre'];

/** Ce qui reçoit une réponse dans une feuille : un élément d'une tâche, quel que soit son genre. */
export type ElementDeFeuille =
  | PaireAppariee
  | ElementAClasser
  | QuestionAChoix
  | Affirmation
  | PhraseATrous
  | MotACorriger
  | QuestionOuverte;

export interface PartieDeFeuille {
  titre: string;
  /** Ses tâches enseignent la règle de la semaine, et leur consigne l'explique (LG5-D3). */
  regle?: true;
  taches: Tache[];
}

export interface ModuleFeuille {
  type: 'feuille';
  id: string;
  fichier: string;
  /** Le numéro de la Unit, unique parmi les feuilles du cours. */
  numero: number;
  titre: string;
  /** Dans l'ordre du papier. */
  parties: PartieDeFeuille[];
}

/*
 * Une fiche à venir (F4-S1), la feuille d'une Unit avant sa correction : la même structure qu'une
 * feuille, mais aucun élément n'a de réponse, d'explication ni d'état. Ce sont les identifiants et
 * les textes que l'apprenante a sous les yeux sur le papier, rien de plus (F4-S3).
 */

/** Un élément d'appariement ou de classement : le terme seul. */
export interface TermeAVenir {
  id: string;
  terme: string;
}

/** Une question à choix : ses 3 ou 4 options, dans l'ordre du papier, sans dire la juste. */
export interface QuestionAOptions {
  id: string;
  question: string;
  options: string[];
}

export interface AffirmationAVenir {
  id: string;
  affirmation: string;
}

export interface PhraseAVenir {
  id: string;
  /** Au moins un trou, marqué `___` (`MARQUE_DE_TROU`). */
  texte: string;
}

export interface MotAVenir {
  id: string;
  fautif: string;
}

export interface QuestionOuverteAVenir {
  id: string;
  question: string;
}

export type TacheAVenir = TacheCommune &
  // `cibles` : une par paire, dans l'ordre du papier, sans dire laquelle va avec quel terme.
  (
    | { genre: 'appariement'; paires: TermeAVenir[]; cibles: string[] }
    | { genre: 'classement'; categories: string[]; elements: TermeAVenir[] }
    | { genre: 'qcm'; questions: QuestionAOptions[] }
    | { genre: 'vrai-faux'; affirmations: AffirmationAVenir[] }
    | { genre: 'trous'; liste?: string[]; phrases: PhraseAVenir[] }
    | { genre: 'orthographe'; mots: MotAVenir[] }
    | { genre: 'ouverte'; questions: QuestionOuverteAVenir[] }
  );

/** Ce que l'apprenante remplira dans une fiche à venir : un élément d'une tâche. */
export type ElementAVenir =
  | TermeAVenir
  | QuestionAOptions
  | AffirmationAVenir
  | PhraseAVenir
  | MotAVenir
  | QuestionOuverteAVenir;

export interface ModuleFeuilleAVenir {
  type: 'feuille-a-venir';
  id: string;
  fichier: string;
  /** Le numéro de la Unit, unique parmi les feuilles du cours, à venir comprises. */
  numero: number;
  titre: string;
  /** Dans l'ordre du papier. */
  parties: { titre: string; taches: TacheAVenir[] }[];
}

/**
 * Les seuils du tirage des questions, repris tels quels du prototype (terminologie-trainer.html,
 * l. 1942-1954), tous dans [0, 1].
 * - Un tirage choisit une question de module, quand les modules sont actifs : sous `schema` un
 *   schéma, sous `texte` un compte rendu, sous `exercice` un exercice de grammaire, sous `feuille`
 *   un élément d'une feuille. Les quatre seuils se cumulent : `schema` ≤ `texte` ≤ `exercice` ≤
 *   `feuille`.
 * - Un autre tirage choisit le reste : sous `mot` un mot du Wortbaukasten, sinon une carte, dans le
 *   sens direct sous `direct`, dans le sens inverse au-delà. Une carte inverse se tape quand le
 *   nombre tiré est supérieur ou égal à `aTaper` (H:1954, `r >= .72`).
 */
export interface TirageExamen {
  schema: number;
  texte: number;
  exercice: number;
  /**
   * Obligatoire dans `examen.yaml`, facultatif dans la forme servie (F1-D6) : le contenu mis en
   * cache par la version précédente n'en a pas. Absent, il vaut `exercice`, et aucune question de
   * feuille n'est tirée.
   */
  feuille?: number;
  mot: number;
  direct: number;
  aTaper: number;
}

/**
 * Les réglages de l'examen. Ce n'est pas un contenu à relire : le module n'a pas de statut et ne
 * compte jamais pour « à vérifier ».
 */
export interface ModuleExamen {
  type: 'examen';
  id: string;
  fichier: string;
  titre: string;
  /** Les nombres de questions proposés, strictement croissants. */
  tailles: number[];
  /** L'une des `tailles`. */
  tailleParDefaut: number;
  secondesParQuestion: number;
  minutesMinimum: number;
  /** La note, de 1 à 6, à partir de laquelle l'examen est réussi. */
  noteSuffisante: number;
  /** La part de réponses justes, dans ]0, 1], à partir de laquelle un chapitre est réussi. */
  seuilChapitre: number;
  /** La part de réponses justes, dans ]0, 1[, qui donne la note 4. Absente : 60 % (F2-D6). */
  seuilNote4?: number;
  tirage: TirageExamen;
}

export type Module =
  | ModuleCartes
  | ModuleMorphologie
  | ModuleSchema
  | ModuleTexteAnnote
  | ModuleExercices
  | ModuleFeuille
  | ModuleFeuilleAVenir
  | ModuleExamen;

/** Les réglages de la méthode des boîtes de Leitner. */
export interface ReglagesLeitner {
  /** Un nombre de jours par boîte, de 0 à 5 : six entiers croissants, le premier valant 0. */
  intervalles: number[];
  /** Le nombre de cartes neuves d'une séance, de 1 à 100. */
  nouvellesParSeance: number;
}

/** L'algorithme de répétition espacée d'un cours. */
export type AlgorithmeDeMemoire = 'leitner' | 'fsrs' | 'par-chapitre';

/**
 * Le choix de l'algorithme de mémoire, et la rétention visée (de 0,80 à 0,95, 0,90 par défaut).
 * `parametres` (les 21 poids de FSRS-6) et `examen` (une date) valent pour `fsrs` et `par-chapitre` ;
 * `chapitres` (des identifiants de modules de cartes) n'existe qu'avec `par-chapitre`.
 */
export interface ReglagesMemoire {
  algorithme: AlgorithmeDeMemoire;
  retention: number;
  parametres?: number[];
  examen?: string;
  chapitres?: string[];
}

/** Une étape du planning : une séance (date) ou une semaine, et les modules qu'elle ouvre. */
export interface EtapeDePlanning {
  /** Ce qui la nomme au journal (LG7-D1) ; toujours là dans un programme qui suit l'effort. */
  id?: string;
  titre: string;
  /** Le jour de l'étape, `AAAA-MM-JJ`. Exclusif avec `semaine`. */
  seance?: string;
  /** La semaine de l'étape, de 1 à 520, comptée depuis le premier événement du journal. Exclusif avec `seance`. */
  semaine?: number;
  genre: 'cours' | 'revision';
  modules: string[];
  /** Ce qu'on doit savoir faire à la fin de l'étape, à cocher (M26-D1). Absent : rien d'écrit. */
  objectifs?: Objectif[];
  /** Le palier de l'étape (M26-D3). Absent : le planning ne déclare pas de palier. */
  palier?: string;
}

/** Un objectif d'une étape, « Je sais… » : son identifiant garde sa coche si son texte change. */
export interface Objectif {
  id: string;
  texte: string;
}

/** L'examen d'entraînement d'un palier (M26-D4), daté comme les étapes de son planning. */
export interface ExamenDePalier {
  /** Le jour où il s'ouvre, `AAAA-MM-JJ`. Exclusif avec `semaine`. */
  date?: string;
  semaine?: number;
  /** Le nombre de questions. */
  taille: number;
  /** La part de bonnes réponses qui valide le palier, de 0,5 à 1. */
  barre: number;
}

/** Un palier : des étapes qui se suivent, avec un but, et parfois un examen (M26-D3). */
export interface Palier {
  id: string;
  titre: string;
  but: string;
  examen?: ExamenDePalier;
}

/** Les étapes d'un cours, dans l'ordre : toutes datées, ou toutes en semaines. */
export interface Planning {
  etapes: EtapeDePlanning[];
  /** Dans l'ordre des étapes. Absent : le programme est une seule liste. */
  paliers?: Palier[];
  /** Vrai : la personne peut décaler le programme (M26-D5). Absent ou faux : ses dates sont fixes. */
  decalage?: boolean;
  /** Vrai : une étape s'ouvre quand la précédente est faite (LG7-D1), et `decalage` ne joue plus. */
  effort?: boolean;
  /**
   * Le jour estimé où la dernière étape sera faite, dans un programme qui suit l'effort. Jamais écrit dans
   * un cours : `planningEnchaine` le calcule, et `copieDuPlanning` ne le recopie pas.
   */
  fin?: string;
}

/** Un manuel du cours : un identifiant du format, et son titre. */
export interface Manuel {
  id: string;
  titre: string;
}

/** Une langue qu'un cours peut apprendre (LG1-D1, LG2-D1) : la voix des sons sait les dire toutes. */
export type LangueApprise = 'de' | 'en' | 'fr';

export interface Cours {
  id: string;
  /** Le dossier du cours, à la racine du dossier de contenu. */
  dossier: string;
  titre: string;
  langue: string;
  /** La langue des rectos, dans un cours de langue (LG1-D1). Absente : le cours n'en est pas un. */
  langueApprise?: LangueApprise;
  typesDeCarte: Record<string, string>;
  leitner: ReglagesLeitner;
  /** Le choix de l'algorithme de mémoire. Absent : le cours n'en a pas écrit. */
  memoire?: ReglagesMemoire;
  /** Le planning des modules. Absent : le cours n'en a pas écrit. */
  planning?: Planning;
  /** Les manuels du cours, dans l'ordre écrit. Absent : le cours n'en nomme pas. */
  manuels?: Manuel[];
  /**
   * La pose des cartes : `ecrite` (la saisie du terme, cochée d'office) ou `retournee`. Absente :
   * `ecrite` (M5-D5).
   */
  poseDesCartes?: 'ecrite' | 'retournee';
  /** Le seuil des éléments rebelles (M6). Absent : `FAUTES_PAR_DEFAUT`. */
  rebelles?: { fautes: number };
  /**
   * La dérogation écrite dans `cours.yaml` qui autorise la diffusion à un groupe d'un cours « à
   * vérifier » (invariant 9). Absente : le cours n'en a pas.
   */
  derogationDiffusion?: { motif: string; date: string };
  /** À qui le cours s'adresse (N1-D3). Présent : le cours suit la règle de fermeture. */
  public?: string;
  /** Les termes que ce public connaît déjà : ils n'ont pas de carte (N1-D3). */
  acquis?: string[];
  /** Les clés des sons du cours (ADR-0017). Absentes : le cours n'en a pas. */
  sons?: ReadonlySet<string>;
  /** Dans l'ordre de `cours.yaml`. */
  modules: Module[];
}

/**
 * Une question qui demande deux notions de deux cours (ADR-0028). Le premier cours est son cours
 * d'attache : ses réponses entrent au journal de celui-là, et il ne change plus.
 */
export interface Pont extends Etat {
  id: string;
  cours: [attache: string, autre: string];
  /** La carte du premier cours, puis celle du second. */
  notions: [string, string];
  question: string;
  /** Ce qu'une réponse juste dit, à cocher. */
  points: string[];
  aide?: string;
}

export interface ResultatContenus {
  /** Utilisables seulement si `erreurs` est vide. */
  cours: Cours[];
  /** Ceux de `ponts.yaml`, dans son ordre ; absents si le contenu n'a pas ce fichier (ADR-0028). */
  ponts?: Pont[];
  erreurs: ErreurContenu[];
  /** Chaque identifiant du contenu et son lieu, au format `fichier:lieu`. */
  identifiants: Map<string, string>;
  /** Les valeurs de `notice.yaml` (S1-D7) ; absentes si le fichier manque ou n'est pas valide. */
  notice?: ValeursDeNotice;
}
