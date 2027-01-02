import type { Evenement } from '../journal/evenement.js';
import { ajouterJours, jourDe } from '../journal/temps.js';
import { journalDesRevisions } from '../progression/etat.js';

/*
 * Quand une règle composée se révise (lot LG6). Elle a son échéance à elle, hors de la mémoire des cartes :
 * tout se dérive du journal, où chaque phrase répondue est une réponse à l'identifiant de la règle.
 */

/** Les phrases d'une révision, et celles du bilan d'une faute qui revient (LG6-D8, D9). */
export const PHRASES_D_UNE_REVISION = 5;
export const PHRASES_DU_BILAN = 10;
/** Les jours avant la révision suivante, selon le nombre de séances sans faute de suite (LG6-D7). */
const ECARTS = [2, 5, 10, 21, 45];
/** Les séances sans faute de suite après lesquelles la règle est sue. */
const SEANCES_POUR_SAVOIR = 2;
/** Une même faute, ce nombre de fois en ce nombre de jours, appelle un bilan (LG6-D9). */
const FAUTES_DU_BILAN = 3;
const JOURS_DU_BILAN = 7;

/** Une phrase répondue, au jour où la règle l'a reçue. */
export interface PhraseRepondue {
  jour: string;
  juste: boolean;
  faute?: string;
}

/** Les phrases répondues de chaque règle, dans l'ordre. Un voyage vers l'ouest ne fait pas reculer leur jour. */
export function phrasesRepondues(
  evenements: readonly Evenement[],
  regles: ReadonlySet<string>,
): ReadonlyMap<string, readonly PhraseRepondue[]> {
  const parRegle = new Map<string, PhraseRepondue[]>();
  for (const evenement of journalDesRevisions(evenements)) {
    if (evenement.type !== 'reponse' || !regles.has(evenement.unite)) continue;
    const phrases = parRegle.get(evenement.unite) ?? [];
    const jour = jourDe(evenement.repondu_a);
    const { juste, faute } = evenement.resultat;
    phrases.push({
      jour: [jour, phrases.at(-1)?.jour ?? jour].sort()[1] as string,
      juste,
      ...(faute === undefined ? {} : { faute }),
    });
    parRegle.set(evenement.unite, phrases);
  }
  return parRegle;
}

export interface EtatDeRegle {
  /** Le jour où elle se révise ; absent tant qu'aucune séance n'est faite. */
  echeance?: string;
  sue: boolean;
}

/** L'état d'une règle (LG6-D7) : une séance est un jour à cinq phrases ou plus, et une faute repart de zéro. */
export function etatDeLaRegle(phrases: readonly PhraseRepondue[]): EtatDeRegle {
  const parJour = new Map<string, PhraseRepondue[]>();
  for (const phrase of phrases) {
    parJour.set(phrase.jour, [...(parJour.get(phrase.jour) ?? []), phrase]);
  }
  let sansFaute = 0;
  let echeance: string | undefined;
  for (const [jour, duJour] of parJour) {
    if (duJour.length < PHRASES_D_UNE_REVISION) continue;
    sansFaute = duJour.every(({ juste }) => juste) ? sansFaute + 1 : 0;
    const ecart = sansFaute === 0 ? 1 : ECARTS[Math.min(sansFaute, ECARTS.length) - 1];
    echeance = ajouterJours(jour, ecart as number);
  }
  return { ...(echeance === undefined ? {} : { echeance }), sue: sansFaute >= SEANCES_POUR_SAVOIR };
}

/**
 * La faute qui appelle un bilan au jour `aujourdhui` (LG6-D9) : la plus revenue des sept derniers jours, la
 * première à nombre égal. Aucune si la règle a déjà eu
 * dix phrases un de ces jours : le bilan est fait.
 */
export function fauteDuBilan(
  phrases: readonly PhraseRepondue[],
  aujourdhui: string,
): string | undefined {
  const debut = ajouterJours(aujourdhui, 1 - JOURS_DU_BILAN);
  const recentes = phrases.filter(({ jour }) => jour >= debut);
  const parJour = new Map<string, number>();
  const fautes = new Map<string, number>();
  for (const { jour, faute } of recentes) {
    parJour.set(jour, (parJour.get(jour) ?? 0) + 1);
    if (faute !== undefined) fautes.set(faute, (fautes.get(faute) ?? 0) + 1);
  }
  if ([...parJour.values()].some((nombre) => nombre >= PHRASES_DU_BILAN)) return undefined;
  return [...fautes]
    .filter(([, nombre]) => nombre >= FAUTES_DU_BILAN)
    .sort(([, a], [, b]) => b - a)[0]?.[0];
}
