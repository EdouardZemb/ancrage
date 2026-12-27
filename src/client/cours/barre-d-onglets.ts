/*
 * Le défilement de la barre des onglets (R40). Sur un téléphone, la barre défile à l'horizontale :
 * l'onglet choisi (par son adresse, ou par un bouton d'un autre onglet) y est ramené en réglant le
 * `scrollLeft` de la barre elle-même. Jamais de `scrollIntoView` ni de `focus()` : Chromium y
 * déplace le point de départ de la navigation au clavier, et le Tab suivant sauterait l'en-tête et
 * l'onglet choisi.
 *
 * Tant que des onglets restent hors de vue d'un côté, la barre s'y estompe (U2-D24) : son état se
 * lit ici, s'écrit sur elle dans `data-estompe`, et la feuille de style en fait un masque. L'onglet
 * choisi n'entre pas dans un bord estompé, ni celui qui prend le focus.
 */
import { useCallback, useEffect, useRef } from 'preact/hooks';

/**
 * La largeur du bord estompé, en pixels : celle du masque de la feuille de style, qu'un test tient
 * égale.
 */
export const BORD_ESTOMPE = 24;

/** Un défilement s'arrête à une fraction de pixel de son bout : à un pixel près, il y est. */
const A_UN_PIXEL_PRES = 1;

/** Ce qu'il faut savoir de la barre : son défilement, sa largeur visible et celle de ses onglets. */
export interface BarreQuiDefile {
  scrollLeft: number;
  clientWidth: number;
  scrollWidth: number;
}

/**
 * Ce qu'il faut savoir d'un onglet : sa place dans la barre, mesurée depuis le début de la barre,
 * quel que soit son défilement. Au sous-pixel près : `offsetLeft` et `offsetWidth` sont arrondis au
 * pixel, et l'onglet ramené au bord pouvait rester rogné d'une fraction de pixel.
 */
export interface PlaceDeLOnglet {
  debut: number;
  largeur: number;
}

/** La place de l'onglet dans la barre, d'après leurs cadres à l'écran. */
export function placeDansLaBarre(barre: HTMLElement, onglet: HTMLElement): PlaceDeLOnglet {
  const cadre = onglet.getBoundingClientRect();
  const bord = barre.getBoundingClientRect().left + barre.clientLeft;
  return { debut: cadre.left - bord + barre.scrollLeft, largeur: cadre.width };
}

/** Le dernier défilement possible de la barre : zéro si elle tient entière. */
function finDuDefilement(barre: BarreQuiDefile): number {
  return barre.scrollWidth - barre.clientWidth;
}

/** Les côtés de la barre où des onglets restent hors de vue. */
export interface BordDeLaBarre {
  debut: boolean;
  fin: boolean;
}

/** De quel côté la barre s'estompe : là où elle peut encore défiler de plus d'un pixel. */
export function bordDeLaBarre(barre: BarreQuiDefile): BordDeLaBarre {
  return {
    debut: barre.scrollLeft > A_UN_PIXEL_PRES,
    fin: barre.scrollLeft < finDuDefilement(barre) - A_UN_PIXEL_PRES,
  };
}

/**
 * Le `scrollLeft` qui montre l'onglet entier hors des bords estompés, en bougeant le moins possible
 * (comme « nearest ») : inchangé s'il s'y voit déjà ; sinon l'onglet s'arrête à `BORD_ESTOMPE` du
 * côté où des onglets restent, et au bord même du côté où il n'en reste pas. Un onglet trop large
 * pour tenir entre les deux bords montre son début. Le défilement s'arrondit vers l'extérieur de
 * l'onglet : aucune fraction de pixel n'en entre dans un bord.
 */
export function defilementPourVoir(barre: BarreQuiDefile, onglet: PlaceDeLOnglet): number {
  const { debut, largeur } = onglet;
  const fin = debut + largeur;
  const dernier = finDuDefilement(barre);
  const estompe = bordDeLaBarre(barre);
  const visibleDepuis = barre.scrollLeft + (estompe.debut ? BORD_ESTOMPE : 0);
  const visibleJusque = barre.scrollLeft + barre.clientWidth - (estompe.fin ? BORD_ESTOMPE : 0);
  if (debut >= visibleDepuis && fin <= visibleJusque) return barre.scrollLeft;
  if (debut < visibleDepuis || largeur > barre.clientWidth - 2 * BORD_ESTOMPE) {
    const vers = Math.floor(debut - BORD_ESTOMPE);
    return vers <= A_UN_PIXEL_PRES ? 0 : vers;
  }
  const vers = Math.ceil(fin - barre.clientWidth + BORD_ESTOMPE);
  return vers >= dernier - A_UN_PIXEL_PRES ? dernier : vers;
}

