/*
 * Le lecteur des sons courts d'un cours de langue (LG3-D11) : un mot touché, une réponse, la voix de la
 * personne. Un seul son à la fois, par l'interface audio de la page, que l'iPhone fait taire avec son
 * bouton silencieux. Elle dort tant qu'un geste ne l'a pas réveillée, et un son qui ne peut pas partir
 * tout de suite ne part pas plus tard.
 */
import { FREQUENCE } from '../../../domaine/voix/spectre.js';

/** Ce qu'on laisse à l'interface pour se réveiller. */
const REVEIL_MS = 400;
/** Sans son à jouer, avant qu'elle se rendorme, et cesse d'occuper le téléphone : un casque en a encore un bout à jouer. */
const SOMMEIL_MS = 2000;
/** Une voix dite loin du micro remonte à ce niveau ; un souffle, non. */
const NIVEAU = 0.8;
const SOUFFLE = 0.02;

let contexte: AudioContext | undefined;
let source: AudioBufferSourceNode | undefined;
let sommeil: ReturnType<typeof setTimeout> | undefined;
/** Le rang du dernier son demandé : un son dépassé pendant son chargement ne se joue pas. */
let rang = 0;

function leContexte(): AudioContext | undefined {
  if (contexte === undefined && 'AudioContext' in globalThis) contexte = new AudioContext();
  return contexte;
}

function rendormirBientot(): void {
  clearTimeout(sommeil);
  sommeil = setTimeout(() => {
    if (source === undefined) contexte?.suspend().catch(() => undefined);
  }, SOMMEIL_MS);
}

/** Réveille l'interface : à appeler pendant un geste, l'iPhone ne l'accepte que là. */
export function reveiller(): void {
  // Un refus laisse la page muette, rien de plus.
  leContexte()
    ?.resume()
    .catch(() => undefined);
  rendormirBientot();
}

/** Arrête le son en cours, et celui qui se charge. */
export function taire(): void {
  rang += 1;
  const arretee = source;
  source = undefined;
  arretee?.stop();
  rendormirBientot();
}

async function estReveille(audio: AudioContext): Promise<boolean> {
  if (audio.state === 'running') return true;
  const attente = new Promise((fin) => setTimeout(fin, REVEIL_MS));
  await Promise.race([audio.resume(), attente]);
  return (audio.state as AudioContextState) === 'running';
}

async function lire(
  tampon: (audio: AudioContext) => AudioBuffer | Promise<AudioBuffer>,
): Promise<boolean> {
  taire();
  const mien = rang;
  const audio = leContexte();
  if (audio === undefined) return false;
  try {
    const pret = await tampon(audio);
    // Réveillée après le chargement : pendant une longue attente, elle a pu se rendormir.
    if (mien !== rang || !(await estReveille(audio)) || mien !== rang) return false;
    const jouee = audio.createBufferSource();
    jouee.buffer = pret;
    jouee.connect(audio.destination);
    source = jouee;
    await new Promise<void>((fin) => {
      jouee.onended = () => fin();
      jouee.start();
    });
    if (mien !== rang) return false;
    source = undefined;
    rendormirBientot();
    return true;
  } catch {
    return false;
  }
}

/**
 * Joue un son du cours, peut-être encore en chargement ; vrai s'il a été joué jusqu'au bout. Un autre son ou
 * `taire` pendant le chargement l'annulent. Le décodage vide le tampon qu'on lui donne : il en reçoit une copie.
 */
export function jouer(son: Uint8Array | Promise<Uint8Array | undefined>): Promise<boolean> {
  return lire(async (audio) => {
    const charge = await son;
    if (charge === undefined) throw new Error('son absent');
    return audio.decodeAudioData(new Uint8Array(charge).buffer);
  });
}

/** Joue la voix de la personne, telle que le micro l'a prise, à un niveau qui s'entend. */
export function jouerLaVoix(voix: Float32Array): Promise<boolean> {
  return lire((audio) => {
    const sommet = voix.reduce((max, x) => Math.max(max, Math.abs(x)), 0);
    const gain = sommet < SOUFFLE ? 1 : NIVEAU / sommet;
    const tampon = audio.createBuffer(1, Math.max(1, voix.length), FREQUENCE);
    tampon.getChannelData(0).set(voix.map((x) => x * gain));
    return tampon;
  });
}
