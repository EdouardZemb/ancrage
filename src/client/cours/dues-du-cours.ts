/*
 * Ce que l'accueil dit d'un cours (P1-D2), d'après le seul appareil : son contenu et son journal
 * locaux. Il ne lit rien au serveur, et n'écrit rien.
 */
import { type CoursPrepare, preparerCours } from '../../domaine/cours/prepare.js';
import { coursServiUtilisable } from '../../domaine/cours/servi.js';
import type { Evenement } from '../../domaine/journal/evenement.js';
import { etatTenu } from '../../domaine/progression/etat-tenu.js';
import { duesDuJour, posablesDuCours, sansLesEcartes } from '../../domaine/seances/heute.js';
import type { BaseLocale } from '../stockage/base-locale.js';
import { coursLocal } from '../stockage/cours-local.js';
import { evenementsDuCours, journalLuAuServeur } from '../stockage/journal-local.js';
import { rejeuDuCours } from './ordonnanceur-du-cours.js';
import { etatsEtales } from './points-du-cours.js';
import { rebellesDuCours } from './rebelles-du-cours.js';

/**
 * L'état d'un cours sur l'appareil :
 * - `absent` : pas de copie lisible de son contenu ;
 * - `non_synchronise` : son journal est vide, et le serveur ne l'a pas encore rendu jusqu'au bout.
 *   Sur un téléphone neuf, on ne sait donc pas si le cours est commencé ;
 * - `pas_commence` : son journal est vide, chez le serveur aussi ;
 * - `dues` : le nombre d'éléments dus aujourd'hui.
 */
export type EtatDuCours =
  { etat: 'absent' | 'non_synchronise' | 'pas_commence' } | { etat: 'dues'; n: number };

/**
 * Le nombre d'éléments dus que « Heute » affiche : les posables dus, tous genres confondus, sans les
 * écartés d'aujourd'hui (rebelles déjà répondus, cartes déjà écoutées). Les cartes neuves n'y sont pas.
 */
export function duesDuCours(
  cours: CoursPrepare,
  evenements: readonly Evenement[],
  aujourdhui: string,
): number {
  const tenu = etatTenu(evenements, rejeuDuCours(cours));
  const posables = posablesDuCours(cours);
  const { ecartes } = rebellesDuCours(cours, posables, tenu.fautes, tenu.journal, aujourdhui);
  const etats = etatsEtales(cours, tenu.etats, tenu.journal);
  return duesDuJour(sansLesEcartes(posables, ecartes), etats, aujourdhui).length;
}

/** L'état du cours `id` de `personne` sur l'appareil, le jour `aujourdhui`. */
export async function etatSurLAppareil(
  base: BaseLocale,
  personne: string,
  id: string,
  aujourdhui: string,
): Promise<EtatDuCours> {
  const servi = await coursLocal(base, personne, id);
  if (!coursServiUtilisable(servi)) return { etat: 'absent' };
  // Avant le journal : une lecture qui finirait entre les deux ne peut pas faire passer pour vide
  // un journal qu'elle vient de remplir.
  const lu = await journalLuAuServeur(base, personne, id);
  const evenements = await evenementsDuCours(base, personne, id);
  if (evenements.length === 0) return { etat: lu ? 'pas_commence' : 'non_synchronise' };
  return { etat: 'dues', n: duesDuCours(preparerCours(servi), evenements, aujourdhui) };
}
