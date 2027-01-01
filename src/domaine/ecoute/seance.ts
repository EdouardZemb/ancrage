/*
 * Les cartes d'une séance à écouter (lot E1, E1-D6) : seulement des cartes déjà vues, celles qui sont
 * dues d'abord. Une carte jamais vue se découvre à l'écran.
 */
import { type Hasard, melanger, uniquesPar } from '../hasard.js';
import { type EtatUnite, etatDe } from '../progression/etat.js';
import { type Posable, parEcheance } from '../seances/heute.js';

/** Les durées proposées, en minutes. */
export const DUREES = [5, 10, 20] as const;

export type CarteAEcouter = Extract<Posable, { genre: 'carte' }>;

/** Une carte déjà vue : la seule chose qui s'écoute. */
export function estAEcouter(
  posable: Posable,
  etats: ReadonlyMap<string, EtatUnite>,
): posable is CarteAEcouter {
  return posable.genre === 'carte' && etatDe(etats, posable.id).boite > 0;
}

/**
 * Les cartes à écouter, dans l'ordre où la séance les prend : celles de `duJour`, ce que la journée pose,
 * dans son ordre (M31-D4) ; puis les autres dues, l'échéance la plus ancienne d'abord, puis les autres
 * déjà vues, la prochaine échéance d'abord ; à échéance égale, le hasard.
 * Une carte n'y est qu'une fois, dans un seul sens : l'un donnerait la réponse de l'autre. Dans un
 * cours de langue, c'est celui qui fait dire la langue apprise, s'il est déjà vu (LG1-D9). L'appelant
 * s'arrête quand la durée est atteinte, et saute une carte qui n'a pas ses sons.
 */
export function cartesAEcouter(
  posables: readonly Posable[],
  etats: ReadonlyMap<string, EtatUnite>,
  hasard: Hasard,
  // Stryker disable next-line ArrayDeclaration: une liste sans identifiant connu range toutes les cartes au même rang
  duJour: readonly { id: string }[] = [],
): CarteAEcouter[] {
  const vues = posables.filter((p) => estAEcouter(p, etats));
  const versLaLangueApprise = new Set(
    vues.filter(({ unite }) => unite.sens === 'inverse').map(({ unite }) => unite.carte),
  );
  const retenues = vues.filter(
    ({ unite }) =>
      unite.langueApprise === undefined ||
      unite.sens === 'inverse' ||
      !versLaLangueApprise.has(unite.carte),
  );
  const rangs = new Map(duJour.map(({ id }, rang) => [id, rang]));
  const rangDe = ({ id }: Posable): number => rangs.get(id) ?? duJour.length;
  // Triées par échéance, les autres dues viennent d'elles-mêmes avant le reste.
  const echeance = parEcheance(etats);
  const rangees = melanger(retenues, hasard).sort(
    (a, b) => rangDe(a) - rangDe(b) || echeance(a, b),
  );
  return uniquesPar(rangees, ({ unite }) => unite.carte);
}
