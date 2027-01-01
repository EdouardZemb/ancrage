/*
 * Les corrections faites dans l'application, posées par-dessus le texte de git (ADR-0024). Module
 * pur : il dit, pour une carte, ce qui se montre à la place du texte de git, ce que git porte déjà,
 * et où les deux se contredisent.
 *
 * Chaque champ se lit seul (ED1-D2, ED1-D3). Sa suite est celle des corrections non annulées, dans
 * l'ordre où elles ont été faites. Le texte montré est celui de la dernière. Si git porte le texte
 * de l'une d'elles, celle-ci et celles d'avant y sont reportées : git a suivi jusque-là.
 */
import { CHAMPS, type Champ, memeValeur, type Valeur, type ValeursDeCarte } from './champs.js';

export interface ChampCorrige {
  champ: Champ;
  /** Le texte de git quand la correction a été faite. */
  base: Valeur;
  /** Le texte montré avant elle. */
  avant: Valeur;
  apres: Valeur;
}

export interface Correction {
  id: string;
  /** La carte. */
  element: string;
  champs: readonly ChampCorrige[];
  /** `AAAA-MM-JJ` si qui a corrigé peut vérifier ce cours ; sinon, la carte est à relire. */
  verifieLe: string | null;
  annulee: boolean;
  /** Git la porte depuis un chargement passé : elle ne se montre plus que dans l'historique. */
  reportee: boolean;
}

/** Git a donné au champ un texte qui n'est ni celui d'où la correction est partie, ni le sien. */
export interface Ecart {
  champ: Champ;
  git: Valeur;
  montre: Valeur;
}

export interface EtatDeCarte {
  /** Ce qui remplace le texte de git ; vide si rien ne le remplace. */
  valeurs: Partial<ValeursDeCarte>;
  /** Le `verifieLe` de la dernière correction montrée. */
  verifieLe: string | null;
  /** Les corrections que git porte maintenant, et qui n'étaient pas encore marquées. */
  aReporter: string[];
  ecarts: Ecart[];
}

/** Ce que la suite d'un champ donne face au texte de git. */
function champFaceAGit(
  champ: Champ,
  git: Valeur,
  corrections: readonly Correction[],
): { portees: ReadonlySet<string>; montre?: Valeur; ecart?: boolean } {
  const suite = corrections.flatMap(({ id, champs, reportee }) =>
    champs.filter((c) => c.champ === champ).map((c) => ({ ...c, id, reportee })),
  );
  const rang = suite.findLastIndex(({ apres }) => memeValeur(apres, git));
  const portees = new Set(suite.slice(0, rang + 1).map(({ id }) => id));
  const actives = suite.slice(rang + 1).filter(({ reportee }) => !reportee);
  const derniere = actives.at(-1);
  if (derniere === undefined) return { portees };
  return {
    portees,
    montre: derniere.apres,
    ecart: rang === -1 && !actives.some(({ base }) => memeValeur(base, git)),
  };
}

/** L'état d'une carte, d'après son texte de git et ses corrections, de la plus ancienne à la dernière. */
export function superposer(git: ValeursDeCarte, corrections: readonly Correction[]): EtatDeCarte {
  const suivies = corrections.filter(({ annulee }) => !annulee);
  const faces = CHAMPS.map((champ) => ({ champ, ...champFaceAGit(champ, git[champ], suivies) }));
  const estPortee = (id: string, champ: Champ) =>
    faces.some((face) => face.champ === champ && face.portees.has(id));
  const enAttente = suivies.filter(
    ({ id, champs, reportee }) => !reportee && champs.some(({ champ }) => !estPortee(id, champ)),
  );
  const ids = new Set(enAttente.map(({ id }) => id));
  const montres = faces.flatMap(({ champ, montre, ecart }) =>
    montre === undefined ? [] : [{ champ, montre, ecart }],
  );
  return {
    valeurs: Object.fromEntries(montres.map(({ champ, montre }) => [champ, montre])),
    verifieLe: enAttente.at(-1)?.verifieLe ?? null,
    aReporter: suivies.filter(({ id, reportee }) => !reportee && !ids.has(id)).map(({ id }) => id),
    ecarts: montres
      .filter(({ ecart }) => ecart)
      .map(({ champ, montre }) => ({ champ, git: git[champ], montre })),
  };
}
