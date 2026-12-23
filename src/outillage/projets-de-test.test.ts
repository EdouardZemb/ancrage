import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import configuration from '../../vitest.config.js';

// Les deux projets de `vitest.config.ts` (`partage`, `isole`) : un fichier de test qu'aucun ne prend
// ne tournerait jamais, sans que rien ne le dise.

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const TOUS = ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts'];

interface Projet {
  test: { name: string; isolate?: boolean; include: string[]; exclude?: string[] };
}

function trouver(motifs: string[], exclus: string[] = []): string[] {
  return fs
    .globSync(motifs, { cwd: RACINE, exclude: exclus })
    .map((chemin) => chemin.split(path.sep).join('/'))
    .sort();
}

const projets = ((configuration.test?.projects ?? []) as Projet[]).map(({ test: projet }) => ({
  nom: projet.name,
  isole: projet.isolate !== false,
  fichiers: trouver(projet.include, projet.exclude),
}));

test('chaque_fichier_de_test_est_dans_un_projet_et_un_seul', () => {
  expect(projets.map(({ nom }) => nom)).toEqual(['partage', 'isole']);
  expect(projets.flatMap(({ fichiers }) => fichiers).sort()).toEqual(trouver(TOUS));
});

// Un module déjà chargé par un autre fichier du même processus échappe à `vi.mock`, et un DOM y
// resterait en place.
test('un_fichier_qui_remplace_un_module_ou_pose_un_dom_a_son_processus', () => {
  const trouves = projets
    .filter(({ isole }) => !isole)
    .flatMap(({ fichiers }) => fichiers)
    .filter((chemin) =>
      /^\s*vi\.(mock|doMock)\(|^(\/\/|\/?\*+) @vitest-environment/m.test(
        fs.readFileSync(path.join(RACINE, chemin), 'utf8'),
      ),
    );
  expect(trouves).toEqual([]);
});
