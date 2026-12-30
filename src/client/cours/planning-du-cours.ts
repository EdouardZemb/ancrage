import { useMemo } from 'preact/hooks';
import type { Planning } from '../../domaine/contenu/modele.js';
import { memoireDuCours } from '../../domaine/cours/servi.js';
import { planningDecale } from '../../domaine/seances/decalage.js';
import { joursDePreparation } from '../../domaine/seances/journee.js';
import {
  departDuPlanning,
  type GroupeDEtape,
  ouvertureDe,
  planningDuCours,
  rangementParEtape,
} from '../../domaine/seances/planning.js';
import type { PlanningDuJour } from '../../domaine/seances/semestre.js';
import { useCalculGarde } from './calcul-garde.js';
import { useCours } from './contexte-cours.js';
import { formater } from './textes-cours.js';

/**
 * Le planning lu du cours, son départ et l'examen de sa mémoire, que « Heute » et le Lernplan se
 * partagent. Le départ lit le premier événement du journal (rangé, M11 : sans le trier de
 * nouveau) ; il ne se refait que si le journal ou le jour change. Sans planning, le départ est
 * aujourd'hui. Ses dates sont celles de la personne, décalages compris (M26-D18) : qui les lit ici suit.
 */
export function usePlanningDuCours(): {
  planning: Planning | undefined;
  depart: string;
  examen: string | undefined;
} {
  const { cours, evenements, aujourdhui, decalages } = useCours();
  const duCours = useCalculGarde('planning/cours', () => planningDuCours(cours.cours), [cours]);
  const depart = useMemo(
    () => (duCours === undefined ? aujourdhui : departDuPlanning(evenements, aujourdhui)),
    [duCours, evenements, aujourdhui],
  );
  const planning = useCalculGarde(
    'planning/decale',
    () => duCours && planningDecale(duCours, depart, decalages),
    [duCours, depart, decalages],
  );
  const examen = useMemo(() => memoireDuCours(cours.cours)?.examen, [cours]);
  return { planning, depart, examen };
}

/** Le même, d'une seule pièce, comme le lisent les calculs du jour ; `undefined` sans planning. */
export function usePlanningLu(): PlanningDuJour | undefined {
  const { planning, depart, examen } = usePlanningDuCours();
  return useCalculGarde(
    'planning/lu',
    () => (planning === undefined ? undefined : { planning, depart, examen }),
    [planning, depart, examen],
  );
}

/**
 * Le jour où le programme commence, tant qu'aucune étape n'est ouverte ; `undefined` ensuite, ou sans
 * planning. Des dates `AAAA-MM-JJ` se classent comme des chaînes.
 */
export function debutAVenir(
  lu: PlanningDuJour | undefined,
  aujourdhui: string,
): string | undefined {
  const [premiere] = (lu?.planning.etapes ?? [])
    .map((etape) => ouvertureDe(etape, lu?.depart ?? aujourdhui))
    .sort();
  return premiere !== undefined && premiere > aujourdhui ? premiere : undefined;
}

/**
 * L'examen est demain ou aujourd'hui, là où une part se garde (`joursDePreparation`) : ce qu'une
 * journée laisse peut attendre, et rien ne se promet pour les jours suivants (M25-D10).
 */
export function useLeRestePeutAttendre(): boolean {
  const { aujourdhui } = useCours();
  const jours = joursDePreparation(usePlanningLu(), aujourdhui);
  return jours !== undefined && jours <= 1;
}

/** Ce que deviennent les `reste` éléments qu'une portion laisse. */
export function usePhraseDuReste(reste: number): string {
  const { t } = useCours();
  const texte = useLeRestePeutAttendre() ? t.heute_portion_rest_warten : t.heute_portion_rest;
  return formater(texte, { n: reste });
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
