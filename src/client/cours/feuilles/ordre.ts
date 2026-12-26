/*
 * L'ordre d'affichage de choix qui portent un rang (U1, partie C) : « Rang 3, Rang 1, Rang 2 », mêlés
 * par le tirage, se lisent mal. Si tous les choix ne diffèrent que par un nombre, ils se rangent par
 * ce nombre ; sinon ils gardent leur ordre. Seul l'affichage change : un choix se range par son texte.
 */

const AVEC_UN_NOMBRE = /^(\D*)(\d+)(\D*)$/;

export function enOrdre(options: readonly string[]): readonly string[] {
  const lus = options.map((option) => AVEC_UN_NOMBRE.exec(option));
  const [premier] = lus;
  if (premier === null || premier === undefined) return options;
  const rangs = new Set<number>();
  for (const lu of lus) {
    if (lu === null || lu[1] !== premier[1] || lu[3] !== premier[3]) return options;
    rangs.add(Number(lu[2]));
  }
  if (rangs.size !== options.length) return options;
  return [...options].sort(
    (a, b) => Number(AVEC_UN_NOMBRE.exec(a)?.[2]) - Number(AVEC_UN_NOMBRE.exec(b)?.[2]),
  );
}
