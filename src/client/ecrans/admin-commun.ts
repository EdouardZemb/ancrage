/*
 * Ce que les sections de l'administration partagent : leurs libellés, la forme des données que
 * l'écran lit d'un coup, et ce qu'il donne à chaque section.
 */

import type { Champ, Valeur } from '../../domaine/corrections/champs.js';
import { memeNom } from '../../domaine/nom-affiche.js';
import type { Motif } from '../../domaine/signalements.js';
import type { Utilisation } from '../../domaine/utilisation.js';
import { appeler, type CoursResume, ErreurApi, type PasskeyEnregistree } from '../api.js';
import { formaterDate } from '../composants.js';
import type { SaCorrection } from '../cours/correction/api-correction.js';
import { formater } from '../cours/textes-cours.js';
import { textes, textesAdmin } from '../textes.js';

export const T = textesAdmin;
// Les libellés des échecs et du partage : le français courant, et les refus de l'administration.
export const LIBELLES = { ...textes.fr, ...textesAdmin };

export interface Personne {
  id: string;
  /** Distingué par la date du compte si une autre personne porte le même (`distinguer`). */
  nomAffiche: string;
  /** Absent de la réponse d'un serveur d'avant (ADR-0008, §3). */
  creeLe?: string;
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

/** Qui corrige les cartes d'un cours (ADR-0024). */
export interface Editeur {
  cours: string;
  personne: string;
  /** Ses corrections laissent une carte « vérifiée ». */
  verifie: boolean;
  /** Elle a aussi le droit d'apprendre ce cours, sans lequel elle ne corrige rien. */
  apprend: boolean;
}

export interface Editeurs {
  cours: { id: string; titre: string; modifiable: boolean }[];
  editeurs: Editeur[];
}

export interface Correction {
  id: string;
  cours: string;
  coursTitre: string | null;
  carte: string;
  /** Le recto d'aujourd'hui ; nul si la carte n'est plus au cours. */
  question: string | null;
  champs: { champ: Champ; avant: Valeur; apres: Valeur }[];
  creeLe: string;
  etat: SaCorrection['etat'];
  /** Nul si son compte est supprimé : le texte reste, le nom s'en va. */
  auteur: { id: string; nom: string } | null;
}

/** Les corrections, la dernière d'abord, et ce qui reste à reporter dans git. */
export interface Suivi {
  corrections: Correction[];
  enAttente: number;
  depuis: string | null;
  ecarts: { cours: string; carte: string; champ: Champ; git: Valeur; montre: Valeur }[];
}

/** La réponse, ou `undefined` devant un serveur d'avant, qui n'a pas la route (ADR-0008, §3). */
export async function lireSiConnue<T>(chemin: string): Promise<T | undefined> {
  try {
    return await appeler<T>('GET', chemin);
  } catch (erreur) {
    if (erreur instanceof ErreurApi && erreur.statut === 404) return undefined;
    throw erreur;
  }
}

/** Les erreurs signalées ; aucune devant un serveur d'avant. */
export async function lireSignalements(): Promise<ElementSignale[]> {
  return (await lireSiConnue<ElementSignale[]>('/api/admin/signalements')) ?? [];
}

/**
 * Les personnes, celles qui portent le même nom distinguées par la date de leur compte (AD3-D5) :
 * partout où l'administration nomme ou fait choisir une personne, ce nom suffit. Si la date manque
 * (un serveur d'avant) ou ne suffit pas, le début de l'identifiant s'y ajoute.
 */
export function distinguer(personnes: readonly Personne[]): Personne[] {
  const seule = (nom: string, noms: readonly string[]) =>
    noms.filter((autre) => memeNom(autre, nom)).length === 1;
  const noms = personnes.map(({ nomAffiche }) => nomAffiche);
  const dates = personnes.map(({ nomAffiche, creeLe }) =>
    seule(nomAffiche, noms) || creeLe === undefined
      ? nomAffiche
      : formater(T.homonyme, { nom: nomAffiche, date: formaterDate(creeLe, 'fr') }),
  );
  return personnes.map((personne, rang) => {
    const nom = dates[rang] ?? personne.nomAffiche;
    return {
      ...personne,
      nomAffiche: seule(nom, dates) ? nom : `${nom} · ${personne.id.slice(0, 4)}`,
    };
  });
}

/** Une invitation qui attend, sans son lien : le serveur ne l'a pas (AD3-D1). */
export interface InvitationEnAttente {
  id: string;
  expireLe: string;
  groupes: string[];
  cours: string[];
}

export interface Donnees {
  personnes: Personne[];
  groupes: Groupe[];
  droits: Droit[];
  cours: CoursResume[];
  signalements: ElementSignale[];
  /**
   * Absentes devant un serveur d'avant le lot AD3, qui n'a pas la route : il ne sait pas non plus
   * renommer ni supprimer un groupe, et l'écran ne l'offre pas.
   */
  invitations: InvitationEnAttente[] | undefined;
  /** Absente devant un serveur d'avant le lot AD4 : la section ne se montre pas. */
  utilisation: Utilisation | undefined;
  /** Absents devant un serveur d'avant le lot ED1 : les deux sections ne se montrent pas. */
  editeurs: Editeurs | undefined;
  suivi: Suivi | undefined;
}

export interface PropsSection {
  donnees: Donnees;
  recharger: () => Promise<void>;
}
