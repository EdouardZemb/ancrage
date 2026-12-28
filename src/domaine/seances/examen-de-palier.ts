import type { ExamenDePalier, Palier, Planning } from '../contenu/modele.js';
import type { CoursPrepare } from '../cours/prepare.js';
import { type Hasard, melanger } from '../hasard.js';
import type { Evenement } from '../journal/evenement.js';
import { ajouterJours } from '../journal/temps.js';
import type { EtatUnite } from '../progression/etat.js';
import { examensRelus } from '../progression/fautes-d-examen.js';
import {
  avecContextes,
  dureeDeLExamen,
  type Examen,
  type QuestionExamen,
  reglagesDeLExamen,
  tirerDesQuestions,
} from './examen.js';
import { elementsTirables, GENRES_TIRABLES, idDeLElement } from './feuilles.js';
import { paliersValides } from './paliers.js';
import { jourDOuverture } from './planning.js';
import { modulesDesPosables } from './semestre.js';

/*
 * L'examen d'un palier (M26-D13 à M26-D16) : ses questions, son verdict, ce qu'il reste à revoir, et
 * ce que « Heute » en dit. Il se compose des mêmes questions que l'examen libre (`examen.ts`).
 */

/** Le nombre de jours où « Heute » annonce un examen de palier avant qu'il s'ouvre. */
const JOURS_D_ANNONCE = 7;

/** Le nombre de chapitres à revoir, au plus. */
const A_REVOIR_MAX = 3;

/** Un palier qui a un examen. */
export type PalierAExamen = Palier & { examen: ExamenDePalier };

/** Les paliers à examen, dans l'ordre du programme. */
export function paliersAExamen(planning: Planning): PalierAExamen[] {
  return (planning.paliers ?? []).filter(
    (palier): palier is PalierAExamen => palier.examen !== undefined,
  );
}

/** Le jour où l'examen d'un palier s'ouvre : sa date, ou sa semaine depuis le départ. */
export function ouvertureDeLExamen({ examen }: PalierAExamen, depart: string): string {
  return jourDOuverture(examen.date, examen.semaine, depart);
}

/** Le cours, réduit aux modules que ces étapes citent : ce qu'aucune ne cite n'y est pas. */
function coursDesModules(cours: CoursPrepare, modules: ReadonlySet<string>): CoursPrepare {
  const cite = ({ id }: { id: string }): boolean => modules.has(id);
  const seul = <M extends { id: string }>(module: M | undefined): M | undefined =>
    module !== undefined && cite(module) ? module : undefined;
  return {
    ...cours,
    chapitres: cours.chapitres.filter(cite),
    schemas: cours.schemas.filter(cite),
    feuilles: cours.feuilles.filter(cite),
    textes: seul(cours.textes),
    exercices: seul(cours.exercices),
    morphologie: seul(cours.morphologie),
  };
}

/**
 * L'examen d'un palier, tiré en deux temps (M26-D13) : la moitié de ses questions, arrondie
 * au-dessus, dans les modules de ses étapes ; le reste dans les siens et ceux des paliers d'avant. Si
 * la matière du palier manque, le second temps complète ; si tout manque, l'examen est plus court. Les
 * modules y sont toujours mêlés, et le chrono court. L'appelant retire de `cours` les fiches pas encore
 * rendues.
 *
 * @throws RangeError si le cours n'a pas de module `examen`.
 */
export function composerExamenDePalier(
  cours: CoursPrepare,
  etats: ReadonlyMap<string, EtatUnite>,
  planning: Planning,
  palier: PalierAExamen,
  hasard: Hasard,
): Examen {
  const reglages = reglagesDeLExamen(cours);
  const ordre = (planning.paliers ?? []).map(({ id }) => id);
  const admis = new Set(ordre.slice(0, ordre.indexOf(palier.id) + 1));
  const modulesDe = (retenu: (id: string) => boolean): ReadonlySet<string> =>
    new Set(
      planning.etapes.flatMap((etape) =>
        etape.palier !== undefined && retenu(etape.palier) ? etape.modules : [],
      ),
    );
  const duPalier = coursDesModules(
    cours,
    modulesDe((id) => id === palier.id),
  );
  const deTous = coursDesModules(
    cours,
    modulesDe((id) => admis.has(id)),
  );
  const chapitres = deTous.chapitres.map(({ id }) => id);
  const propositions = cours.unites.filter(({ module }) => chapitres.includes(module));

  const { taille } = palier.examen;
  const vues = new Set<string>();
  const questions: QuestionExamen[] = [];
  const tirer = (reduit: CoursPrepare, jusqua: number): void =>
    tirerDesQuestions(
      {
        cours: reduit,
        chapitres: reduit.chapitres.map(({ id }) => id),
        mots: reduit.morphologie?.mots ?? [],
        avecModules: true,
        taille: jusqua,
        propositions,
        sansCarte: true,
      },
      reglages.tirage,
      etats,
      vues,
      questions,
      hasard,
    );
  tirer(duPalier, Math.ceil(taille / 2));
  tirer(deTous, taille);
  return {
    questions: avecContextes(melanger(questions, hasard)),
    chapitres,
    minutes: dureeDeLExamen(reglages, questions.length),
    chrono: true,
    palier: palier.id,
  };
}

