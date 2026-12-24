import type { UniteDeCarte } from './unites.js';

/*
 * Chercher une carte par son terme ou par sa définition (lot M14). Pur : ni réseau, ni journal. Les
 * textes se réduisent une fois par contenu (`indexerPourRecherche`), puis chaque saisie les parcourt.
 */

/** Le nombre de lettres à partir duquel une saisie cherche. */
export const LETTRES_MINIMALES = 2;

/** Un texte réduit, dans ses deux lectures : le tréma ôté (« kuche »), ou écrit (« kueche »). */
interface TexteReduit {
  sansTrema: string;
  tremaEcrit: string;
}

interface CarteCherchable {
  unite: UniteDeCarte;
  /** Le recto et ses autres écritures. */
  termes: TexteReduit[];
  definition: TexteReduit;
}

export type IndexDeRecherche = readonly CarteCherchable[];

export interface ResultatDeRecherche {
  /** Faux tant que la saisie a moins de `LETTRES_MINIMALES`. */
  assezLongue: boolean;
  /** Des unités directes, la plus proche de la saisie d'abord. */
  unites: UniteDeCarte[];
  /** Combien d'autres cartes répondent, au-delà de la limite. */
  reste: number;
}

/** Minuscules, ß en ss, sans signe diacritique ; ponctuation et espaces réduits à une espace. */
function reduire(texte: string): string {
  return texte
    .toLowerCase()
    .replaceAll('ß', 'ss')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function lectures(texte: string): TexteReduit {
  return {
    sansTrema: reduire(texte),
    tremaEcrit: reduire(texte.normalize('NFC').replace(/[äöü]/gi, (voyelle) => `${voyelle}e`)),
  };
}

/** Les cartes du cours, prêtes à être cherchées : les unités directes, une par carte. */
export function indexerPourRecherche(unites: readonly UniteDeCarte[]): IndexDeRecherche {
  return unites
    .filter((unite) => unite.sens === 'direct')
    .map((unite) => ({
      unite,
      termes: [unite.question, ...(unite.autresTermes ?? [])].map(lectures),
      definition: lectures(unite.reponse),
    }));
}

/** 0 si le texte commence par la saisie, 1 s'il la contient plus loin, `undefined` sinon. */
function place(texte: TexteReduit, saisie: TexteReduit): number | undefined {
  const positions = [
    texte.sansTrema.indexOf(saisie.sansTrema),
    texte.tremaEcrit.indexOf(saisie.tremaEcrit),
  ].filter((position) => position !== -1);
  if (positions.length === 0) return undefined;
  return positions.includes(0) ? 0 : 1;
}

interface Rang {
  rang: number;
  longueur: number;
}

/** Le meilleur rang d'une carte (M14-D3), et la longueur du texte qui répond, ou `undefined`. */
function rangDe(carte: CarteCherchable, saisie: TexteReduit): Rang | undefined {
  const reponses: Rang[] = [];
  for (const terme of carte.termes) {
    const rang = place(terme, saisie);
    if (rang !== undefined) reponses.push({ rang, longueur: terme.sansTrema.length });
  }
  if (place(carte.definition, saisie) !== undefined) {
    reponses.push({ rang: 2, longueur: carte.definition.sansTrema.length });
  }
  return reponses.sort(comparer)[0];
}

function comparer(a: Rang, b: Rang): number {
  return a.rang - b.rang || a.longueur - b.longueur;
}

/**
 * Les cartes qui répondent à la saisie : le terme qui commence par elle, puis celui qui la contient,
 * puis la définition ; au même rang, le texte le plus court, puis l'ordre du cours (M14-D3). `limite`
 * cartes au plus, et le nombre de celles qui restent.
 */
export function rechercher(
  index: IndexDeRecherche,
  saisie: string,
  limite: number,
): ResultatDeRecherche {
  const cherchee = lectures(saisie);
  if (cherchee.sansTrema.length < LETTRES_MINIMALES) {
    return { assezLongue: false, unites: [], reste: 0 };
  }
  // Le tri est stable : à rang et longueur égaux, l'ordre du cours reste.
  const trouvees = index
    .flatMap((carte) => {
      const rang = rangDe(carte, cherchee);
      return rang === undefined ? [] : [{ unite: carte.unite, ...rang }];
    })
    .sort(comparer);
  return {
    assezLongue: true,
    unites: trouvees.slice(0, limite).map(({ unite }) => unite),
    reste: Math.max(0, trouvees.length - limite),
  };
}
