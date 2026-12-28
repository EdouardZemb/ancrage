/*
 * Les saisies d'une fiche remplie avant sa correction, sur l'appareil (lot F4, ADR-0015, F4-S5) :
 * dans le magasin `etat`, sous `cleDesSaisies(personne, cours, fiche)`, sans changer la version de
 * la base. Elles ne quittent jamais le téléphone : à l'arrivée de la fiche corrigée,
 * `jugerEtRanger` en tire des réponses `anticipee` et les retire, d'un seul tenant.
 *
 * Chaque geste lit puis écrit dans une seule transaction : deux gestes qui se croisent (deux
 * onglets, la page et un jugement) ne se perdent pas l'un l'autre.
 */
import type { IDBPObjectStore, StoreNames } from 'idb';
import type { PartieDeFeuille } from '../../domaine/contenu/modele.js';
import { correctionFermee } from '../../domaine/feuilles/premier-passage.js';
import {
  estUneValeurSaisie,
  type Jugement,
  jugerLesSaisies,
  lireSaisies,
  type SaisiesDeFiche,
  type ValeurSaisie,
} from '../../domaine/feuilles/saisies.js';
import {
  type Evenement,
  MODE_ANTICIPEE,
  progressionDe,
  schemaEvenement,
} from '../../domaine/journal/evenement.js';
import { type BaseLocale, cleDesSaisies, type SchemaBaseLocale } from './base-locale.js';

/** Le magasin `etat`, ouvert en écriture dans une transaction, quelle qu'en soit la portée. */
type MagasinEtat = IDBPObjectStore<
  SchemaBaseLocale,
  ArrayLike<StoreNames<SchemaBaseLocale>>,
  'etat',
  'readwrite'
>;

const VIDES: SaisiesDeFiche = { rendue: false, elements: {} };

/** Les saisies lues sous `cle`. */
async function lireDans(etat: MagasinEtat, cle: string): Promise<SaisiesDeFiche> {
  const entree = await etat.get(cle);
  return entree === undefined ? VIDES : lireSaisies(entree.valeur);
}

/** Écrit `saisies` sous `cle`, ou efface la clé s'il n'y a ni saisie ni rendu. */
async function ecrireDans(etat: MagasinEtat, cle: string, saisies: SaisiesDeFiche): Promise<void> {
  if (!saisies.rendue && Object.keys(saisies.elements).length === 0) await etat.delete(cle);
  else await etat.put({ cle: cle as `saisies/${string}`, valeur: saisies });
}

/**
 * Mène `travail` dans la transaction `tx` : une erreur l'annule aussitôt, avant que la transaction,
 * à court de requêtes, n'écrive ce qui a déjà été posé.
 */
async function dansLaTransaction<T>(
  tx: { abort(): void; done: Promise<void> },
  travail: () => Promise<T>,
): Promise<T> {
  const mene = async () => {
    try {
      return await travail();
    } catch (erreur) {
      try {
        tx.abort();
      } catch {
        // Déjà annulée par l'erreur d'une requête.
      }
      throw erreur;
    }
  };
  const [resultat] = await Promise.all([mene(), tx.done]);
  return resultat;
}

/** Les gestes de chaque base dont la transaction n'est pas finie. */
const enCours = new WeakMap<BaseLocale, Set<Promise<unknown>>>();

/** Garde la trace d'un geste tant que sa transaction n'est pas finie, réussie ou non. */
function suivre<T>(base: BaseLocale, geste: Promise<T>): Promise<T> {
  const gestes = enCours.get(base) ?? new Set();
  enCours.set(base, gestes);
  gestes.add(geste);
  const retirer = () => {
    gestes.delete(geste);
  };
  geste.then(retirer, retirer);
  return geste;
}

/**
 * Se résout quand plus aucune saisie ne s'écrit sur cette base. Une page qui se recharge avant perd
 * la dernière : une transaction lit puis écrit, et le navigateur annule celle qui n'est pas finie.
 * Ne rejette jamais : l'échec d'un geste regarde celui qui l'a lancé.
 */
export async function attendreLesSaisies(base: BaseLocale): Promise<void> {
  const gestes = enCours.get(base);
  while (gestes !== undefined && gestes.size > 0) await Promise.allSettled([...gestes]);
}

/** Change les saisies d'une fiche dans une seule transaction, par `changer`. */
function changerLesSaisies(
  base: BaseLocale,
  cle: string,
  changer: (avant: SaisiesDeFiche) => SaisiesDeFiche,
): Promise<SaisiesDeFiche> {
  const tx = base.transaction('etat', 'readwrite');
  const etat = tx.objectStore('etat') as unknown as MagasinEtat;
  const geste = dansLaTransaction(tx, async () => {
    const apres = changer(await lireDans(etat, cle));
    await ecrireDans(etat, cle, apres);
    return apres;
  });
  return suivre(base, geste);
}

/** Les saisies d'une fiche ; vides s'il n'y en a pas. */
export async function lireLesSaisies(
  base: BaseLocale,
  personne: string,
  cours: string,
  fiche: string,
): Promise<SaisiesDeFiche> {
  const entree = await base.get('etat', cleDesSaisies(personne, cours, fiche));
  return entree === undefined ? VIDES : lireSaisies(entree.valeur);
}

/**
 * Range la saisie `valeur` de l'élément, à l'heure `saisiA`. Une valeur qui n'est pas une saisie
 * (un texte vide) la retire. Une fiche rendue ne change plus.
 */
