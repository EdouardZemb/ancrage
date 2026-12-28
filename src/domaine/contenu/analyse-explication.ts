import { type Analyse, signaler } from './analyse-commun.js';
import { lireDessinCite } from './analyse-dessin.js';
import { ETAGES } from './explication-de-carte.js';
import { defautsDeLaFormule } from './formule.js';
import type { EtapeDExplication, ExplicationDeCarte } from './modele.js';
import type { ExplicationEcrite } from './schemas.js';

/*
 * L'explication d'une carte (lot N5) : ses formules lues avec leurs signes, et ses dessins joints. Ses
 * liens (`retenir`) attendent que tous les modules soient lus (`analyse-notions.ts`).
 */

const ID_DU_DESSIN = /\sid\s*=\s*["']([^"']*)["']/g;

export function resoudreExplication(
  analyse: Analyse,
  fichier: string,
  lieu: string,
  ecrite: ExplicationEcrite,
  references: Set<string>,
): ExplicationDeCarte {
  // Deux dessins d'une même page qui partagent un `id` : le second prendrait ce que vise le premier.
  const idsDesDessins = new Set<string>();

  const resoudreEtape = (
    { dessin: nom, ...etape }: ExplicationEcrite['idee'][number],
    lieuDeLEtape: string,
  ): EtapeDExplication => {
    if (etape.formule !== undefined) {
      const signes = (etape.symboles ?? []).map(({ signe }) => signe);
      for (const defaut of defautsDeLaFormule(etape.formule, signes)) {
        signaler(analyse, fichier, `${lieuDeLEtape}.${defaut.lieu}`, defaut.message);
      }
    }
    if (nom === undefined) return etape;
    const lieuDuDessin = `${lieuDeLEtape}.dessin`;
    const lu = lireDessinCite(analyse, fichier, lieuDuDessin, nom, references);
    if (lu === undefined) return etape;
    const ids = [...lu.dessin.matchAll(ID_DU_DESSIN)].map(([, id]) => id);
    if (ids.some((id) => idsDesDessins.has(id))) {
      signaler(
        analyse,
        fichier,
        lieuDuDessin,
        "Un id de ce dessin est aussi celui d'un autre dessin de la même explication.",
      );
    }
    for (const id of ids) idsDesDessins.add(id);
    return { ...etape, dessin: { viewbox: lu.viewbox, dessin: lu.dessin } };
  };

  const etages = ETAGES.flatMap((etage) => {
    const etapes = ecrite[etage]?.map((etape, n) => resoudreEtape(etape, `${lieu}.${etage}[${n}]`));
    return etapes === undefined ? [] : [[etage, etapes] as const];
  });
  return {
    ...(Object.fromEntries(etages) as Omit<ExplicationDeCarte, 'retenir'>),
    ...(ecrite.retenir === undefined ? {} : { retenir: ecrite.retenir }),
  };
}
