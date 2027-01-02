/*
 * Les éléments rebelles d'un cours, dérivés du journal (M6, T2-D2, invariant 5). Les fautes de chaque
 * unité viennent de la copie tenue (`etatTenu`, M11) : elles ne sont pas refaites ici. `useProgression`
 * les range avec les posables du cours, qui ne se refont qu'avec lui, et le contexte du cours les
 * donne à tout l'écran ; le contexte factice des tests fait de même.
 */

import { estTiree } from '../../domaine/cartes/unites.js';
import type { CoursPrepare } from '../../domaine/cours/prepare.js';
import { seuilDesRebelles } from '../../domaine/cours/servi.js';
import type { Evenement } from '../../domaine/journal/evenement.js';
import {
  type EtatDeRebelle,
  reponduesLe,
  unitesRebelles,
} from '../../domaine/progression/rebelles.js';
import { ecoutees, reponsesDuJour } from '../../domaine/seances/ailleurs.js';
import type { Posable } from '../../domaine/seances/heute.js';

export interface RebellesDuCours {
  /** Les fautes de chaque unité du journal, sans seuil. */
  fautes: ReadonlyMap<string, EtatDeRebelle>;
  /** Les posables du cours qui ont atteint le seuil du cours. */
  rebelles: ReadonlySet<string>;
  /**
   * Ce que « Heute » ne pose plus aujourd'hui : les rebelles qui ont déjà une réponse du jour (hors
   * pré-test), et les cartes jugées à l'écoute (M31-D5).
   */
  ecartes: ReadonlySet<string>;
}

/**
 * `fautes` et `evenements` sont ceux de la copie tenue : le journal est rangé, `reponduesLe` le lit
 * sans le trier de nouveau.
 */
export function rebellesDuCours(
  cours: CoursPrepare,
  posables: readonly Posable[],
  fautes: ReadonlyMap<string, EtatDeRebelle>,
  evenements: readonly Evenement[],
  aujourdhui: string,
): RebellesDuCours {
  // Une carte tirée n'est jamais rebelle : une série manquée revient le lendemain, pas hors échéance.
  const jugees = posables.filter((p) => !(p.genre === 'carte' && estTiree(p.unite)));
  const rebelles = unitesRebelles(jugees, fautes, seuilDesRebelles(cours.cours));
  const repondues = reponduesLe(evenements, aujourdhui);
  const ecartes = new Set([
    ...[...rebelles].filter((id) => repondues.has(id)),
    ...ecoutees(reponsesDuJour(evenements, aujourdhui)),
  ]);
  return { fautes, rebelles, ecartes };
}
