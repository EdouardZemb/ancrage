/*
 * Les notes manquées à la dernière série d'une carte tirée (lot MU2, MU2-D4) : dans le magasin `etat`,
 * sous `cleDesNotesManquees(personne, cours, carte)`, sans changer la version de la base. Elles ne
 * quittent jamais le téléphone, et n'entrent pas au journal : elles ne servent qu'à peser le tirage de
 * la série suivante. Chaque série remplace celles d'avant.
 */
import { type BaseLocale, cleDesNotesManquees } from './base-locale.js';

/** Plus de notes qu'aucune étendue admise n'en compte : au-delà, la valeur n'est pas la nôtre. */
const AU_PLUS = 64;

/** Les notes manquées à la dernière série de la carte ; aucune si rien de lisible n'est rangé. */
export async function notesManquees(
  base: BaseLocale,
  personne: string,
  cours: string,
  carte: string,
): Promise<string[]> {
  const valeur = (await base.get('etat', cleDesNotesManquees(personne, cours, carte)))?.valeur;
  if (!Array.isArray(valeur) || valeur.length > AU_PLUS) return [];
  return valeur.filter((note): note is string => typeof note === 'string');
}

/** Remplace les notes manquées de la carte ; sans aucune, la clé s'efface. */
export async function garderLesNotesManquees(
  base: BaseLocale,
  personne: string,
  cours: string,
  carte: string,
  notes: readonly string[],
): Promise<void> {
  const cle = cleDesNotesManquees(personne, cours, carte);
  if (notes.length === 0) await base.delete('etat', cle);
  else await base.put('etat', { cle, valeur: [...new Set(notes)] });
}
