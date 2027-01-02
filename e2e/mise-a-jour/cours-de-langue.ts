/*
 * Le cours de langue des parcours de la suite des deux versions : celui de `e2e/exemple-langue/`, copié avec
 * des modules de plus, une première semaine au planning et deux cartes neuves par jour.
 */
import { appendFileSync, cpSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { test } from '../aide-csp.js';
import { DOSSIER_DU_DEPOT } from './aide-versions.js';

/** Ses cartes et son dialogue, que la semaine cite toujours. */
const MODULES_DU_COURS = ['3ebwnyhp', '2b5hsb7h'];

export function coursDeLangue(
  dossier: string,
  ajouts: {
    /** Les modules de plus, par nom de fichier. */
    fichiers: Readonly<Record<string, string>>;
    /** Ceux que la semaine cite en plus. */
    semaine: readonly string[];
    /** Tous leurs identifiants. */
    ids: readonly string[];
  },
): string {
  cpSync(path.join(DOSSIER_DU_DEPOT, 'e2e/exemple-langue'), dossier, { recursive: true });
  const jardin = (fichier: string) => path.join(dossier, 'jardin', fichier);
  for (const [nom, texte] of Object.entries(ajouts.fichiers)) writeFileSync(jardin(nom), texte);
  const planning = `planning:
  etapes:
    - titre: "Semaine 1"
      semaine: 1
      modules: ${JSON.stringify([...MODULES_DU_COURS, ...ajouts.semaine])}
`;
  const modules = Object.keys(ajouts.fichiers).map((nom) => `  - "${nom}"\n`);
  const manifeste = readFileSync(jardin('cours.yaml'), 'utf8')
    .replace('nouvelles_par_seance: 15', 'nouvelles_par_seance: 2')
    .replace('modules:\n', `${planning}modules:\n${modules.join('')}`);
  writeFileSync(jardin('cours.yaml'), manifeste);
  appendFileSync(path.join(dossier, 'ids.lock'), `${ajouts.ids.join('\n')}\n`);
  return dossier;
}

/** Un petit téléphone en clair, le plus petit en sombre. */
const DEUX_TELEPHONES = [
  { nom: '360_clair', width: 360, height: 640, colorScheme: 'light' },
  { nom: '320_sombre', width: 320, height: 568, colorScheme: 'dark' },
] as const;

/** Déclare un parcours en français sur chacun des deux, dont il reçoit le nom. */
export function pourDeuxTelephones(declarer: (nom: string) => void): void {
  for (const { nom, width, height, colorScheme } of DEUX_TELEPHONES) {
    test.describe(nom, () => {
      test.use({ locale: 'fr-FR', viewport: { width, height }, colorScheme });
      declarer(nom);
    });
  }
}
