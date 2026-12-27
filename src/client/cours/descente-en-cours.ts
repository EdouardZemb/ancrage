/*
 * La descente d'une séance (lot N2), telle que « Heute » et l'onglet des cartes la gardent dans leur
 * état : le chemin ouvert, s'il y en a un, avec l'état de la carte posée, et ce que la séance a déjà
 * fait en descendant. Le chemin lui-même est au domaine (`descente.ts`). Rien ici n'écrit au journal.
 */
import type { UniteDeCarte } from '../../domaine/cartes/unites.js';
import type { QuestionDeCarte } from '../../domaine/contenu/modele.js';
import type { EtatUnite } from '../../domaine/progression/etat.js';
import { apresLaNotion, type Descente, ouvrirLaDescente } from '../../domaine/seances/descente.js';
import { ETAT_DE_CARTE_NEUF, type EtatDeCarte } from './questions/QuestionCarte.js';

/** Le chemin ouvert, et l'état de la carte de la notion posée. */
export interface DescenteOuverte {
  chemin: Descente;
  carte: EtatDeCarte;
}

export interface SuiviDeDescente {
  /** `null` hors de la descente : la séance pose sa question de tête. */
  ouverte: DescenteOuverte | null;
  /** Les réponses données en descendant : la progression de « Heute » les ajoute (N2-D8). */
  reponses: number;
  /** Les notions distinctes répondues en descendant, pour le bilan (N2-D8). */
  revues: readonly string[];
  /** Celles qui ont été sues : la séance ne les propose plus (N2-D2). */
  sues: readonly string[];
}

/** Une séance où l'on n'est pas descendu. */
export const SANS_DESCENTE: SuiviDeDescente = { ouverte: null, reponses: 0, revues: [], sues: [] };

/** Ce que la descente lit du cours : ses cartes, leurs états, et les éléments écartés du jour. */
export interface LuPourDescendre {
  unites: readonly UniteDeCarte[];
  etats: ReadonlyMap<string, EtatUnite>;
  ecartes?: ReadonlySet<string>;
}

const exclues = (sues: readonly string[], lu: LuPourDescendre): ReadonlySet<string> =>
  new Set([...sues, ...(lu.ecartes ?? [])]);

/**
 * La carte de tête est manquée, à sa définition ou à `haute` : la descente s'ouvre s'il y a une notion
 * à proposer (N2-D3, N3-D12).
 */
export function apresUneFaute(
  suivi: SuiviDeDescente,
  manquee: UniteDeCarte,
  lu: LuPourDescendre,
  haute?: QuestionDeCarte,
): SuiviDeDescente {
  const chemin = ouvrirLaDescente(manquee, lu.unites, lu.etats, exclues(suivi.sues, lu), haute);
  return chemin === null ? suivi : { ...suivi, ouverte: { chemin, carte: ETAT_DE_CARTE_NEUF } };
}

/** La notion posée est répondue : le chemin avance, et la séance la compte (N2-D5, N2-D8). */
export function apresUneNotion(
  suivi: SuiviDeDescente,
  notion: string,
  juste: boolean,
  lu: LuPourDescendre,
): SuiviDeDescente {
  if (suivi.ouverte === null) return suivi;
  const avec = (ids: readonly string[]) => (ids.includes(notion) ? ids : [...ids, notion]);
  const sues = juste ? avec(suivi.sues) : suivi.sues;
  return {
    ouverte: {
      chemin: apresLaNotion(suivi.ouverte.chemin, juste, lu.unites, lu.etats, exclues(sues, lu)),
      carte: ETAT_DE_CARTE_NEUF,
    },
    reponses: suivi.reponses + 1,
    revues: avec(suivi.revues),
    sues,
  };
}
