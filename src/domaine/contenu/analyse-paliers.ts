import { type Analyse, noterIdentifiant, signaler } from './analyse-commun.js';
import type { Module, Planning } from './modele.js';

/*
 * Les contrôles croisés des paliers et des objectifs d'un planning (M26-D2 à M26-D4). Les règles d'une
 * valeur seule (un texte non vide, une taille, une barre) sont dans `schemas.ts`.
 */

const MESSAGE_ORDRE =
  "Les étapes d'un palier se suivent, et les paliers sont dans l'ordre des étapes.";

/** Relève l'identifiant de chaque étape, de chaque objectif et de chaque palier, qui vont dans `ids.lock`. */
export function noterLesPaliers(
  analyse: Analyse,
  fichierCours: string,
  planning: Planning | undefined,
): void {
  planning?.etapes.forEach((etape, rang) => {
    if (etape.id !== undefined) {
      noterIdentifiant(analyse, etape.id, fichierCours, `planning.etapes[${rang}].id`);
    }
    etape.objectifs?.forEach(({ id }, place) => {
      const lieu = `planning.etapes[${rang}].objectifs[${place}].id`;
      noterIdentifiant(analyse, id, fichierCours, lieu);
    });
  });
  planning?.paliers?.forEach(({ id }, rang) => {
    noterIdentifiant(analyse, id, fichierCours, `planning.paliers[${rang}].id`);
  });
}

/** Le palier de chaque étape, puis chaque palier et son examen. */
export function controlerLesPaliers(
  analyse: Analyse,
  fichierCours: string,
  planning: Planning | undefined,
  modules: readonly Module[],
  /** Un module cité n'existe pas : c'est déjà dit, et l'examen du cours peut être celui-là. */
  introuvable: boolean,
): void {
  if (planning === undefined) return;
  const { etapes, paliers = [] } = planning;
  const dire = (lieu: string, message: string): void =>
    signaler(analyse, fichierCours, `planning.${lieu}`, message);

  let courant = 0;
  etapes.forEach(({ palier }, rang) => {
    const lieu = `etapes[${rang}].palier`;
    if (palier === undefined) {
      if (paliers.length > 0) dire(lieu, 'Champ obligatoire absent : le planning a des paliers.');
      return;
    }
    const place = paliers.findIndex(({ id }) => id === palier);
    if (place === -1) dire(lieu, 'Cet identifiant ne désigne aucun palier de ce planning.');
    else if (place < courant) dire(lieu, MESSAGE_ORDRE);
    else courant = place;
  });

  // Stryker disable next-line MethodExpression: un planning qui mêle dates et semaines est déjà refusé.
  const relatif = etapes.some(({ semaine }) => semaine !== undefined);
  const aUnExamen = introuvable || modules.some(({ type }) => type === 'examen');
  /** L'examen de palier d'avant : une date, ou une semaine. `''` : aucun, il est avant tout. */
  let avant: string | number = '';
  paliers.forEach(({ id, examen }, rang) => {
    const siennes = etapes.filter(({ palier }) => palier === id);
    if (siennes.length === 0) dire(`paliers[${rang}]`, "Aucune étape n'est dans ce palier.");
    if (examen === undefined) return;
    const lieu = `paliers[${rang}].examen`;
    if (!aUnExamen) dire(lieu, "Le cours n'a pas de module « examen », dont il prend le tirage.");
    if ((examen.semaine !== undefined) !== relatif) {
      dire(lieu, 'Un examen de palier a la forme des étapes : daté comme elles, ou en semaines.');
      return;
    }
    const cle = relatif ? 'semaine' : 'date';
    const jour = examen.semaine ?? examen.date;
    const derniere = siennes.at(-1);
    const ouverture = derniere?.semaine ?? derniere?.seance ?? '';
    // Stryker disable next-line ConditionalExpression: `schemas.ts` refuse un examen sans jour.
    if (jour === undefined) return;
    if (jour < ouverture) {
      dire(`${lieu}.${cle}`, "L'examen précède la dernière étape de son palier.");
    }
    if (jour <= avant) {
      dire(`${lieu}.${cle}`, "L'examen vient après celui du palier d'avant.");
    }
    avant = jour;
  });
}
