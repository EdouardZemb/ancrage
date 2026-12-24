/*
 * Ce que les sections de l'administration partagent : leurs libellés, la forme des données que
 * l'écran lit d'un coup, et ce qu'il donne à chaque section.
 */

import type { Motif } from '../../domaine/signalements.js';
import { appeler, type CoursResume, ErreurApi, type PasskeyEnregistree } from '../api.js';
import { textes, textesAdmin } from '../textes.js';

export const T = textesAdmin;
// Les libellés des échecs et du partage : le français courant, et les refus de l'administration.
export const LIBELLES = { ...textes.fr, ...textesAdmin };

export interface Personne {
  id: string;
  nomAffiche: string;
  proprietaire: boolean;
  /** Les identifiants de ses groupes. */
  groupes: string[];
  /** Les identifiants des cours qu'elle a nommément. */
  droits: string[];
  /**
   * Les droits qu'elle tient de ses groupes ; suspendus, ils n'ouvrent rien. Absents de la réponse
   * d'un serveur d'avant (ADR-0008, §3).
   */
  droitsDeGroupe?: { cours: string; suspendu: boolean }[];
  nbAppareils: number;
  /**
   * Sa dernière utilisation de l'application ; nulle si elle n'a plus de session. Absente de la
   * réponse d'un serveur d'avant (ADR-0008, §3).
   */
  derniereActivite?: string | null;
  /**
   * Ses passkeys (1e-D8). Absent de la réponse d'un serveur d'avant le lot 1e : après un retour
   * arrière, l'application précachée lit cette réponse (ADR-0008, §3).
   */
  passkeys?: PasskeyEnregistree[];
}

export interface Groupe {
  id: string;
  nom: string;
}

export type TypeSujet = 'personne' | 'groupe';

export interface Droit {
  id: string;
  cours: string;
  /** Nul si le cours n'est plus chargé : le droit reste visible, et on peut le retirer. */
  coursTitre: string | null;
  sujet: { type: TypeSujet; id: string };
}

/** Un élément signalé (ADR-0016) : le nombre de chaque motif, et rien de qui a signalé. */
export interface ElementSignale {
  cours: string;
  /** Nul si le cours n'est plus chargé. */
  coursTitre: string | null;
  element: string;
  /** Nuls si l'élément n'est plus au cours. */
  fichier: string | null;
  texte: string | null;
  /** La réponse attendue, s'il y en a une. Absente de la réponse d'un serveur d'avant. */
  reponse?: string | null;
  total: number;
  motifs: Partial<Record<Motif, number>>;
}

/** Les erreurs signalées ; aucune devant un serveur d'avant, qui n'a pas la route (ADR-0008, §3). */
export async function lireSignalements(): Promise<ElementSignale[]> {
  try {
    return await appeler<ElementSignale[]>('GET', '/api/admin/signalements');
  } catch (erreur) {
    if (erreur instanceof ErreurApi && erreur.statut === 404) return [];
    throw erreur;
  }
}

export interface Donnees {
  personnes: Personne[];
  groupes: Groupe[];
  droits: Droit[];
  cours: CoursResume[];
  signalements: ElementSignale[];
}

export interface PropsSection {
  donnees: Donnees;
  recharger: () => Promise<void>;
}
