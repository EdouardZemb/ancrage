/*
 * Les mots affichés d'un cours de langue, qu'on touche pour les entendre (lot LG3) : où est le mot sous le
 * doigt, et se dit-il là où il est. Le client et le serveur lisent ces règles ; lesquels ont un son, le
 * serveur seul le décide (`mots-du-cours.ts`).
 */

/** Un mot trouvé dans un texte : sa forme écrite, et sa place. */
export interface MotEcrit {
  mot: string;
  debut: number;
  fin: number;
}

/**
 * Les mots d'un texte. Une terminaison (« -st ») ou un mot à trou (« wohn___ ») n'en est pas un ; un trait
 * d'union ou une apostrophe entre deux lettres ne coupe pas le mot.
 */
export function motsDe(texte: string): MotEcrit[] {
  const motif =
    /(?<![\p{L}\p{M}\p{N}_’'-])\p{L}(?:[\p{L}\p{M}’'-]*[\p{L}\p{M}])?(?![\p{L}\p{M}\p{N}_-])/gu;
  return [...texte.matchAll(motif)].map(({ 0: mot, index }) => ({
    mot,
    debut: index,
    fin: index + mot.length,
  }));
}

/** La forme sous laquelle un mot se cherche : sans majuscule, avec une seule apostrophe, « ß » en « ss ». */
export function formeDuMot(mot: string): string {
  return mot.normalize('NFC').toLowerCase().replaceAll('’', "'").replaceAll('ß', 'ss');
}

/** Ce que la table des mots d'un cours dit d'un mot, par sa forme ; absent, il reste muet. */
export type TableDesMots = ReadonlyMap<string, { ambigu: boolean }>;

/**
 * Les passages d'un texte : ce que séparent la fin d'une phrase, un guillemet, une parenthèse ou un tiret.
 */
export function passagesDe(texte: string): string[] {
  return texte.split(/[«»„“”"()[\]–—:;.!?…\n]/u);
}

/** Le passage de `texte` où est la place `a`. */
export function passageAutour(texte: string, a: number): string {
  const [apres] = passagesDe(texte.slice(a));
  return `${passagesDe(texte.slice(0, a)).at(-1)}${apres}`;
}

/**
 * Vrai si un passage est dans la langue apprise : trois mots sur cinq ont leur place dans la table, et l'un
 * d'eux au moins ne s'écrit que dans cette langue.
 */
function estAppris(passage: string, table: TableDesMots): boolean {
  const entrees = motsDe(passage).map(({ mot }) => table.get(formeDuMot(mot)));
  const connus = entrees.filter((entree) => entree !== undefined);
  return connus.some(({ ambigu }) => !ambigu) && connus.length >= 0.6 * entrees.length;
}

/**
 * Le mot de `texte` qui se dit à la place `a` ; `undefined` s'il n'y en a pas, s'il n'a pas de son, ou s'il
 * s'écrit pareil dans l'autre langue et que rien autour ne dit qu'on l'apprend (LG3-D3).
 */
export function motADire(texte: string, a: number, table: TableDesMots): MotEcrit | undefined {
  const trouve = motsDe(texte).find(({ debut, fin }) => debut <= a && a <= fin);
  if (trouve === undefined) return undefined;
  const entree = table.get(formeDuMot(trouve.mot));
  if (entree === undefined) return undefined;
  return !entree.ambigu || estAppris(passageAutour(texte, trouve.debut), table)
    ? trouve
    : undefined;
}

/** Tous les mots de `texte` qui se disent là où ils sont, dans l'ordre. */
export function motsADire(texte: string, table: TableDesMots): MotEcrit[] {
  return motsDe(texte).filter(({ debut }) => motADire(texte, debut, table) !== undefined);
}
