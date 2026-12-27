/*
 * Une question se tient entre le haut de l'écran et la barre de réponse (U2-D17). Son bloc est ce
 * qu'elle rend au-dessus de la barre : ni le signalement ni la ligne des touches n'en sont, et une
 * barre rendue dans son élément ne compte pas dans son étendue. Sur un écran tactile, quand il
 * dépasse sous la barre ou sous l'écran, la page défile juste assez pour qu'il tienne.
 */

import type { RefObject } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { PLACE_DE_LA_BARRE } from './composants-cours.js';
import { useCours } from './contexte-cours.js';

/** L'écran tactile sans souris : la règle sous laquelle la feuille de style fixe la barre. */
export const ECRAN_TACTILE = '(hover: none) and (pointer: coarse)';

/**
 * Le temps pendant lequel la page suit le bloc après un moment neuf, et celui pendant lequel un
 * bloc qu'elle vient de déplacer porte sa marque (U2-D15).
 */
const DELAI_DU_BLOC_MS = 400;

/** Un haut et un bas, mesurés dans l'écran. */
export interface Etendue {
  haut: number;
  bas: number;
}

/**
 * Ce que la page montre d'un bloc. `haut`, à l'arrivée de la question : son haut, où la lecture
 * commence. La page y revient s'il est sorti par le haut, que le bloc tienne ou non : la question
 * d'avant a pu l'emmener plus bas. Ensuite, par défaut, `en-place` : son haut encore, sans que la
 * page remonte jamais. Ou `fin`, pour une question dont le verdict paraît à la fin du bloc et ne
 * se lit nulle part ailleurs (un schéma) : la page va jusqu'à sa fin.
 */
export type Montre = 'haut' | 'en-place' | 'fin';

/**
 * De combien la page défile pour que `bloc` tienne dans `place` : rien s'il ne dépasse pas sous
 * elle ; sinon juste assez, au pixel du dessus, pour que sa fin vienne au bas de la place. Un bloc
 * plus haut que la place n'y tient pas : `montre` dit ce qu'il en montre. Un bloc qui tient, mais
 * dont le haut est sorti par le haut d'un pixel au moins, y est ramené à son arrivée.
 */
export function defilementDuBloc(bloc: Etendue, place: Etendue, montre: Montre): number {
  if (bloc.bas <= place.bas) {
    const sorti = Math.ceil(bloc.haut - place.haut);
    return montre === 'haut' && sorti < 0 ? sorti : 0;
  }
  const jusquALaFin = Math.ceil(bloc.bas - place.bas);
  if (montre === 'fin') return jusquALaFin;
  const jusquAuHaut = Math.min(jusquALaFin, Math.floor(bloc.haut - place.haut));
  return montre === 'haut' ? jusquAuHaut : Math.max(0, jusquAuHaut);
}

/** Ce que le bloc porte sans que cela compte dans son étendue. */
const HORS_DE_L_ETENDUE = '.barre-reponse, .hors-ecran';

/**
 * L'étendue de ce que porte `bloc`, qui n'a pas de boîte à lui. N'y comptent ni un élément sans
 * hauteur, ni une barre de réponse rendue entre deux éléments du bloc, qui est au bas de l'écran,
 * ni l'annonce d'un lecteur d'écran, hors du flux : dans une grille, elle se mesure en haut de la
 * grille, loin de la question.
 */
export function etendueDe(bloc: HTMLElement): Etendue | undefined {
  let etendue: Etendue | undefined;
  for (const enfant of bloc.children) {
    if (enfant.matches(HORS_DE_L_ETENDUE)) continue;
    const { top, bottom, height } = enfant.getBoundingClientRect();
    if (height === 0) continue;
    etendue = {
      haut: Math.min(etendue?.haut ?? top, top),
      bas: Math.max(etendue?.bas ?? bottom, bottom),
    };
  }
  return etendue;
}

/** Une longueur en pixels lue dans un style ; zéro si elle n'y est pas. */
function pixels(valeur: string): number {
  const nombre = Number.parseFloat(valeur);
  return Number.isFinite(nombre) ? nombre : 0;
}

/**
 * La place d'une question dans l'écran : sous la marge de défilement du haut de la page, que pose
 * le relais du staging pour sa bande fixe, et au-dessus de la place gardée à la barre de réponse.
 */
export function placeDansLEcran(): Etendue {
  const racine = document.documentElement;
  return {
    haut: pixels(getComputedStyle(racine).getPropertyValue('scroll-padding-top')),
    bas: window.innerHeight - pixels(racine.style.getPropertyValue(PLACE_DE_LA_BARRE)),
  };
}

/**
 * Rend la référence du bloc d'une question, un élément sans boîte (`bloc-question`). Quand la
 * `question` change (elle arrive), quand son `etat` change (sa carte se retourne, son verdict
 * paraît) et quand l'encart des nouveautés se referme, la page défile si le bloc dépasse sous la
 * barre ou sous l'écran. Elle suit encore le bloc pendant 400 ms : ce qui se charge après coup
 * au-dessus de lui le pousse de quelques pixels. Sans écran tactile, rien ne bouge ; sous l'encart
 * des nouveautés non plus (U2-D3). La première fois que la page place une question, elle arrive,
 * l'encart refermé compris ; `ensuite` dit ce qu'un bloc trop haut montre aux moments suivants,
 * et peut dépendre de l'état : un schéma reposé sans réponse y arrive de nouveau.
 *
 * À appeler par le composant qui rend aussi la barre : ses effets passent après ceux de ses
 * enfants, donc après la lecture de la hauteur de la barre (U2-D14). C'est la page qui défile,
 * jamais `scrollIntoView` ni `focus()`. Le bloc déplacé porte la marque `data-deplace` pendant
 * 400 ms : la feuille de style y rend sourd le dessin d'un schéma à toucher (U2-D15).
 */
export function useBlocDeQuestion(
  question: string,
  etat: string,
  ensuite: Montre = 'en-place',
): RefObject<HTMLDivElement | null> {
  const bloc = useRef<HTMLDivElement>(null);
  /** La dernière question placée : une autre arrive, la même change d'état. */
  const placee = useRef<string | undefined>(undefined);
  const { encartOuvert } = useCours();
  // `etat` n'est pas lu : c'est son changement qui replace la question.
  useLayoutEffect(() => {
    const element = bloc.current;
    if (element === null || encartOuvert) return;
    if (!window.matchMedia(ECRAN_TACTILE).matches) return;
    const montre = placee.current === question ? ensuite : 'haut';
    placee.current = question;
    let marque: ReturnType<typeof setTimeout> | undefined;
    const retirerLaMarque = () => {
      clearTimeout(marque);
      delete element.dataset.deplace;
    };
    const placer = () => {
      const etendue = etendueDe(element);
      if (etendue === undefined) return;
      const defilement = defilementDuBloc(etendue, placeDansLEcran(), montre);
      if (defilement === 0) return;
      window.scrollTo(0, window.scrollY + defilement);
      clearTimeout(marque);
      element.dataset.deplace = '';
      marque = setTimeout(retirerLaMarque, DELAI_DU_BLOC_MS);
    };
    placer();
    // La hauteur du corps de la page change avec tout ce qui grandit au-dessus du bloc ou en lui.
    const observateur = new ResizeObserver(placer);
    observateur.observe(document.body);
    const suivi = setTimeout(() => observateur.disconnect(), DELAI_DU_BLOC_MS);
    return () => {
      observateur.disconnect();
      clearTimeout(suivi);
      retirerLaMarque();
    };
  }, [question, etat, ensuite, encartOuvert]);
  return bloc;
}
