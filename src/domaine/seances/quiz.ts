import { ditLaMemeChose } from '../cartes/gloses.js';
import { formesComparees } from '../cartes/phrases.js';
import {
  estTiree,
  estUneQuestion,
  type IndexDesReponses,
  reponsesAcceptees,
  type UniteDeCarte,
  unitesHorsSerie,
} from '../cartes/unites.js';
import { type Hasard, melanger, tirerPondere, uniquesPar } from '../hasard.js';
import { enTexte } from '../musique/extrait.js';
import { type EtatUnite, etatDe } from '../progression/etat.js';
import { formesDeLaReponse, proximite, seRecouvrent } from './proximite.js';

/*
 * Le quiz à choix multiple, repris du prototype (H:1821-1859). Le lot F2 en change le tirage des
 * mauvaises réponses, que la Prüfung et le pré-test partagent.
 */

/** La boîte à partir de laquelle une unité est sue : elle sort moins souvent. */
const BOITE_SUE = 4;

/** Le poids d'une unité dans le quiz : 1 si elle est sue (boîte 4 et plus), 3 sinon. */
export function poidsDeQuiz(etat: EtatUnite): number {
  return etat.boite >= BOITE_SUE ? 1 : 3;
}

/** Une question a trois mauvaises réponses au plus. */
const MAUVAISES_REPONSES = 3;

/**
 * Les mauvaises réponses se tirent parmi autant d'unités proches (F2-D4) : le double de ce qu'il en
 * faut, pour que la même question ne montre pas toujours les mêmes.
 */
const PROCHES = 6;

/** Les distracteurs écrits d'une unité, lus sans rigueur (F2-D5) : une valeur illisible n'en est pas. */
function distracteursEcrits(unite: UniteDeCarte): string[] {
  const ecrits: unknown = unite.distracteurs;
  if (!Array.isArray(ecrits)) return [];
  return ecrits.filter((x): x is string => typeof x === 'string' && x.trim() !== '');
}

/** Les réponses des unités les plus proches de `unite`, dans un ordre tiré au hasard. */
function reponsesProches(
  unite: UniteDeCarte,
  candidates: readonly UniteDeCarte[],
  hasard: Hasard,
): string[] {
  // Le tri est stable : à ressemblance égale, le mélange décide.
  const rangees = melanger(candidates, hasard)
    .map((x) => ({ reponse: x.reponse, proximite: proximite(unite, x) }))
    .sort((a, b) => b.proximite - a.proximite);
  const proches = uniquesPar(rangees, (x) => x.reponse).slice(0, PROCHES);
  return melanger(proches, hasard).map((x) => x.reponse);
}

/**
 * `mcOptions` : la bonne réponse et jusqu'à trois autres, mélangées. Le prototype tirait les autres
 * au hasard ; elles ressemblent maintenant à la question ou à la bonne réponse (lot F2).
 *
 * Dans l'ordre, sans répéter un texte (F2-D4) : les distracteurs écrits de la carte ; la carte avec
 * laquelle elle se confond ; des unités du même sens parmi les plus proches, du même type de carte
 * d'abord. On écarte ce que la question accepte, et toute unité qui partage un terme ou une
 * définition avec elle, qui serait juste (F2-D2) : quand il en reste trop peu dans `pool`, il y a
 * moins de quatre options. S'il ne restait que la bonne réponse, la règle du prototype revient, qui
 * n'écarte que ce que la question accepte.
 */
export function optionsQcm(
  unite: UniteDeCarte,
  pool: readonly UniteDeCarte[],
  index: IndexDesReponses,
  hasard: Hasard,
): string[] {
  // Une inverse à portées n'a pour options que ses propres extraits (MU1-D15).
  if (unite.portees !== undefined) {
    return melanger(unite.portees.map(enTexte), hasard);
  }
  // Seule une inverse écarte les réponses que sa question accepte (`acc` du prototype).
  const acceptees: ReadonlySet<string> =
    unite.sens === 'inverse' ? reponsesAcceptees(unite, index) : new Set();
  const possibles = pool.filter(
    (x) =>
      x.sens === unite.sens &&
      // La notation d'un extrait n'est la mauvaise réponse d'aucune autre carte.
      x.portees === undefined &&
      // Le verso d'une carte tirée dit un but, pas une réponse (MU2-D8).
      !estTiree(x) &&
      x.reponse !== unite.reponse &&
      !formesDeLaReponse(x).some((forme) => acceptees.has(forme)),
  );
  const distinctes = possibles.filter((x) => !seRecouvrent(unite, x));
  const fausseEcrite = (x: string): boolean =>
    unite.sens === 'inverse'
      ? !formesComparees(x, unite.langueApprise).some((forme) => acceptees.has(forme))
      : !ditLaMemeChose(x, unite.reponse, estUneQuestion(unite.type), unite.langueApprise);
  const ecrites = distracteursEcrits(unite).filter(fausseEcrite);
  // Tout écarter laisserait la seule bonne réponse : on garde alors la règle du prototype.
  const candidates = distinctes.length + ecrites.length > 0 ? distinctes : possibles;
  const confondue = (x: UniteDeCarte): boolean =>
    x.carte === unite.confonduAvec || x.confonduAvec === unite.carte;
  const memeType = (x: UniteDeCarte): boolean => x.type === unite.type;
  const fausses = [
    ...melanger(ecrites, hasard),
    ...candidates.filter(confondue).map((x) => x.reponse),
    ...reponsesProches(unite, candidates.filter(memeType), hasard),
  ];
  const retenues = () => uniquesPar(fausses, (x) => x).slice(0, MAUVAISES_REPONSES);
  // Les autres types ne se comparent que s'il en manque : un examen tire dans tout un cours.
  // Stryker disable next-line ConditionalExpression,EqualityOperator: seuls `true` et `<=` sont équivalents, ce qu'on ajoute aux trois premières n'est pas retenu. `false` et `>=` sont tués par `options_qcm_complete_avec_les_autres_types_quand_le_type_manque`
  if (retenues().length < MAUVAISES_REPONSES) {
    const autresTypes = candidates.filter((x) => !memeType(x));
    fausses.push(...reponsesProches(unite, autresTypes, hasard));
  }
  return melanger([unite.reponse, ...retenues()], hasard);
}

/**
 * `newQuestion` : une unité de `pool`, trois fois plus souvent si elle n'est pas encore sue
 * (boîte inférieure à 4) que si elle l'est, avec ses options tirées de `poolOptions` (le chapitre,
 * tous sens confondus).
 *
 * @throws RangeError si `pool` est vide.
 */
export function questionDeQuiz(
  pool: readonly UniteDeCarte[],
  etats: ReadonlyMap<string, EtatUnite>,
  index: IndexDesReponses,
  poolOptions: readonly UniteDeCarte[],
  hasard: Hasard,
): { unite: UniteDeCarte; options: string[] } {
  // Une carte tirée ne se pose qu'en série (MU2-D8).
  const posables = unitesHorsSerie(pool);
  const unite = tirerPondere(posables, (x) => poidsDeQuiz(etatDe(etats, x.id)), hasard);
  return { unite, options: optionsQcm(unite, poolOptions, index, hasard) };
}
