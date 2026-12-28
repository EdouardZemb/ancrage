import { useMemo } from 'preact/hooks';
import type { Planning } from '../../domaine/contenu/modele.js';
import { memoireDuCours } from '../../domaine/cours/servi.js';
import {
  departDuPlanning,
  type GroupeDEtape,
  planningDuCours,
  rangementParEtape,
} from '../../domaine/seances/planning.js';
import type { PlanningDuJour } from '../../domaine/seances/semestre.js';
import { useCours } from './contexte-cours.js';

/**
 * Le planning lu du cours, son départ et l'examen de sa mémoire, que « Heute » et le Lernplan se
 * partagent. Le départ lit le premier événement du journal (rangé, M11 : sans le trier de
 * nouveau) ; il ne se refait que si le journal ou le jour change. Sans planning, le départ est
 * aujourd'hui.
 */
export function usePlanningDuCours(): {
  planning: Planning | undefined;
  depart: string;
  examen: string | undefined;
} {
  const { cours, evenements, aujourdhui } = useCours();
  const planning = useMemo(() => planningDuCours(cours.cours), [cours]);
  const depart = useMemo(
    () => (planning === undefined ? aujourdhui : departDuPlanning(evenements, aujourdhui)),
    [planning, evenements, aujourdhui],
  );
  const examen = useMemo(() => memoireDuCours(cours.cours)?.examen, [cours]);
  return { planning, depart, examen };
}

/** Le même, d'une seule pièce, comme le lisent les calculs du jour ; `undefined` sans planning. */
export function usePlanningLu(): PlanningDuJour | undefined {
  const { planning, depart, examen } = usePlanningDuCours();
  return useMemo(
    () => (planning === undefined ? undefined : { planning, depart, examen }),
    [planning, depart, examen],
  );
}

/**
 * Une liste du cours (ses chapitres, ses schémas) rangée par étape du planning, ou `undefined` quand
 * aucune étape ne cite un de ses éléments : la liste garde alors son rangement d'avant (U1, partie D).
 */
export function useParEtape<T extends { id: string }>(
  elements: readonly T[],
): GroupeDEtape<T>[] | undefined {
  const { aujourdhui } = useCours();
  const { planning, depart } = usePlanningDuCours();
  return useMemo(
    () => rangementParEtape(planning, depart, aujourdhui, elements),
    [planning, depart, aujourdhui, elements],
  );
}
