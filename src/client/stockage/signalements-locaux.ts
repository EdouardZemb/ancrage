/*
 * Les signalements d'une erreur de contenu qui attendent de partir (ADR-0016) : dans le magasin
 * `etat`, sous `cleDesSignalements(personne, cours)`, sans changer la version de la base. Chaque geste
 * lit puis écrit dans une seule transaction : un signalement donné pendant un envoi, ou dans un autre
 * onglet, ne se perd pas.
 */
import { type Signalement, schemaSignalement } from '../../domaine/signalements.js';
import { ErreurApi } from '../api.js';
import { type BaseLocale, cleDesSignalements } from './base-locale.js';

/** Ce qui est lisible de la valeur rangée. */
function lire(valeur: unknown): Signalement[] {
  if (!Array.isArray(valeur)) return [];
  return valeur.flatMap((chacun) => {
    const lu = schemaSignalement.safeParse(chacun);
    return lu.success ? [lu.data] : [];
  });
}

/** Change les signalements en attente dans une seule transaction ; sans aucun, la clé s'efface. */
async function changer(
  base: BaseLocale,
  personne: string,
  cours: string,
  suivants: (avant: Signalement[]) => Signalement[],
): Promise<void> {
  const cle = cleDesSignalements(personne, cours);
  const tx = base.transaction('etat', 'readwrite');
  const mener = async () => {
    const apres = suivants(lire((await tx.store.get(cle))?.valeur));
    await (apres.length === 0 ? tx.store.delete(cle) : tx.store.put({ cle, valeur: apres }));
  };
  await Promise.all([mener(), tx.done]);
}

/** Les signalements de la personne dans ce cours qui ne sont pas encore partis. */
export async function signalementsEnAttente(
  base: BaseLocale,
  personne: string,
  cours: string,
): Promise<Signalement[]> {
  return lire((await base.get('etat', cleDesSignalements(personne, cours)))?.valeur);
}

/** Range un signalement, à envoyer. */
export function ajouterSignalement(
  base: BaseLocale,
  personne: string,
  cours: string,
  signalement: Signalement,
): Promise<void> {
  return changer(base, personne, cours, (avant) => [...avant, signalement]);
}

/**
 * Envoie les signalements en attente, un par un, jusqu'au dernier. Un signalement reçu s'oublie, et
 * un signalement que le serveur juge mal formé (400) aussi : il ne passera jamais. Tout autre échec
 * (le réseau, la session, un serveur d'avant qui n'a pas la route) arrête l'envoi sans rien perdre.
 */
export async function envoyerLesSignalements(
  base: BaseLocale,
  personne: string,
  cours: string,
  envoyer: (signalement: Signalement) => Promise<void>,
): Promise<void> {
  for (;;) {
    const [premier] = await signalementsEnAttente(base, personne, cours);
    if (premier === undefined) return;
    try {
      await envoyer(premier);
    } catch (erreur) {
      if (!(erreur instanceof ErreurApi && erreur.statut === 400)) return;
    }
    await changer(base, personne, cours, (avant) => avant.filter(({ id }) => id !== premier.id));
  }
}
