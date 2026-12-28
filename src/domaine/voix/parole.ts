/*
 * Trouver la voix dans un son (lot E2, E2-D3). Un silence donné au modèle ressemble à tout : il se
 * reconnaît ici, avant lui. Une voix est nettement plus forte que le fond du même son, et dure plus
 * qu'un choc.
 */
import { FREQUENCE } from './spectre.js';

/** Un son se lit par tranches de 20 ms. */
const TRANCHE = FREQUENCE / 50;
/** Sous ce niveau, un son est un silence, quel que soit le fond. */
const NIVEAU_MINIMAL = 0.005;
/** Une voix est au moins trois fois plus forte que le fond. */
const AU_DESSUS_DU_FOND = 3;
/** Une voix dure au moins 120 ms ; un choc, moins. */
const TRANCHES_MINIMALES = 6;
/** Gardé avant et après la voix, pour ses consonnes douces : 300 ms. */
const MARGE = FREQUENCE * 0.3;

/** Le niveau de chaque tranche, sa moyenne quadratique. */
function niveaux(son: Float32Array): number[] {
  return Array.from({ length: Math.floor(son.length / TRANCHE) }, (_, i) => {
    const tranche = son.subarray(i * TRANCHE, (i + 1) * TRANCHE);
    return Math.sqrt(tranche.reduce((somme, v) => somme + v * v, 0) / TRANCHE);
  });
}

/**
 * La part du son où quelqu'un parle, avec une marge ; `undefined` si personne ne parle. Le fond est le
 * niveau du dixième le plus calme du son.
 */
export function parole(son: Float32Array): Float32Array | undefined {
  const parTranche = niveaux(son);
  const fond = parTranche.toSorted((a, b) => a - b)[Math.floor(parTranche.length / 10)] ?? 0;
  const seuil = Math.max(NIVEAU_MINIMAL, fond * AU_DESSUS_DU_FOND);
  const fortes = parTranche.flatMap((niveau, i) => (niveau > seuil ? [i] : []));
  if (fortes.length < TRANCHES_MINIMALES) return undefined;
  const debut = Math.max(0, fortes[0] * TRANCHE - MARGE);
  return son.subarray(debut, (fortes[fortes.length - 1] + 1) * TRANCHE + MARGE);
}
