/*
 * La clé `musique` d'une carte, relue par le client (lot MU1). Le serveur l'a contrôlée, mais un
 * cours servi se lit sans rigueur : une version suivante peut y écrire ce que celle-ci ne connaît
 * pas. Un extrait illisible retire toute la clé, et la carte se pose alors en texte.
 */
import { type Extrait, lireExtrait } from './extrait.js';

/** Les extraits d'une carte, tous lisibles. */
export interface MusiqueLue {
  question?: Extrait;
  reponse?: Extrait;
  distracteurs?: Extrait[];
}

function estLisible(ecrit: unknown): ecrit is Extrait {
  // Un texte ou un nombre n'a pas de portée : `lireExtrait` le refuse sans panne.
  return (ecrit ?? null) !== null && lireExtrait(ecrit as Extrait).ok;
}

export function lireMusique(ecrite: unknown): MusiqueLue | undefined {
  if (typeof ecrite !== 'object' || ecrite === null) return undefined;
  const { question, reponse, distracteurs } = ecrite as Record<string, unknown>;
  if (question === undefined && reponse === undefined) return undefined;
  if (question !== undefined && !estLisible(question)) return undefined;
  if (reponse !== undefined && !estLisible(reponse)) return undefined;
  if (distracteurs === undefined) {
    return {
      ...(question === undefined ? {} : { question }),
      ...(reponse === undefined ? {} : { reponse }),
    };
  }
  if (reponse === undefined || !Array.isArray(distracteurs)) return undefined;
  if (!distracteurs.every(estLisible)) return undefined;
  return { ...(question === undefined ? {} : { question }), reponse, distracteurs };
}
