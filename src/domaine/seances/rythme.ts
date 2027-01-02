import type { Sens } from '../cartes/unites.js';
import type { Planning } from '../contenu/modele.js';
import { AUCUN_JOUR_LIBRE, type JoursLibres } from '../journal/absences.js';
import { ajouterJours, joursEntre } from '../journal/temps.js';
import { modulesFermes, ouvertureDe } from './planning.js';

/*
 * Le rythme des cartes neuves d'un cours qui a un planning (M4, B-D2 à B-D6) : « Heute » les tire
 * des modules ouverts, l'étape la plus récente d'abord (M13-D1), à raison de ce qui est ouvert
 * réparti sur les jours qui restent avant l'horizon. Ce que la personne en reçoit, selon son but et
 * son temps, est dans `neuves.ts`. Le domaine ne lit ni l'horloge ni le hasard : le jour est un paramètre.
 */

/** L'horizon après la dernière ouverture : le pas d'un planning relatif (B-D4). */
export const JOURS_APRES_LA_DERNIERE_ETAPE = 7;

/**
 * Les unités des modules ouverts, dans l'ordre où « Heute » tire ses cartes neuves (M13-D1, qui
 * remplace l'ordre de B-D2) : les modules des étapes ouvertes, de la plus récente à la plus
 * ancienne et dans l'ordre où chacune les cite, puis ceux qu'aucune étape ne nomme, dans l'ordre du
 * cours. Ce que la classe étudie passe ainsi avant le retard. Dans un module, les unités directes
 * dans l'ordre du cours, puis ses inverses. Un module que seules des étapes fermées citent n'y est
 * pas.
 */
export function unitesDuPlanning<U extends { module: string; sens: Sens }>(
  planning: Planning,
  depart: string,
  aujourdhui: string,
  unites: readonly U[],
): U[] {
  const fermes = modulesFermes(planning, depart, aujourdhui);
  const rang = new Map<string, number>();
  // La plus récente d'abord ; le même jour, la dernière du planning, celle qu'`etapeEnCours` rend.
  const ouvertes = planning.etapes
    .map((etape) => ({ modules: etape.modules, ouverture: ouvertureDe(etape, depart) }))
    .filter(({ ouverture }) => ouverture <= aujourdhui)
    .reverse()
    .sort((a, b) => joursEntre(a.ouverture, b.ouverture));
  for (const { modules } of ouvertes) {
    for (const module of modules) {
      if (!rang.has(module)) rang.set(module, rang.size);
    }
  }
  for (const { module } of unites) {
    // Un module cité seulement par des étapes fermées prend ici un rang, mais `fermes` l'écarte.
    if (!rang.has(module)) rang.set(module, rang.size);
  }
  const rangDe = (unite: U): number =>
    (rang.get(unite.module) ?? 0) * 2 + (unite.sens === 'inverse' ? 1 : 0);
  // Le tri est stable : à rang égal, l'ordre du cours tient.
  return unites.filter(({ module }) => !fermes.has(module)).sort((a, b) => rangDe(a) - rangDe(b));
}

/** Les ouvertures du planning, dans l'ordre des jours : des `AAAA-MM-JJ` se classent comme des chaînes. */
const ouverturesDe = (planning: Planning, depart: string): string[] =>
  planning.etapes.map((etape) => ouvertureDe(etape, depart)).sort();

/** La première ouverture strictement après `aujourdhui` ; `undefined` quand plus rien ne s'ouvre. */
export function ouvertureSuivante(
  planning: Planning,
  depart: string,
  aujourdhui: string,
): string | undefined {
  return ouverturesDe(planning, depart).find((ouverture) => ouverture > aujourdhui);
}

/**
 * Le jour avant lequel tout ce qui est ouvert devrait être vu (B-D4) : la première ouverture,
 * strictement après aujourd'hui ; sinon la dernière plus `JOURS_APRES_LA_DERNIERE_ETAPE` ; puis,
 * s'il tombe après aujourd'hui et avant ce jour, l'examen.
 */
export function horizonDuRythme(
  planning: Planning,
  depart: string,
  aujourdhui: string,
  examen: string | undefined,
): string {
  const ouvertures = ouverturesDe(planning, depart);
  const suivante = ouvertureSuivante(planning, depart, aujourdhui);
  const derniere = ouvertures[ouvertures.length - 1] ?? aujourdhui;
  // Un programme qui suit l'effort dit quand sa dernière étape sera faite (LG7-D6).
  const horizon = suivante ?? planning.fin ?? ajouterJours(derniere, JOURS_APRES_LA_DERNIERE_ETAPE);
  // Sans examen, l'horizon ne se borne qu'à lui-même.
  const borne = examen ?? horizon;
  const compte =
    borne > aujourdhui &&
    // Stryker disable next-line EqualityOperator: seul `<=` est équivalent, un examen au jour de l'horizon rend ce même jour. `>=` est tué par `horizon_l_examen_avant_la_prochaine_ouverture`
    borne < horizon;
  return compte ? borne : horizon;
}

/**
 * ⌈neuvesAuMatin / J⌉, `J` d'au moins un jour (B-D3) : les jours d'aujourd'hui, compris, à l'horizon,
 * exclu, sans les jours libres ni ceux d'une pause (M24-D5).
 */
export function rythmeDuJour(
  neuvesAuMatin: number,
  aujourdhui: string,
  horizon: string,
  libre: JoursLibres = AUCUN_JOUR_LIBRE,
): number {
  let jours = 0;
  for (let jour = aujourdhui; jour < horizon; jour = ajouterJours(jour, 1)) {
    if (!libre(jour)) jours++;
  }
  return Math.ceil(neuvesAuMatin / Math.max(1, jours));
}
