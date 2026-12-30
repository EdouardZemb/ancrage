import { lireLangueApprise } from '../cartes/phrases.js';
import {
  type IndexDesReponses,
  indexerReponses,
  type UniteDeCarte,
  unitesDeCartes,
} from '../cartes/unites.js';
import { idsDeFeuille } from '../contenu/feuille.js';
import type { Manuel } from '../contenu/modele.js';
import { planningDuCours } from '../seances/planning.js';
import { lireManuels, rangementDuChapitre } from './manuels.js';
import type { CoursServi, ModuleServi } from './servi.js';

/*
 * Le cours servi, préparé une fois pour les séances : les unités de cartes (`ITEMS`), l'index des
 * réponses acceptées (`ACCEPT`), les chapitres et les modules à un seul exemplaire. Rien n'y
 * change tant que le cours ne change pas, si bien que le client le calcule au chargement.
 */

/** Un module de cartes, tel que le prototype listait ses chapitres. */
export interface Chapitre {
  /** L'identifiant du module de cartes. */
  id: string;
  numero: number;
  titre: string;
  /** Le manuel du chapitre, s'il nomme un manuel lu (A2-D12). */
  manuel?: string;
  /** Son numéro dans ce manuel : présent avec `manuel`. */
  chapitre?: number;
  /** Sa Unit, si elle est lisible. */
  unit?: number;
}

/**
 * Les écrans d'un cours : l'aperçu est à `/cours/<id>`, chacun des autres à `/cours/<id>/<onglet>`
 * (décision 20) ; « Heute », la séance du jour, est à `/cours/<id>/heute` (M2-P1) ; « Lernplan »,
 * la vue des étapes du planning, à `/cours/<id>/planning` (M4, C-D2). `feuilles` montre toutes les
 * feuilles du cours (F1-D1).
 */
export type Onglet =
  | 'heute'
  | 'planning'
  | 'apercu'
  | 'cartes'
  | 'quiz'
  | 'mots'
  | 'schemas'
  | 'textes'
  | 'exercices'
  | 'feuilles'
  | 'examen'
  | 'progression'
  // Chercher un terme (M14-D1) : un écran avec son chemin, que la barre n'a pas (`ongletsDuCours`).
  | 'recherche';

export type ModuleServiDe<T extends ModuleServi['type']> = Extract<ModuleServi, { type: T }>;

export interface CoursPrepare {
  cours: CoursServi;
  unites: UniteDeCarte[];
  index: IndexDesReponses;
  /** Les manuels du cours, `[]` s'il n'en nomme pas ou si ce client ne les lit pas. */
  manuels: Manuel[];
  chapitres: Chapitre[];
  morphologie?: ModuleServiDe<'morphologie'>;
  schemas: ModuleServiDe<'schema'>[];
  /** Dans l'ordre du cours ; l'onglet porte le titre du premier. */
  textes: ModuleServiDe<'texte-annote'>[];
  exercices?: ModuleServiDe<'exercices'>;
  examen?: ModuleServiDe<'examen'>;
  /** De la plus récente à la plus ancienne : par `numero` décroissant. */
  feuilles: ModuleServiDe<'feuille'>[];
  /**
   * Les fiches à venir, sans réponse (lot F4), par `numero` décroissant. Seul « Arbeitsblätter » les
   * lit : l'aperçu, le Quiz et la Prüfung ne lisent que `feuilles` (F4-S9).
   */
  fichesAVenir: ModuleServiDe<'feuille-a-venir'>[];
  /** Toute unité qui peut recevoir une réponse dans le contenu actuel (décision 8). */
  unitesConnues: ReadonlySet<string>;
}

function modulesDe<T extends ModuleServi['type']>(cours: CoursServi, type: T): ModuleServiDe<T>[] {
  return cours.modules.filter((module): module is ModuleServiDe<T> => module.type === type);
}

