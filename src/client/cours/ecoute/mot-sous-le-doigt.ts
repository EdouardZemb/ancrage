/*
 * Le mot que le doigt touche dans la page (LG3-D8), et ceux qu'un écran montre (LG3-D9). Le navigateur
 * rend le caractère le plus proche du doigt, même dans une marge : le mot ne compte que si le doigt est
 * sur lui. Le texte d'un bloc se lit entier, même coupé par du gras : la phrase dit la langue d'un mot
 * qui s'écrit pareil dans les deux.
 */
import { motADire, motsADire, type TableDesMots } from '../../../domaine/ecoute/mots.js';

/** Ce qui a déjà son geste : le toucher y garde le sien. */
const AVEC_UN_GESTE =
  'a, button, input, select, textarea, label, summary, dialog, svg, [role="button"], [contenteditable]';
/** Ce que l'écran ne montre pas comme un texte du cours. */
const SANS_MOTS = '.hors-ecran, dialog, input, select, textarea, svg, [data-sans-mots]';
/** Ce qu'on accorde autour d'un mot, en pixels : un doigt n'est pas un curseur. */
const MARGE = 6;

/** Le bloc de texte d'un nœud : son premier ancêtre qui n'est pas au fil du texte. */
function blocDe(noeud: Node): Element | null {
  let element = noeud.parentElement;
  while (element !== null && getComputedStyle(element).display === 'inline') {
    element = element.parentElement;
  }
  return element;
}

const textesDe = (racine: Node): Text[] => {
  const marcheur = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT);
  const textes: Text[] = [];
  while (marcheur.nextNode()) textes.push(marcheur.currentNode as Text);
  return textes;
};

/** L'étendue de la page qui va du caractère `debut` au caractère `fin` d'un bloc. */
export function etendue(bloc: Element, debut: number, fin: number): Range {
  const plage = document.createRange();
  let avant = 0;
  for (const texte of textesDe(bloc)) {
    const apres = avant + texte.length;
    if (debut >= avant && debut < apres) plage.setStart(texte, debut - avant);
    if (fin > avant && fin <= apres) plage.setEnd(texte, fin - avant);
    avant = apres;
  }
  return plage;
}

/** Le caractère le plus proche d'un point ; Safari d'avant n'a que le second nom. */
function placeAuPoint(x: number, y: number): { noeud: Node; place: number } | undefined {
  const page = document as Document & {
    caretPositionFromPoint?: (x: number, y: number) => CaretPosition | null;
  };
  const position = page.caretPositionFromPoint?.(x, y);
  if (position) return { noeud: position.offsetNode, place: position.offset };
  const plage = page.caretRangeFromPoint?.(x, y);
  return plage ? { noeud: plage.startContainer, place: plage.startOffset } : undefined;
}

/** Le mot à dire sous le point, et son étendue ; `undefined` s'il n'y en a pas. */
export function motAuPoint(
  cible: Element,
  x: number,
  y: number,
  table: TableDesMots,
): { mot: string; plage: Range } | undefined {
  if (cible.closest(AVEC_UN_GESTE) !== null) return undefined;
  const lieu = placeAuPoint(x, y);
  if (lieu?.noeud.nodeType !== Node.TEXT_NODE) return undefined;
  const bloc = blocDe(lieu.noeud);
  if (bloc === null || bloc.closest(SANS_MOTS) !== null) return undefined;
  const avant = document.createRange();
  avant.setStart(bloc, 0);
  avant.setEnd(lieu.noeud, lieu.place);
  const trouve = motADire(bloc.textContent ?? '', avant.toString().length, table);
  if (trouve === undefined) return undefined;
  const plage = etendue(bloc, trouve.debut, trouve.fin);
  const dessus = [...plage.getClientRects()].some(
    ({ left, right, top, bottom }) =>
      x >= left - MARGE && x <= right + MARGE && y >= top - MARGE && y <= bottom + MARGE,
  );
  return dessus ? { mot: trouve.mot, plage } : undefined;
}

/** Les mots à dire que montre `racine`, chacun une fois, dans l'ordre de la lecture. */
export function motsAffiches(racine: Element, table: TableDesMots): string[] {
  const blocs = new Set<Element>();
  for (const texte of textesDe(racine)) {
    const bloc = blocDe(texte);
    if (bloc === null || bloc.closest(SANS_MOTS) !== null) continue;
    if (bloc.checkVisibility?.() === false) continue;
    blocs.add(bloc);
  }
  const mots = new Map<string, string>();
  for (const bloc of blocs) {
    // Un bloc qui en contient d'autres ne compte que pour ce qu'il écrit lui-même.
    const texte = textesDe(bloc)
      .filter((chacun) => blocDe(chacun) === bloc)
      .map(({ data }) => data)
      .join('');
    for (const { mot } of motsADire(texte, table)) {
      if (!mots.has(mot.toLowerCase())) mots.set(mot.toLowerCase(), mot);
    }
  }
  return [...mots.values()];
}

const MARQUE = 'mot-dit';

/** Marque l'étendue d'une surbrillance, qui ne touche pas à la page ; rend ce qui l'ôte. */
export function surligner(plage: Range): () => void {
  const marques = (globalThis.CSS as typeof CSS | undefined)?.highlights;
  if (marques === undefined) return () => undefined;
  const marque = new Highlight(plage);
  marques.set(MARQUE, marque);
  return () => {
    if (marques.get(MARQUE) === marque) marques.delete(MARQUE);
  };
}
