/*
 * Le refus d'un nom affiché, tel que l'écran le dit (le compte, l'invitation) : la règle, et, pour un
 * nom trop long, de combien il dépasse (U1, partie C).
 */
import { depassement, NOM_AFFICHE_MAX } from '../domaine/nom-affiche.js';
import { formater } from './cours/textes-cours.js';
import type { CleTexte } from './textes.js';

export function refusDuNom(t: Record<CleTexte, string>, nom: string): string {
  const k = depassement(nom, NOM_AFFICHE_MAX);
  if (k === 0) return t.nom_requis;
  return `${t.nom_requis} ${formater(t.nom_trop_long, { n: NOM_AFFICHE_MAX + k, k })}`;
}