/**
 * Prépare le cours pour les séances. Les unités qui reçoivent une réponse (`unitesConnues`) sont
 * celles de la décision 8 : les cartes dans chaque sens, les mots, les points des schémas, les
 * textes annotés entiers et les exercices, puis les éléments des feuilles (F1-D2). Les jetons et
 * les questions d'un texte n'y sont pas : ils ne produisent pas d'événement. Les tâches d'une
 * feuille non plus, ni les éléments d'une fiche à venir, qui ne reçoivent de réponse qu'une fois
 * corrigée (lot F4).
 *
 * Un cours a au plus un module `morphologie`, `exercices` ou `examen` (le chargeur le garantit) : le
 * premier est pris. Il a autant de schémas, de textes annotés et de feuilles qu'on veut.
 */
export function preparerCours(cours: CoursServi): CoursPrepare {
  const modulesDeCartes = modulesDe(cours, 'cartes');
  const unites = unitesDeCartes(modulesDeCartes, lireLangueApprise(cours.langueApprise));
  const manuels = lireManuels(cours.manuels);
  const [morphologie] = modulesDe(cours, 'morphologie');
  const schemas = modulesDe(cours, 'schema');
  const textes = modulesDe(cours, 'texte-annote');
  const [exercices] = modulesDe(cours, 'exercices');
  const [examen] = modulesDe(cours, 'examen');
  // `modulesDe` rend une liste neuve : la trier laisse le cours servi dans son ordre.
  const feuilles = modulesDe(cours, 'feuille').sort((a, b) => b.numero - a.numero);
  const fichesAVenir = modulesDe(cours, 'feuille-a-venir').sort((a, b) => b.numero - a.numero);

  const unitesConnues = new Set<string>([
    ...unites.map((unite) => unite.id),
    ...(morphologie?.mots.map((mot) => mot.id) ?? []),
    ...schemas.flatMap((schema) => schema.points.map((point) => point.id)),
    ...textes.flatMap((module) => module.textes.map((texte) => texte.id)),
    ...(exercices?.familles.flatMap((famille) => famille.exercices.map((e) => e.id)) ?? []),
    ...feuilles.flatMap((feuille) => idsDeFeuille(feuille)),
  ]);

  return {
    cours,
    unites,
    index: indexerReponses(unites),
    manuels,
    chapitres: modulesDeCartes.map((module) => ({
      id: module.id,
      numero: module.numero,
      titre: module.titre,
      ...rangementDuChapitre(module, manuels),
    })),
    morphologie,
    schemas,
    textes,
    exercices,
    examen,
    feuilles,
    fichesAVenir,
    unitesConnues,
  };
}

/**
 * Les onglets du cours, dans l'ordre du prototype (décision 19), « Heute » en tête (M2-P1) :
 * « Heute », l'aperçu et la progression toujours ; « Lernplan » juste après « Heute » quand le
 * cours a un planning que ce client lit (M4, C-D2) ; les cartes et le quiz s'il y a un module de
 * cartes, puis un onglet par type de module. Celui des feuilles, que le prototype n'avait pas,
 * vient entre les exercices et l'examen (F1-D1).
 */
export function ongletsDuCours(cours: CoursPrepare): Onglet[] {
  const onglets: Onglet[] = ['heute'];
  // Le Lernplan n'existe que si le cours a un planning que ce client lit (M4, C-D2).
  if (planningDuCours(cours.cours) !== undefined) onglets.push('planning');
  onglets.push('apercu');
  if (cours.chapitres.length > 0) onglets.push('cartes', 'quiz');
  if (cours.morphologie !== undefined) onglets.push('mots');
  if (cours.schemas.length > 0) onglets.push('schemas');
  if (cours.textes.length > 0) onglets.push('textes');
  if (cours.exercices !== undefined) onglets.push('exercices');
  if (cours.feuilles.length > 0 || cours.fichesAVenir.length > 0) onglets.push('feuilles');
  if (cours.examen !== undefined) onglets.push('examen');
  onglets.push('progression');
  return onglets;
}
