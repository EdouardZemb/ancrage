/*
 * Les nouveautés de l'application, dites une fois à qui la connaissait sans elles (lot A1). Ce module
 * choisit ce qui se montre ; la liste elle-même est dans `src/client/nouveautes.ts`.
 */

/** Ce qu'une version apporte de visible (A1-D1). */
export interface Nouveaute {
  /** Son rang, jamais réemployé : la marque de l'appareil est le plus grand numéro vu. */
  numero: number;
  /**
   * `AAAA-MM-JJ` : seuls les comptes créés avant ce jour la voient (A1-D3). Un compte créé ce jour-là
   * ou après n'a jamais connu l'application sans elle.
   */
  comptesAvant: string;
  /**
   * `AAAA-MM-JJ` : le jour où l'entrée a été écrite, sous lequel elle se relit dans le compte
   * (U5-D8). `comptesAvant` est un seuil à venir, pas la date d'une version.
   */
  ecriteLe: string;
  /** La version de la notice de confidentialité qu'elle annonce (`NOTICE_VERSION`), si elle a changé. */
  notice?: string;
  /**
   * Une à douze lignes, les plus utiles d'abord (A1-D9), autant dans chaque langue. La première est
   * la seule que montre l'encart d'un cours sans rien déplier (U2-D2).
   */
  lignes: Record<'de' | 'fr', readonly string[]>;
}

/** Ce que l'encart montre. */
export interface NouveautesAMontrer {
  /** La plus récente des nouveautés pas encore vues, la seule dont les lignes s'affichent. */
  derniere: Nouveaute;
  /** Si l'une de celles pas encore vues, même plus ancienne, annonce un changement de la notice. */
  notice: boolean;
}

/**
 * Ce qui se montre à une personne (A1-D2), ou `undefined`. `nouveautes` va de la plus ancienne à la
 * plus récente. `creeLe` est la date ISO de la création de son compte : sans elle, le compte passe
 * pour créé le jour dit, et rien ne se montre (A1-D5). `vue` est la marque de l'appareil, 0 s'il n'en
 * a pas. Deux dates se rangent comme deux textes : une date ISO du jour même suit `AAAA-MM-JJ`.
 */
export function nouveautesAMontrer(
  nouveautes: readonly Nouveaute[],
  creeLe: string | undefined,
  vue: number,
): NouveautesAMontrer | undefined {
  const pasVues = nouveautes.filter(
    ({ numero, comptesAvant }) => numero > vue && (creeLe ?? comptesAvant) < comptesAvant,
  );
  const derniere = pasVues.at(-1);
  if (derniere === undefined) return undefined;
  return { derniere, notice: pasVues.some(({ notice }) => notice !== undefined) };
}
