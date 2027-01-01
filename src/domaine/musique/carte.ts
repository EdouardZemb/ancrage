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

/** Un objet dont chaque valeur connue est un texte : `lireExtrait` ne lit alors rien d'autre. */
function estLisible(ecrit: unknown): ecrit is Extrait {
  if (typeof ecrit !== 'object' || ecrit === null) return false;
  const valeurs = ecrit as Record<string, unknown>;
  const textes = ['portee', 'armure', 'mesure', 'mode', 'notes', 'haut', 'bas'].every(
    (cle) => valeurs[cle] === undefined || typeof valeurs[cle] === 'string',
  );
  return textes && lireExtrait(ecrit as Extrait).ok;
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