/**
 * Les modules à revoir après un examen : ceux des unités manquées, les plus manqués d'abord, trois au
 * plus (M26-D15). Ils comprennent les phrases à trou et les mots à corriger d'une fiche, que
 * `modulesDesPosables` ne connaît pas. Une unité que le cours n'a plus ne compte pas.
 */
export function modulesARevoir(cours: CoursPrepare, manquees: readonly string[]): string[] {
  const modules = new Map(modulesDesPosables(cours));
  for (const { feuille, element } of elementsTirables(cours.feuilles, GENRES_TIRABLES)) {
    modules.set(idDeLElement(element), feuille.id);
  }
  const comptes = new Map<string, number>();
  for (const unite of manquees) {
    const module = modules.get(unite);
    if (module !== undefined) comptes.set(module, (comptes.get(module) ?? 0) + 1);
  }
  return [...comptes]
    .sort(([, a], [, b]) => b - a)
    .slice(0, A_REVOIR_MAX)
    .map(([module]) => module);
}

/** Où en est l'examen d'un palier. */
export interface EtatDExamenDePalier {
  palier: PalierAExamen;
  /** Le jour où il s'ouvre ; il ne ferme pas. */
  ouverture: string;
  ouvert: boolean;
  /** Validé, à repasser, ou jamais passé (M26-D14). */
  verdict: 'valide' | 'a-repasser' | undefined;
  /** Les modules manqués au dernier passage, tant qu'il n'est pas validé. */
  aRevoir: string[];
}

/** Où en est l'examen de chaque palier, dans l'ordre du programme. */
export function etatsDesExamens(
  cours: CoursPrepare,
  planning: Planning,
  depart: string,
  evenements: readonly Evenement[],
  aujourdhui: string,
): EtatDExamenDePalier[] {
  const paliers = paliersAExamen(planning);
  if (paliers.length === 0) return [];
  const valides = paliersValides(planning, evenements);
  const passages = examensRelus(evenements);
  return paliers.map((palier) => {
    const ouverture = ouvertureDeLExamen(palier, depart);
    const dernier = passages.findLast(({ resultat }) => resultat.palier === palier.id);
    const valide = valides.has(palier.id);
    return {
      palier,
      ouverture,
      ouvert: ouverture <= aujourdhui,
      verdict: valide ? 'valide' : dernier === undefined ? undefined : 'a-repasser',
      aRevoir: valide || dernier === undefined ? [] : modulesARevoir(cours, dernier.manquees),
    };
  });
}

/** Ce que « Heute » dit des examens de palier (M26-D16). */
export interface ExamensDuJour {
  /** Le premier examen qui s'ouvre dans les sept jours. */
  annonce?: { palier: PalierAExamen; ouverture: string };
  /** L'examen ouvert du palier le plus avancé, tant qu'il n'est pas validé. */
  offre?: PalierAExamen;
}

export function examensDuJour(
  planning: Planning,
  depart: string,
  valides: ReadonlySet<string>,
  aujourdhui: string,
): ExamensDuJour {
  const examens = paliersAExamen(planning).map((palier) => ({
    palier,
    ouverture: ouvertureDeLExamen(palier, depart),
  }));
  const ouvert = examens.findLast(({ ouverture }) => ouverture <= aujourdhui)?.palier;
  const limite = ajouterJours(aujourdhui, JOURS_D_ANNONCE);
  const annonce = examens.find(({ ouverture }) => ouverture > aujourdhui && ouverture <= limite);
  return {
    ...(annonce === undefined ? {} : { annonce }),
    ...(ouvert === undefined || valides.has(ouvert.id) ? {} : { offre: ouvert }),
  };
}
