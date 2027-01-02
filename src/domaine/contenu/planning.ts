import type { Palier, Planning } from './modele.js';

function copieDuPalier({ id, titre, but, examen }: Palier): Palier {
  if (examen === undefined) return { id, titre, but };
  const { date, semaine, taille, barre } = examen;
  return {
    id,
    titre,
    but,
    examen: {
      ...(date === undefined ? {} : { date }),
      ...(semaine === undefined ? {} : { semaine }),
      taille,
      barre,
    },
  };
}

/**
 * Une copie du planning, clé par clé, dans l'ordre du format : ni un champ inconnu, ni une clé
 * absente rendue `undefined`. L'analyse d'un cours, son instantané de référence et la lecture du client
 * s'en servent.
 */
export function copieDuPlanning(planning: Planning): Planning {
  return {
    etapes: planning.etapes.map((etape) => ({
      ...(etape.id === undefined ? {} : { id: etape.id }),
      titre: etape.titre,
      ...(etape.seance === undefined ? {} : { seance: etape.seance }),
      ...(etape.semaine === undefined ? {} : { semaine: etape.semaine }),
      genre: etape.genre,
      modules: [...etape.modules],
      ...(etape.objectifs === undefined
        ? {}
        : { objectifs: etape.objectifs.map(({ id, texte }) => ({ id, texte })) }),
      ...(etape.palier === undefined ? {} : { palier: etape.palier }),
    })),
    ...(planning.paliers === undefined ? {} : { paliers: planning.paliers.map(copieDuPalier) }),
    ...(planning.decalage === undefined ? {} : { decalage: planning.decalage }),
    ...(planning.effort === undefined ? {} : { effort: planning.effort }),
  };
}
