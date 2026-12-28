/*
 * Ce que font les deux boutons pendant l'écoute (lot E1, E1-D7), ceux de l'écran verrouillé comme ceux
 * de la page. Pendant la question, « suivant » donne la réponse et « précédent » répète la question.
 * Après la réponse, ils la jugent, et la carte suivante commence. Sans appui, la carte passe et rien
 * n'est jugé. L'écran de la page, lui seul, retire le dernier verdict (U4-D11).
 */
import type { Repere } from './montage.js';

export type Bouton = 'suivant' | 'precedent';

/** Le début d'une carte pendant lequel un appui vaut encore pour la précédente, en secondes. */
export const RETARD_ADMIS_S = 2;

/** Un lecteur se place à quelques millisecondes près : un repère compte comme atteint un peu avant. */
const TOLERANCE_S = 0.05;

/** Ce que l'écoute retient des appuis. */
export interface Ecoute {
  /** Le verdict de chaque carte jugée, par son rang. */
  verdicts: ReadonlyMap<number, boolean>;
  /** Le rang de la carte du dernier appui. */
  touchee: number | null;
}

export const ECOUTE_NEUVE: Ecoute = { verdicts: new Map(), touchee: null };

export interface Geste {
  ecoute: Ecoute;
  /** Où va le son, en secondes. */
  vers: number;
  /** La carte que l'appui juge ; absente quand il n'en juge aucune. */
  jugee?: { rang: number; juste: boolean };
}

/** La carte que l'on entend à `position`, et si sa réponse a commencé. */
export function ouEnEst(
  reperes: readonly Repere[],
  position: number,
): { rang: number; reponse: boolean } {
  const rang = Math.max(
    0,
    // Stryker disable next-line EqualityOperator: l'instant exact de la tolérance est indifférent.
    reperes.findLastIndex(({ debut }) => debut <= position + TOLERANCE_S),
  );
  // Stryker disable next-line EqualityOperator: l'instant exact de la tolérance est indifférent.
  return { rang, reponse: position + TOLERANCE_S >= reperes[rang].reponse };
}

/** L'effet d'un appui à `position`. `reperes` a au moins une carte. */
export function appuyer(
  reperes: readonly Repere[],
  position: number,
  bouton: Bouton,
  ecoute: Ecoute,
): Geste {
  const { rang, reponse } = ouEnEst(reperes, position);
  const { debut, reponse: debutDeLaReponse, fin } = reperes[rang];
  const juger = (jugee: number, vers: number): Geste => {
    const juste = bouton === 'suivant';
    // Une carte ne se juge qu'une fois : seule l'annulation retire son verdict.
    if (ecoute.verdicts.has(jugee)) return { ecoute: { ...ecoute, touchee: rang }, vers };
    return {
      ecoute: { verdicts: new Map(ecoute.verdicts).set(jugee, juste), touchee: rang },
      vers,
      jugee: { rang: jugee, juste },
    };
  };

  if (reponse) return juger(rang, fin);
  // La carte vient de commencer d'elle-même : l'appui, un peu tard, juge celle d'avant.
  const enRetard = position - debut < RETARD_ADMIS_S && ecoute.touchee !== rang;
  if (rang > 0 && enRetard && !ecoute.verdicts.has(rang - 1)) return juger(rang - 1, debut);
  return {
    ecoute: { ...ecoute, touchee: rang },
    vers: bouton === 'suivant' ? debutDeLaReponse : debut,
  };
}

/**
 * Le verdict de la carte `rang` retiré : le son revient à sa réponse, et l'appui qui suit la juge de
 * nouveau (U4-D11).
 */
export function retirerLeVerdict(
  reperes: readonly Repere[],
  rang: number,
  ecoute: Ecoute,
): Omit<Geste, 'jugee'> {
  const verdicts = new Map(ecoute.verdicts);
  verdicts.delete(rang);
  return { ecoute: { verdicts, touchee: rang }, vers: reperes[rang].reponse };
}
