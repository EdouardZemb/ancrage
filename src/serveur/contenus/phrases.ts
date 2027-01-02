import type { Cours } from '../../domaine/contenu/modele.js';
import { phrasesDansLOrdre } from '../../domaine/phrases/composer.js';

/*
 * La liste des phrases composées d'un cours, pour la relecture (LG6-D11) : ce que la personne lira, dans
 * l'ordre où elle le lira, avec la réponse et ce que dira chaque faute prévue.
 */

/** Au-delà, la liste ne se relit plus d'une traite : elle montre les premières que la personne verra. */
export const PHRASES_ECRITES = 200;

export function listeDesPhrases(cours: Cours): string[] {
  const regles = cours.modules
    .flatMap((module) => (module.type === 'exercices' ? module.familles : []))
    .flatMap(({ libelle, compose }) => (compose === undefined ? [] : [{ libelle, compose }]));
  return [
    `${cours.dossier} : ${regles.length} règle(s) composée(s).`,
    ...regles.flatMap(({ libelle, compose }) => {
      const phrases = phrasesDansLOrdre(compose);
      const ecrites = phrases.slice(0, PHRASES_ECRITES);
      const combien =
        ecrites.length < phrases.length
          ? `${phrases.length} phrases, les ${PHRASES_ECRITES} premières`
          : `${phrases.length} phrases`;
      return [
        `  ${libelle} (${compose.id}) : ${combien}.`,
        ...ecrites.flatMap(({ invite, reponse, fautes }) => [
          `    ${invite} → ${reponse}`,
          ...fautes.map(
            ({ code, reponses, explication }) =>
              `      ${code} (${reponses.join(' ; ')}) : ${explication}`,
          ),
        ]),
      ];
    }),
  ];
}
