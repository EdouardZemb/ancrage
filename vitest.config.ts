import { configDefaults, defineConfig, mergeConfig } from 'vitest/config';
import commun from './vitest.commun.config.js';

// Deux projets, pour ne pas payer un processus neuf par fichier là où rien ne l'exige. Ensemble,
// ils prennent chaque fichier de test une fois (`src/outillage/projets-de-test.test.ts`).
// - `partage` : le domaine, le serveur et les outils. Leurs fichiers se suivent dans un même
//   processus (`isolate: false`), et un module déjà chargé ne se recharge pas. Le ménage entre deux
//   fichiers est dans `src/outillage/menage.fixture.ts`.
// - `isole` : un processus par fichier. Le client (un DOM et des faux globaux par fichier), les
//   scripts, et les fichiers de `REMPLACENT_UN_MODULE`. Un test du client n'y atteint aucun serveur
//   (`src/client/sans-reseau.fixture.ts`).

// `vi.mock` vaut pour tout le processus : un module déjà chargé par un autre fichier lui échappe.
const REMPLACENT_UN_MODULE = [
  'src/domaine/progression/reglages.test.ts',
  'src/serveur/cli.test.ts',
  'src/serveur/serveur.test.ts',
];

export default mergeConfig(
  commun,
  defineConfig({
    test: {
      projects: [
        {
          extends: true,
          test: {
            name: 'partage',
            isolate: false,
            include: ['src/{domaine,outillage,serveur}/**/*.test.ts'],
            exclude: [...configDefaults.exclude, ...REMPLACENT_UN_MODULE],
            setupFiles: ['src/outillage/menage.fixture.ts'],
          },
        },
        {
          extends: true,
          test: {
            name: 'isole',
            include: [
              'src/client/**/*.test.{ts,tsx}',
              'scripts/*.test.ts',
              ...REMPLACENT_UN_MODULE,
            ],
            setupFiles: ['src/client/sans-reseau.fixture.ts'],
          },
        },
      ],
    },
  }),
);