export function ecrireLaSaisie(
  base: BaseLocale,
  personne: string,
  cours: string,
  fiche: string,
  element: string,
  valeur: ValeurSaisie,
  saisiA: string,
): Promise<SaisiesDeFiche> {
  return changerLesSaisies(base, cleDesSaisies(personne, cours, fiche), (avant) => {
    if (avant.rendue) return avant;
    const { [element]: _ancienne, ...autres } = avant.elements;
    return {
      rendue: false,
      elements: estUneValeurSaisie(valeur) ? { ...autres, [element]: { valeur, saisiA } } : autres,
    };
  });
}

/** Retire la saisie de l'élément, même d'une fiche rendue : la question ouverte, jugée (F4-C3). */
export function retirerLaSaisie(
  base: BaseLocale,
  personne: string,
  cours: string,
  fiche: string,
  element: string,
): Promise<SaisiesDeFiche> {
  return changerLesSaisies(base, cleDesSaisies(personne, cours, fiche), (avant) => {
    const { [element]: _retiree, ...autres } = avant.elements;
    return { rendue: avant.rendue, elements: autres };
  });
}

/** « Abgeben » : la fiche est rendue, ses saisies ne changent plus. */
export function rendreLaFiche(
  base: BaseLocale,
  personne: string,
  cours: string,
  fiche: string,
): Promise<SaisiesDeFiche> {
  return changerLesSaisies(base, cleDesSaisies(personne, cours, fiche), (avant) => ({
    rendue: true,
    elements: avant.elements,
  }));
}

/** Efface les saisies d'une fiche : le ménage d'une fiche qui n'est plus au cours (F4-S5). */
export async function effacerLesSaisies(
  base: BaseLocale,
  personne: string,
  cours: string,
  fiche: string,
): Promise<void> {
  await base.delete('etat', cleDesSaisies(personne, cours, fiche));
}

/** Les fiches du cours qui ont des saisies de cette personne. */
export async function fichesAvecSaisies(
  base: BaseLocale,
  personne: string,
  cours: string,
): Promise<string[]> {
  const prefixe = cleDesSaisies(personne, cours, '');
  const cles = await base.getAllKeys('etat');
  return cles.filter((cle) => cle.startsWith(prefixe)).map((cle) => cle.slice(prefixe.length));
}

/** Une réponse jugée, à transformer en événement. */
export type Jugee = Jugement['jugees'][number];

/**
 * Juge les saisies de la fiche `feuille`, arrivée corrigée, et range le jugement **d'un seul
 * tenant** (F4-S7) : dans une même transaction, les saisies et le journal du cours sont relus, les
 * réponses jugées (fabriquées par `fabrique`) entrent au journal local et à la file, et les saisies
 * jugées ou écartées quittent `etat`. Deux jugements qui se croisent ne rangent jamais deux fois :
 * le second ne trouve plus de saisie, ou trouve la réponse anticipée déjà au journal. Rend les
 * événements rangés ; une erreur annule tout.
 *
 * Une fiche ni rendue ni répondue se remplit encore : elle n'est pas jugée, sauf si `rendre` dit que
 * l'apprenante la rend par ce geste (ancrage#241). Si la fiche n'était pas rendue, une réponse déjà
 * donnée ailleurs l'emporte sur la saisie du même élément.
 */
export async function jugerEtRanger(
  base: BaseLocale,
  personne: string,
  cours: string,
  feuille: { id: string; parties: readonly PartieDeFeuille[] },
  fabrique: (jugee: Jugee) => Evenement,
  rendre = false,
): Promise<Evenement[]> {
  const cle = cleDesSaisies(personne, cours, feuille.id);
  const tx = base.transaction(['evenements', 'file', 'etat'], 'readwrite');
  const etat = tx.objectStore('etat') as unknown as MagasinEtat;
  return dansLaTransaction(tx, async () => {
    const saisies = await lireDans(etat, cle);
    if (!saisies.rendue && Object.keys(saisies.elements).length === 0) return [];
    const journal = tx.objectStore('evenements');
    const rangees = await journal.index('par_cours').getAll([personne, cours]);
    const reponses = progressionDe(rangees.map(({ evenement }) => evenement)).filter(
      (e) => e.type === 'reponse',
    );
    const dejaAnticipees = new Set(
      reponses.filter((e) => e.resultat.mode === MODE_ANTICIPEE).map((e) => e.unite),
    );
    const repondues = new Set(reponses.map((e) => e.unite));
    if (!rendre && !saisies.rendue && correctionFermee(feuille, repondues)) return [];
    const jugement = jugerLesSaisies(feuille, saisies, saisies.rendue ? dejaAnticipees : repondues);
    const { jugees } = jugement;
    // Une question ouverte déjà jugée par l'apprenante n'a plus de saisie à garder (F4-E6).
    const gardees = Object.fromEntries(
      Object.entries(jugement.gardees).filter(([element]) => !repondues.has(element)),
    );
    const evenements = jugees.map(fabrique);
    if (!evenements.every((evenement) => schemaEvenement.safeParse(evenement).success)) {
      throw new Error("Réponse jugée invalide : rien n'a été rangé.");
    }
    const file = tx.objectStore('file');
    for (const evenement of evenements) {
      // Le journal ne fait que grandir (invariant 5) : un identifiant déjà rangé annule tout.
      if ((await journal.get([personne, evenement.id])) !== undefined) {
        throw new Error("Identifiant d'événement déjà au journal : rien n'a été rangé.");
      }
      const rangee = { personne, id: evenement.id, cours: evenement.cours, evenement };
      await Promise.all([journal.put(rangee), file.put(rangee)]);
    }
    // Jugée, la fiche n'a plus de saisie à garder, sauf celles des questions ouvertes (F4-C3).
    if (Object.keys(gardees).length === 0) await etat.delete(cle);
    else
      await etat.put({
        cle: cle as `saisies/${string}`,
        valeur: { rendue: rendre || saisies.rendue, elements: gardees },
      });
    return evenements;
  });
}