/** Ramène `onglet` dans la barre, hors de ses bords estompés, par le seul défilement de la barre. */
function ramener(barre: HTMLElement, onglet: HTMLElement): void {
  barre.scrollLeft = defilementPourVoir(barre, placeDansLaBarre(barre, onglet));
}

/** Ramène dans la barre son onglet choisi, si elle en a un. */
export function ramenerLOngletChoisi(barre: HTMLElement): void {
  const choisi = barre.querySelector<HTMLElement>('[aria-selected="true"]');
  if (choisi) ramener(barre, choisi);
}

/**
 * Suit la barre tant qu'elle est à l'écran. Rend de quoi tout arrêter.
 *
 * Le côté où elle s'estompe s'écrit sur elle : `data-estompe` vaut « debut », « fin » ou
 * « debut fin », et manque quand rien n'est hors de vue. Il se relit quand la barre défile et quand
 * ses onglets changent (leur nombre, leur texte).
 *
 * Quand sa taille change (un téléphone tourné) et quand les polices sont arrivées, qui élargissent
 * les onglets sans que rien d'autre ne le dise, l'onglet choisi n'est plus où il a été ramené : il
 * l'est de nouveau, puis le bord se relit.
 *
 * Un onglet qui prend le focus est ramené de même : atteint au clavier, le navigateur le laisse
 * rogné s'il est en partie visible, et son anneau avec lui.
 */
export function suivreLaBarre(barre: HTMLElement): () => void {
  const relire = (): void => {
    const { debut, fin } = bordDeLaBarre(barre);
    const etat = [debut ? 'debut' : '', fin ? 'fin' : ''].filter((cote) => cote !== '').join(' ');
    if (etat === '') barre.removeAttribute('data-estompe');
    else barre.dataset.estompe = etat;
  };
  const replacer = (): void => {
    ramenerLOngletChoisi(barre);
    relire();
  };
  const voirLeFocus = ({ target }: FocusEvent): void => {
    if (target instanceof HTMLElement && target !== barre) ramener(barre, target);
  };
  relire();
  barre.addEventListener('scroll', relire, { passive: true });
  barre.addEventListener('focusin', voirLeFocus);
  const taille = new ResizeObserver(replacer);
  taille.observe(barre);
  const onglets = new MutationObserver(relire);
  onglets.observe(barre, { childList: true, subtree: true, characterData: true });
  // `document.fonts` manque à de vieux navigateurs : le premier relevé leur suffit. Cette attente
  // ne s'annule pas : elle regarde si la barre est encore suivie.
  let suivie = true;
  void (document.fonts as FontFaceSet | undefined)?.ready.then(() => {
    if (suivie) replacer();
  });
  return () => {
    suivie = false;
    barre.removeEventListener('scroll', relire);
    barre.removeEventListener('focusin', voirLeFocus);
    taille.disconnect();
    onglets.disconnect();
  };
}

/**
 * La barre d'un écran : rend la référence à poser sur elle. Elle est suivie tant qu'elle est
 * montée, et son onglet choisi y est ramené quand `choisi` change. Par sa référence et non par un
 * effet : une barre démontée puis remontée (un droit retiré, puis rendu) est suivie de nouveau.
 */
export function useBarreDOnglets(choisi: string): (barre: HTMLElement | null) => void {
  const barre = useRef<HTMLElement | null>(null);
  const arreter = useRef<(() => void) | undefined>(undefined);
  // `choisi` déclenche : c'est sur la barre que l'onglet choisi se lit.
  useEffect(() => {
    if (barre.current) ramenerLOngletChoisi(barre.current);
  }, [choisi]);
  return useCallback((element: HTMLElement | null) => {
    arreter.current?.();
    arreter.current = element ? suivreLaBarre(element) : undefined;
    barre.current = element;
  }, []);
}
