/*
 * Le contenu des cours sur l'appareil (décision 11 du lot 1d) : ce que l'API a servi, rangé par
 * personne dans IndexedDB, jamais dans le cache du service worker. Il permet de réviser hors
 * ligne.
 *
 * Un cours dont le droit est retiré ou suspendu s'oublie (`oublierCours`, décision 13) : son
 * contenu, ses événements, leur copie et son curseur (avec sa note des envois) disparaissent, mais pas sa file
 * d'envoi, pour ne perdre aucune révision.
 */

import { lirePonts } from '../../domaine/cours/ponts-servis.js';
import { type CoursServi, coursServiUtilisable } from '../../domaine/cours/servi.js';
import type { CoursResume } from '../api.js';
import {
  type BaseLocale,
  cleDeLaCopie,
  cleDesPonts,
  cleDesSignalements,
  cleDUnSon,
  clesDebutantPar,
} from './base-locale.js';

/** Range un cours, avec l'empreinte que le serveur a donnée à ce contenu, s'il en a donné une. */
export async function enregistrerCours(
  base: BaseLocale,
  personne: string,
  cours: CoursServi,
  empreinte?: string,
): Promise<void> {
  await base.put('cours', {
    personne,
    id: cours.id,
    contenu: cours,
    ...(empreinte === undefined ? {} : { empreinte }),
  });
}

/** Une copie que cette version sait afficher, et son empreinte, si le serveur en a donné une. */
export interface CopieDuCours {
  contenu: CoursServi;
  empreinte?: string;
}

/**
 * La copie rangée d'un cours, ou `undefined` si elle manque ou n'a pas la forme attendue : son
 * empreinte ne part donc jamais pour un contenu que l'écran ne pourrait pas montrer.
 */
export async function copieDuCours(
  base: BaseLocale,
  personne: string,
  id: string,
): Promise<CopieDuCours | undefined> {
  const rangee = await base.get('cours', [personne, id]);
  if (rangee === undefined || !coursServiUtilisable(rangee.contenu)) return undefined;
  const { contenu, empreinte } = rangee;
  return empreinte === undefined ? { contenu } : { contenu, empreinte };
}

/**
 * La copie rangée d'un cours, telle quelle : une version antérieure de l'application a pu la
 * ranger sous une autre forme. À contrôler (`coursServiUtilisable`) avant de l'afficher.
 */
export async function coursLocal(base: BaseLocale, personne: string, id: string): Promise<unknown> {
  return (await base.get('cours', [personne, id]))?.contenu;
}

export async function enregistrerListe(
  base: BaseLocale,
  personne: string,
  liste: CoursResume[],
): Promise<void> {
  await base.put('listes', { personne, liste });
}

/** La liste des cours de la personne telle qu'on l'a gardée, ou `undefined` si l'on n'en a pas. */
export async function listeLocale(
  base: BaseLocale,
  personne: string,
): Promise<CoursResume[] | undefined> {
  return (await base.get('listes', personne))?.liste;
}

/**
 * Oublie un cours : son contenu, ses événements, son curseur (et sa note des envois, rangée avec
 * lui), et son entrée dans la liste locale (le titre d'un cours dont la personne n'a plus le droit
 * ne reste pas affiché), ses signalements en attente, et les ponts qui le touchent. **Pas sa file d'envoi** : les réponses en attente survivent et partent
 * quand le droit revient.
 */
export async function oublierCours(base: BaseLocale, personne: string, id: string): Promise<void> {
  const tx = base.transaction(['cours', 'evenements', 'curseurs', 'listes', 'etat'], 'readwrite');
  const evenements = tx.objectStore('evenements');
  const listes = tx.objectStore('listes');

  const effacerLesEvenements = async () => {
    const cles = await evenements.index('par_cours').getAllKeys([personne, id]);
    await Promise.all(cles.map((cle) => evenements.delete(cle)));
  };
  const retirerDeLaListe = async () => {
    const locale = await listes.get(personne);
    if (locale?.liste.some((cours) => cours.id === id)) {
      await listes.put({ personne, liste: locale.liste.filter((cours) => cours.id !== id) });
    }
  };

  // Un pont cite l'autre cours, et une notion de celui-ci : il part avec lui (P2-D10).
  const retirerSesPonts = async () => {
    const etat = tx.objectStore('etat');
    const cle = cleDesPonts(personne, 'liste');
    const ranges = await etat.get(cle);
    if (ranges === undefined) return;
    const valeur = lirePonts(ranges.valeur).filter(
      ({ notions }) => !notions.some(({ cours }) => cours.id === id),
    );
    await etat.put({ cle, valeur });
  };

  await Promise.all([
    tx.objectStore('cours').delete([personne, id]),
    tx.objectStore('curseurs').delete([personne, id]),
    tx.objectStore('etat').delete(cleDesSignalements(personne, id)),
    tx.objectStore('etat').delete(cleDeLaCopie(personne, id)),
    tx.objectStore('etat').delete(clesDebutantPar(cleDUnSon(personne, id, ''))),
    effacerLesEvenements(),
    retirerDeLaListe(),
    retirerSesPonts(),
    tx.done,
  ]);
}
