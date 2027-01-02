import { expect } from 'vitest';
import { analyserContenus } from '../../domaine/contenu/analyse.js';
import { exempleDeCours, modifier } from '../../domaine/contenu/exemple.fixture.js';

/* Ce que partagent les tests de la clé `musique` d'une carte, posée sur les cartes du cours d'essai. */

export const CARTES = 'essai/cartes/02-vorsilben.yaml';
export const PROTO = '4g84caqa';
export const KONTRA = 'rzbyrqna';

/** L'exemple, dont la carte « proto- » porte cette clé `musique`, écrite telle quelle. */
export function avecMusique(musique: unknown, fichiers = exempleDeCours()): Map<string, string> {
  return modifier(
    fichiers,
    CARTES,
    'verso: "erfunden, nur zur Übung"',
    `verso: "erfunden, nur zur Übung"\n    musique: ${JSON.stringify(musique)}`,
  );
}

/** Les refus de l'analyse, où « M » abrège le lieu de la clé de la première carte. */
export const refusDe = (fichiers: Map<string, string>): string[] =>
  analyserContenus(fichiers).erreurs.map(({ lieu, message }) =>
    `${lieu} ${message}`.replace('cartes[0].musique', 'M'),
  );

/** Le cours lu, sans aucun refus. */
export function lu(fichiers: Map<string, string>) {
  const { cours, erreurs } = analyserContenus(fichiers);
  expect(erreurs).toEqual([]);
  return cours[0];
}

export const cartesDe = (cours: ReturnType<typeof lu>) =>
  cours.modules.flatMap((module) => (module.type === 'cartes' ? module.cartes : []));
