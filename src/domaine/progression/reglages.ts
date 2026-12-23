import { checkFSRS6Parameters } from 'ts-fsrs/models/fsrs-6';
import * as z from 'zod';
import type { ReglagesMemoire } from '../contenu/modele.js';

/*
 * Les règles du manifeste qui ne regardent que leur valeur : pour la clé `memoire`, les poids de
 * FSRS-6 et la date de l'examen ; pour la clé `planning`, la borne d'une semaine (`SEMAINE_MAX`) ;
 * pour la clé `rebelles`, les bornes du seuil (`FAUTES_MINIMUM`, `FAUTES_MAXIMUM`).
 * L'analyse du contenu (`contenu/schemas.ts`) les applique en strict, et le client les applique en
 * tolérant (`lireReglagesDeMemoire`, `lirePlanning`, `lireSeuilDesRebelles`) : un seul texte de
 * règle pour les deux.
 */

/**
 * La dernière semaine d'un planning relatif : une borne large, dix ans, qui tient `ajouterJours`
 * loin de l'an 10 000, où `toISOString` écrit l'année avec un signe et où la comparaison des jours
 * en chaînes ne tient plus.
 */
export const SEMAINE_MAX = 520;

/** Une date qui existe, `AAAA-MM-JJ`. */
export function estDateIso(texte: string): boolean {
  const morceaux = /(\d{4})-(\d{2})-(\d{2})/.exec(texte);
  if (!morceaux) return false;
  const [annee, mois, jour] = morceaux.slice(1).map(Number);
  // Un jour qui n'existe pas, comme le 30 février, se décale : la date ne se réécrit plus de même.
  // Un texte qui déborde de la date non plus, d'où l'expression sans `^` ni `$`.
  return new Date(Date.UTC(annee, mois - 1, jour)).toISOString().slice(0, 10) === texte;
}

/**
 * Vrai pour 21 nombres que FSRS-6 admet. `checkFSRS6Parameters` lève sur un nombre ou des bornes
 * faux : l'exception est un « non », jamais une panne. Un élément qui n'est pas un nombre fini est
 * refusé avant, pour que la bibliothèque ne reçoive que des nombres.
 */
export function poidsFsrsValides(poids: unknown): poids is number[] {
  if (!Array.isArray(poids)) return false;
  if (!poids.every((valeur) => Number.isFinite(valeur))) return false;
  try {
    checkFSRS6Parameters(poids);
    return true;
  } catch {
    return false;
  }
}

/*
 * Ce que le client lit, sans rigueur : une clé inconnue est retirée, et tout ce qu'il ne comprend pas
 * (une version suivante peut servir une autre valeur) rend `undefined`, c'est-à-dire Leitner.
 */
const lecture = z.object({
  algorithme: z.enum(['leitner', 'fsrs', 'par-chapitre']),
  retention: z.number().min(0.8).max(0.95),
  parametres: z.custom<number[]>(poidsFsrsValides).optional(),
  examen: z.string().refine(estDateIso).optional(),
  chapitres: z.array(z.string()).optional(),
});

/**
 * Les réglages de mémoire d'un cours tels que le client les lit : `undefined` si le cours n'en a
 * pas, ou si ce client ne les comprend pas (valeur d'`algorithme` inconnue, rétention hors bornes,
 * poids ou date invalides, `par-chapitre` sans chapitres). Ne lève jamais.
 */
export function lireReglagesDeMemoire(lu: unknown): ReglagesMemoire | undefined {
  const reglages = lecture.safeParse(lu);
  if (!reglages.success) return undefined;
  const { algorithme, retention, parametres, examen, chapitres } = reglages.data;
  if (algorithme === 'par-chapitre' && (chapitres === undefined || chapitres.length === 0)) {
    return undefined;
  }
  return {
    algorithme,
    retention,
    ...(parametres === undefined ? {} : { parametres }),
    ...(examen === undefined ? {} : { examen }),
    ...(chapitres === undefined ? {} : { chapitres }),
  };
}

/** Le seuil de fautes d'un élément rebelle quand le cours n'écrit pas la clé `rebelles` (T2-D1). */
export const FAUTES_PAR_DEFAUT = 5;
/** Le plus petit seuil qu'un manifeste admette. */
export const FAUTES_MINIMUM = 2;
/** Le plus grand seuil qu'un manifeste admette. */
export const FAUTES_MAXIMUM = 20;

const lectureDesRebelles = z.object({
  fautes: z.number().int().min(FAUTES_MINIMUM).max(FAUTES_MAXIMUM),
});

/**
 * Le seuil de fautes d'une valeur `rebelles` lue sans rigueur (T1-D6) : une valeur qui n'est pas un
 * objet portant un entier `fautes` de 2 à 20 vaut `FAUTES_PAR_DEFAUT`, et une clé de trop est sans
 * effet. Ne lève jamais.
 */
export function lireSeuilDesRebelles(valeur: unknown): number {
  const lu = lectureDesRebelles.safeParse(valeur);
  return lu.success ? lu.data.fautes : FAUTES_PAR_DEFAUT;
}
