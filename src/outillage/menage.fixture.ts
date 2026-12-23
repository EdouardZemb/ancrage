/*
 * Le ménage après chaque fichier de test du projet `partage` (`vitest.config.ts`) : ses fichiers se
 * suivent dans un même processus, et une horloge, un espion ou une variable d'environnement laissés
 * en place passeraient au fichier suivant. Exclu de la construction, comme tout `*.fixture.ts`.
 */
import { afterAll, vi } from 'vitest';

afterAll(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
