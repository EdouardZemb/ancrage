/*
 * Une formule d'explication (N5-D2) s'écrit en texte, et chacun de ses signes y reçoit son nom : la
 * personne qui la lit n'a pas à deviner une lettre. Rien ici ne calcule ni ne met en forme.
 *
 * L'analyse d'un cours l'appelle, donc presque chaque fichier de test : il n'est pas dans `mutate`, comme
 * `analyse-notions.ts` (LE-41), et s'éprouve au poste contre ses seuls tests.
 */

/**
 * Ce qu'une formule écrit sans avoir à le nommer : un blanc, un chiffre, en indice ou en exposant
 * aussi, une parenthèse, une ponctuation, une opération et une comparaison usuelles. Ni « | » (sachant
 * que), ni « ← » (devient) n'en sont.
 */
const ORDINAIRE = /[\s0-9⁰¹²³⁴-⁹₀-₉⁺⁻⁼⁽⁾₊₋₌₍₎()[\]{}.,;:…%+\-−*×·⋅/÷^=≠≈<>≤≥]/u;

/** Ce qui continue un mot : l'erreur d'un mot sans nom ne se dit qu'une fois. */
const SUITE_D_UN_MOT = /[\p{L}\p{M}]/u;

export interface DefautDeFormule {
  /** Le lieu, sous celui de l'étape. */
  lieu: string;
  message: string;
}

/**
 * Lit la formule de gauche à droite : à chaque place, le plus long signe nommé, sinon un caractère
 * ordinaire, sinon un défaut. Un message dit un rang, jamais le texte du cours.
 */
export function defautsDeLaFormule(formule: string, signes: readonly string[]): DefautDeFormule[] {
  const defauts: DefautDeFormule[] = [];
  const parLongueur = [...signes].sort((a, b) => b.length - a.length);
  const employes = new Set<string>();
  const caracteres = [...formule];
  let rang = 0;
  while (rang < caracteres.length) {
    const reste = caracteres.slice(rang).join('');
    const signe = parLongueur.find((candidat) => reste.startsWith(candidat));
    if (signe !== undefined) {
      employes.add(signe);
      rang += [...signe].length;
      continue;
    }
    if (!ORDINAIRE.test(caracteres[rang])) {
      defauts.push({
        lieu: 'formule',
        message: `Le caractère ${rang + 1} de la formule n'a pas de nom dans symboles.`,
      });
      while (SUITE_D_UN_MOT.test(caracteres[rang + 1] ?? '')) rang += 1;
    }
    rang += 1;
  }
  signes.forEach((signe, n) => {
    const refuser = (message: string) => defauts.push({ lieu: `symboles[${n}].signe`, message });
    if (signes.indexOf(signe) < n) refuser('Signe nommé deux fois.');
    else if ([...signe].every((caractere) => ORDINAIRE.test(caractere))) {
      refuser('Un chiffre, une ponctuation ou une opération usuelle ne se nomme pas.');
    } else if (!employes.has(signe)) refuser("Ce signe ne paraît pas dans la formule de l'étape.");
  });
  return defauts;
}
