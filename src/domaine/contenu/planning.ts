import type { Planning } from './modele.js';

/**
 * Une copie du planning, clé par clé, dans l'ordre du format : ni un champ inconnu, ni une clé
 * absente rendue `undefined`. L'analyse d'un cours et son instantané de référence s'en servent.
 */
export function copieDuPlanning(planning: Planning): Planning {
  return {
    etapes: planning.etapes.map((etape) => ({
      titre: etape.titre,
      ...(etape.seance === undefined ? {} : { seance: etape.seance }),
      ...(etape.semaine === undefined ? {} : { semaine: etape.semaine }),
      genre: etape.genre,
      modules: [...etape.modules],
    })),
  };
}
