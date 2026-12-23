/*
 * Ce que le journal du serveur dit d'une suppression dont le point de contrôle est incomplet.
 * Exclu de la construction, comme tout `*.fixture.ts`.
 */
import { expect } from 'vitest';
import { POINT_DE_CONTROLE_INCOMPLET } from './suppression.js';

/** Le journal avertit une seule fois, au niveau 40, sans citer aucun des `secrets`. */
export function attendreAvertissementSansSecret(
  lignes: readonly string[],
  secrets: readonly string[],
): void {
  const avertissements = lignes.filter((ligne) => ligne.includes(POINT_DE_CONTROLE_INCOMPLET));
  expect(avertissements).toHaveLength(1);
  expect(JSON.parse(avertissements[0] as string)).toMatchObject({
    level: 40,
    msg: POINT_DE_CONTROLE_INCOMPLET,
  });
  for (const secret of secrets) expect(avertissements[0]).not.toContain(secret);
}
