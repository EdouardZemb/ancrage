/*
 * Pourquoi le contrôle refuse une carte corrigée (ED1-D11) : un champ et une raison d'une liste fermée,
 * que l'écran traduit. Le message du contrôle est en français, et parle de fichiers.
 */
import type { ErreurContenu } from '../contenu/erreurs.js';
import { CHAMPS, type Champ } from './champs.js';

export const RAISONS = [
  /** La même question est déjà posée dans ce chapitre. */
  'question_en_double',
  /** Deux mauvais choix, ou deux points, sont les mêmes. */
  'doublon',
  /** Un mauvais choix est une bonne réponse. */
  'choix_juste',
  /** Un point répète la question, la réponse ou un autre texte de la carte. */
  'point_repete',
  /** Cette carte ne se demande pas de la réponse vers la question : pas de mauvais choix là. */
  'sens_absent',
  /** Une autre carte du cours ne passe plus le contrôle. */
  'autre_carte',
  /** Des corrections passées de cette carte ne passent plus le contrôle : le propriétaire les annule. */
  'ecartee',
  'autre',
] as const;

export type Raison = (typeof RAISONS)[number];

export interface Refus {
  champ: Champ | null;
  raison: Raison;
}

/** Chaque message que le contrôle peut rendre pour un texte corrigé ; un test les provoque tous. */
const RAISON_DU_MESSAGE: readonly [debut: string, raison: Raison][] = [
  ['Recto en double', 'question_en_double'],
  ['Distracteurs en double.', 'doublon'],
  ['Points en double.', 'doublon'],
  ['Un distracteur est une réponse que la carte accepte.', 'choix_juste'],
  ['Un distracteur dit la même chose que le verso.', 'choix_juste'],
  ['Un point juste est un mauvais choix de sa carte.', 'choix_juste'],
  ['Un point répète un autre texte de sa carte.', 'point_repete'],
  ['Cette carte ne se demande pas', 'sens_absent'],
];

/** Le refus que dit une erreur du contrôle. `lieu` est celui de la carte corrigée, `cartes[12]`. */
export function refusDe(erreur: ErreurContenu, fichier: string, lieu: string): Refus {
  const raison = RAISON_DU_MESSAGE.find(([debut]) => erreur.message.startsWith(debut))?.[1];
  // Le contrôle nomme la seconde des deux cartes : ce peut être l'autre.
  if (raison === 'question_en_double') return { champ: 'recto', raison };
  if (erreur.fichier !== fichier || !erreur.lieu.startsWith(`${lieu}.`)) {
    return { champ: null, raison: 'autre_carte' };
  }
  const champ = CHAMPS.find((nom) => erreur.lieu.slice(lieu.length + 1).startsWith(nom)) ?? null;
  return { champ, raison: raison ?? 'autre' };
}
