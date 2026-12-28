/*
 * Le modèle de reconnaissance sur l'appareil (ADR-0023) : pris à la demande, vérifié, rangé dans un
 * cache à lui, effacé d'un bouton. Le service worker n'y touche pas ; la déconnexion l'efface avec les
 * autres caches (`session-locale.ts`).
 */
import type { DescriptionDuModele } from '../api.js';

const CACHE = 'ancrage-voix';
const DESCRIPTION = '/api/voix';
const MODELE = '/api/voix/modele';

/** Un modèle prêt à servir : ses octets, et ses jetons. */
export interface ModeleGarde {
  octets: ArrayBuffer;
  jetons: string;
}

/** Le modèle reçu n'est pas celui qu'annonce le serveur. */
export class ModeleAbime extends Error {}

/** L'appareil sait enregistrer une voix, ranger le modèle et le faire tourner. */
export const appareilCapable = (): boolean =>
  'caches' in globalThis &&
  'Worker' in globalThis &&
  'WebAssembly' in globalThis &&
  'MediaRecorder' in globalThis &&
  'OfflineAudioContext' in globalThis &&
  navigator.mediaDevices !== undefined;

/** La description du modèle rangé ; `undefined` s'il n'y en a pas. */
export async function descriptionGardee(): Promise<DescriptionDuModele | undefined> {
  const reponse = await (await caches.open(CACHE)).match(DESCRIPTION);
  return reponse?.json();
}

/** Le modèle rangé ; `undefined` s'il n'y en a pas. */
export async function modeleGarde(): Promise<ModeleGarde | undefined> {
  const [description, modele] = await Promise.all([
    descriptionGardee(),
    caches.open(CACHE).then((cache) => cache.match(MODELE)),
  ]);
  if (description === undefined || modele === undefined) return undefined;
  return { octets: await modele.arrayBuffer(), jetons: description.jetons };
}

const enHexadecimal = (octets: ArrayBuffer): string =>
  [...new Uint8Array(octets)].map((octet) => octet.toString(16).padStart(2, '0')).join('');

/** Le corps d'une réponse, lu au fil de l'eau. `surAvance` reçoit la part lue, de 0 à 1. */
async function lireLeCorps(
  reponse: Response,
  taille: number,
  surAvance: (part: number) => void,
): Promise<Uint8Array<ArrayBuffer>> {
  const octets = new Uint8Array(taille);
  let lus = 0;
  const lecteur = reponse.body?.getReader();
  for (;;) {
    const { done, value } = (await lecteur?.read()) ?? { done: true, value: undefined };
    if (done || value === undefined) break;
    if (lus + value.length > taille) throw new ModeleAbime();
    octets.set(value, lus);
    lus += value.length;
    surAvance(lus / taille);
  }
  return octets;
}

/**
 * Prend le modèle au serveur et le range. Rejette sans réseau, ou si le fichier reçu n'est pas le bon ;
 * rien n'est alors rangé. La description se range en dernier : sans elle, le modèle n'est pas là.
 */
export async function prendreLeModele(
  description: DescriptionDuModele,
  surAvance: (part: number) => void,
  recuperer: typeof fetch = fetch,
): Promise<void> {
  const reponse = await recuperer(MODELE);
  if (!reponse.ok) throw new Error(`modèle : ${reponse.status}`);
  const octets = await lireLeCorps(reponse, description.taille, surAvance);
  const empreinte = enHexadecimal(await crypto.subtle.digest('SHA-256', octets));
  if (empreinte !== description.empreinte) throw new ModeleAbime();
  const cache = await caches.open(CACHE);
  await cache.put(MODELE, new Response(octets));
  await cache.put(DESCRIPTION, Response.json(description));
}

export async function effacerLeModele(): Promise<void> {
  await caches.delete(CACHE);
}
