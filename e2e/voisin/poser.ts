/*
 * Le cours voisin `jardin` (P1-D6), inventé : un cours en français, sans schéma, texte annoté, mots
 * à décomposer ni fiche. Il vit ici, hors d'`exemple-contenu/`, que l'image porte : les autres
 * parcours gardent un seul cours. `poserLeVoisin` écrit dans `dossier` une copie du cours
 * d'exemple, le voisin à côté, et leurs identifiants dans le même verrou.
 */
import { appendFileSync, cpSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

export const VOISIN = { id: 'a385zade', titre: 'Mots du jardin (cours voisin)' };
export const EXEMPLE = { id: 'bcyzp80h', titre: 'Küchenwörter (Beispielkurs)' };

const JARDIN = path.join(import.meta.dirname, 'jardin');
const DEPOT = path.resolve(import.meta.dirname, '..', '..');

/** Les identifiants du voisin : ceux de ses fichiers. */
function identifiantsDuVoisin(): string[] {
  return readdirSync(JARDIN, { recursive: true, encoding: 'utf8' })
    .filter((fichier) => fichier.endsWith('.yaml'))
    .flatMap((fichier) => {
      const texte = readFileSync(path.join(JARDIN, fichier), 'utf8');
      return [...texte.matchAll(/^[ -]*id: "([0-9a-z]{8})"$/gm)].map(([, id]) => id ?? '');
    });
}

export function poserLeVoisin(dossier: string): string {
  cpSync(path.join(DEPOT, 'exemple-contenu'), dossier, { recursive: true });
  cpSync(JARDIN, path.join(dossier, 'jardin'), { recursive: true });
  appendFileSync(path.join(dossier, 'ids.lock'), `${identifiantsDuVoisin().join('\n')}\n`);
  return dossier;
}
