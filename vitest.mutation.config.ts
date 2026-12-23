import { configDefaults, defineConfig, mergeConfig } from 'vitest/config';
import commun from './vitest.commun.config.js';

// La configuration que lit Stryker (`stryker.config.json`). Elle retire les tests des outils du
// poste (`src/outillage/memoire/`) : ils rejouent des journaux entiers à travers les fichiers mutés
// (`fsrs.ts`, `etat.ts`, `heute.ts`), si bien que chaque mutant les relançait, et la passe du
// groupe `domaine` passait de 7 à 20 minutes. Les fichiers mutés gardent leurs propres tests, qui
// sont ceux que la mutation éprouve. Même raison pour `etat-tenu-tirage.test.ts` (M11-D6) : il
// rejoue des journaux tirés entiers, et beaucoup de mutants changent à l'identique le rejeu par
// unité et le rejeu complet, si bien qu'ils y survivent après avoir tout rejoué. Même raison pour les
// tests de la mesure (`mesure-rejeu.test.ts`, `Mesure.test.tsx`, M11-D7) : ils éprouvent des fichiers
// que Stryker ne mute pas, et font tourner tout le domaine (un cours de 2 100 cartes préparé, des
// rejeux, dix recalculs par algorithme), si bien que chaque mutant de `seances/`, de `progression/`
// et de `journal/` les relancerait, et presque aucun n'y meurt. Ils restent dans `pnpm test` et en CI.
export default mergeConfig(
  commun,
  defineConfig({
    test: {
      include: ['src/**/*.test.{ts,tsx}', 'scripts/*.test.ts'],
      exclude: [
        ...configDefaults.exclude,
        'src/outillage/memoire/**',
        'src/domaine/progression/etat-tenu-tirage.test.ts',
        'src/domaine/progression/mesure-rejeu.test.ts',
        'src/client/ecrans/Mesure.test.tsx',
      ],
    },
  }),
);
