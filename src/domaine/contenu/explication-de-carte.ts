import { textesDuDessin } from './dessin.js';
import type { EtageDExplication, EtapeDExplication, ExplicationDeCarte } from './modele.js';

/** Les étages d'une explication, du plus simple au plus profond : l'ordre de l'écran (N5-D1). */
export const ETAGES: readonly EtageDExplication[] = ['idee', 'formule', 'theorie'];

/** Les étages qu'une explication porte, avec leurs étapes, dans l'ordre. */
export function etagesDe(
  explication: ExplicationDeCarte,
): { etage: EtageDExplication; etapes: readonly EtapeDExplication[] }[] {
  return ETAGES.flatMap((etage) => {
    const etapes = explication[etage];
    return etapes === undefined ? [] : [{ etage, etapes }];
  });
}

/** Les textes d'une étape, dans l'ordre où elle se lit ; les signes n'en sont pas. */
export function textesDeLEtape(etape: EtapeDExplication): string[] {
  const { titre, texte, formule, symboles = [], calcul = [], tableau, dessin } = etape;
  return [
    ...(titre === undefined ? [] : [titre]),
    texte,
    ...(formule === undefined ? [] : [formule]),
    ...symboles.map(({ nom }) => nom),
    ...calcul,
    ...(tableau === undefined ? [] : [...tableau.colonnes, ...tableau.lignes.flat()]),
    ...(dessin === undefined ? [] : textesDuDessin(dessin.dessin)),
  ];
}
