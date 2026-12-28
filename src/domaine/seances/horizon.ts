import type { UniteDeCarte } from '../cartes/unites.js';
import type { Evenement } from '../journal/evenement.js';
import { jourDe } from '../journal/temps.js';
import { type EtatUnite, etatDe, journalDesRevisions } from '../progression/etat.js';
import { BOITE_SOLIDE } from '../progression/niveaux.js';
import { notionsEmployees } from './descente.js';

/*
 * L'horizon (lot N4) : à la fin d'une séance, une notion solide propose ses voisines jamais vues. Tout
 * se dérive des liens `emploie` et du journal ; rien n'est gardé (N4-D10). Ni horloge ni hasard ici.
 */

/** Les notions proposées à la fin d'une séance, au plus (N4-D3). */
export const PROPOSITIONS_PAR_ECRAN = 3;

/** Une notion jamais vue, et la notion solide dont elle vient. */
export interface Proposition {
  notion: UniteDeCarte;
  depuis: UniteDeCarte;
}

/**
 * Les notions d'où l'on part (N4-D1), dans l'ordre du cours : celles dont le sens direct a reçu le
 * `jour` une réponse, la dernière juste, et que la mémoire tient au moins huit jours.
 */
export function pointsDeDepart(
  unites: readonly UniteDeCarte[],
  etats: ReadonlyMap<string, EtatUnite>,
  evenements: readonly Evenement[],
  jour: string,
): UniteDeCarte[] {
  const dernieres = new Map<string, boolean>();
  for (const evenement of journalDesRevisions(evenements)) {
    if (evenement.type === 'reponse' && jourDe(evenement.repondu_a) === jour) {
      dernieres.set(evenement.unite, evenement.resultat.juste);
    }
  }
  return unites.filter(
    ({ id, sens }) =>
      sens === 'direct' && dernieres.get(id) === true && etatDe(etats, id).boite >= BOITE_SOLIDE,
  );
}

/** Les cartes dont un sens au moins a été répondu. */
function cartesVues(
  unites: readonly UniteDeCarte[],
  etats: ReadonlyMap<string, EtatUnite>,
): ReadonlySet<string> {
  return new Set(unites.filter(({ id }) => etatDe(etats, id).boite > 0).map(({ carte }) => carte));
}

/**
 * Les `elements` dont toutes les notions employées ont été vues, dans un sens au moins, puis les autres
 * (N4-D8). Chaque groupe garde l'ordre reçu, et rien ne sort : sans aucun lien, la liste ne bouge pas.
 */
export function lesPretesDAbord<T extends { unite: UniteDeCarte }>(
  elements: readonly T[],
  unites: readonly UniteDeCarte[],
  etats: ReadonlyMap<string, EtatUnite>,
): T[] {
  const vues = cartesVues(unites, etats);
  const pretes: T[] = [];
  const autres: T[] = [];
  for (const element of elements) {
    const liensVus = notionsEmployees(element.unite, unites).every(({ carte }) => vues.has(carte));
    (liensVus ? pretes : autres).push(element);
  }
  return [...pretes, ...autres];
}

/**
 * Les notions à proposer (N4-D2, N4-D3), `place` au plus et jamais plus de trois : les voisines des
 * `departs`, celles qu'ils emploient ou qui les emploient, dont aucun sens n'a été répondu. D'abord
 * les `montrees` à l'écran d'avant, à leur place : apprendre l'une n'en chasse aucune autre. Puis celles
 * dont toutes les notions employées ont été vues, puis celles que le plus de départs touchent, puis
 * l'ordre du cours. Une notion des `exclues` n'est pas proposée.
 */
export function propositions(
  departs: readonly UniteDeCarte[],
  unites: readonly UniteDeCarte[],
  etats: ReadonlyMap<string, EtatUnite>,
  exclues: ReadonlySet<string>,
  place: number,
  montrees: readonly string[],
): Proposition[] {
  const vues = cartesVues(unites, etats);
  // Une seule lecture par départ : elle parcourt toutes les unités.
  const lies = departs.map((depart) => ({ depart, employees: notionsEmployees(depart, unites) }));
  return unites
    .filter(({ id, sens, carte }) => sens === 'direct' && !vues.has(carte) && !exclues.has(id))
    .flatMap((notion) => {
      const employees = notionsEmployees(notion, unites);
      const touchees = lies.filter(
        (lie) => employees.includes(lie.depart) || lie.employees.includes(notion),
      );
      const [premiere] = touchees;
      if (premiere === undefined) return [];
      const prete = employees.every(({ carte }) => vues.has(carte));
      const rang = montrees.indexOf(notion.id);
      return [
        {
          notion,
          depuis: premiere.depart,
          rang: rang < 0 ? montrees.length : rang,
          prete,
          liens: touchees.length,
        },
      ];
    })
    .sort((a, b) => a.rang - b.rang || Number(b.prete) - Number(a.prete) || b.liens - a.liens)
    .slice(0, Math.max(0, Math.min(place, PROPOSITIONS_PAR_ECRAN)))
    .map(({ notion, depuis }) => ({ notion, depuis }));
}
