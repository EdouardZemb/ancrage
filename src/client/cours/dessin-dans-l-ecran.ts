/*
 * Le dessin d'une question de schéma rétrécit pour que la question tienne dans l'écran (U2-D18) :
 * sur un écran tactile, quand le bloc de la question dépasse la place qu'elle a, le dessin perd ce
 * qui dépasse, jamais plus qu'une part de sa taille : le quart quand ses repères se lisent, le
 * dixième quand ils se touchent. Sa taille est fixée à l'arrivée de la question.
 */

import type { RefObject } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { ECRAN_TACTILE, etendueDe, placeDansLEcran } from './bloc-de-question.js';

/** La part de sa taille que garde un dessin dont les repères se lisent : ils restent lisibles. */
export const PART_A_LIRE = 0.75;
/** Celle que garde un dessin dont les repères se touchent : ils restent sous le doigt. */
export const PART_A_TOUCHER = 0.9;

/**
 * La largeur à donner au `dessin` pour qu'un bloc haut de `bloc` tienne dans une place haute de
 * `place` : aucune s'il y tient. Sinon, celle qui retire à sa hauteur ce dont le bloc dépasse, au
 * pixel du dessous, sans passer sous la `partGardee` de sa taille. Un dessin garde ses
 * proportions : sa hauteur suit sa largeur.
 */
export function largeurDuDessin(
  dessin: { largeur: number; hauteur: number },
  bloc: number,
  place: number,
  partGardee: number,
): number | undefined {
  const depassement = bloc - place;
  if (depassement <= 0 || dessin.hauteur <= 0) return undefined;
  const part = Math.max(partGardee, (dessin.hauteur - depassement) / dessin.hauteur);
  return Math.floor(dessin.largeur * part);
}

/**
 * Rend la référence de la carte qui porte le dessin d'une question de schéma. Sur un écran tactile,
 * quand la `question` arrive, si son bloc dépasse la place qu'elle a entre le haut de l'écran et la
 * barre (U2-D17), le dessin reçoit une largeur plus petite, jamais sous la `partGardee` de la
 * sienne. Cette taille ne change pas avant la question suivante, verdict compris : le dessin ne
 * bouge pas sous les yeux.
 *
 * À appeler avant `useBlocDeQuestion` : les effets d'un composant passent dans l'ordre de leur
 * appel, et la page place la question sur son dessin déjà rétréci.
 */
export function useDessinDansLEcran(
  question: string,
  partGardee: number,
): RefObject<HTMLDivElement | null> {
  const carte = useRef<HTMLDivElement>(null);
  // `question` n'est pas lue : c'est son changement qui refait la mesure, sur le dessin entier.
  useLayoutEffect(() => {
    const dessin = carte.current?.querySelector<SVGElement>('.sv');
    const bloc = carte.current?.parentElement;
    if (dessin == null || bloc == null) return;
    if (!window.matchMedia(ECRAN_TACTILE).matches) return;
    const etendue = etendueDe(bloc);
    if (etendue === undefined) return;
    const { width, height } = dessin.getBoundingClientRect();
    const place = placeDansLEcran();
    const largeur = largeurDuDessin(
      { largeur: width, hauteur: height },
      etendue.bas - etendue.haut,
      place.bas - place.haut,
      partGardee,
    );
    if (largeur === undefined) return;
    dessin.style.maxWidth = `${largeur}px`;
    return () => {
      dessin.style.maxWidth = '';
    };
  }, [question, partGardee]);
  return carte;
}
