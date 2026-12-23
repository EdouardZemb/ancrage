import { defineConfig } from 'vitest/config';

// Le fuseau des tests, en CI (UTC) comme sur un poste : les nuits de 23 h et de 25 h y
// existent, et les tests du jour local et du changement d'heure mordent partout. Posé dans le
// processus qui lit cette configuration, avant que les tests ne démarrent : Stryker fait tourner
// Vitest dans des fils (`pool: 'threads'`), où un `TZ` posé par `test.env` reste sans effet sur
// l'heure locale.
process.env.TZ = 'Europe/Zurich';

// Ce que partagent `pnpm test` (`vitest.config.ts`) et Stryker (`vitest.mutation.config.ts`).
// Chacun dit ses fichiers : Vitest ajouterait un `include` commun à celui de chaque projet.
export default defineConfig({
  // Constante, sans lire `REVISION` : les tests restent déterministes.
  define: { __ANCRAGE_REVISION__: JSON.stringify('local') },
  test: {
    environment: 'node',
    // Au premier passage, à froid, des tests WebAuthn dépassent les 5 s par défaut.
    testTimeout: 15000,
    // Un test du client n'atteint aucun serveur, ici comme sous Stryker.
    setupFiles: ['src/client/sans-reseau.fixture.ts'],
  },
});
