// La porte des nouveautés publiées (LE-48, LE-51, LE-59) : une entrée de `src/client/nouveautes.ts`
// que porte la plus haute étiquette `vX.Y.Z` ne change plus. Qui a fermé l'encart ne lirait jamais ce
// qui s'y ajoute : une nouveauté de plus prend une entrée neuve.
//
//   node scripts/nouveautes-publiees.ts
//
// Le texte de la liste publiée, ses commentaires compris, doit commencer celui de la liste du
// dossier courant. Code 0 : intacte. Code 1 : changée, ou la comparaison n'a pas pu se faire.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const FICHIER = 'src/client/nouveautes.ts';
const DEBUT = 'export const NOUVEAUTES: readonly Nouveaute[] = [\n';
const FIN = '\n];\n';

const git = (...args: string[]): string => execFileSync('git', args, { encoding: 'utf8' });

function derniereVersion(): string {
  const versions = git('tag', '--list', '--sort=-version:refname', 'v*').split('\n');
  const derniere = versions.find((nom) => /^v\d+\.\d+\.\d+$/.test(nom));
  if (derniere === undefined) throw new Error('aucune étiquette vX.Y.Z : `git fetch --tags`.');
  return derniere;
}

/** Les entrées, de la première à la dernière, sans le crochet qui ferme la liste. */
function entrees(source: string, origine: string): string {
  const texte = source.replaceAll('\r\n', '\n');
  const debut = texte.indexOf(DEBUT);
  const fin = texte.indexOf(FIN, debut);
  if (debut === -1 || fin === -1) throw new Error(`liste introuvable dans ${origine}.`);
  return texte.slice(debut, fin + 1);
}

try {
  const version = derniereVersion();
  const publiees = entrees(git('show', `${version}:${FICHIER}`), version);
  if (entrees(readFileSync(FICHIER, 'utf8'), FICHIER).startsWith(publiees)) {
    console.log(`nouveautés : les entrées de la ${version} sont intactes.`);
  } else {
    console.log(
      `::error file=${FICHIER}::Une entrée que porte la ${version} a changé : la remettre telle quelle, et écrire la suite dans une entrée neuve.`,
    );
    process.exitCode = 1;
  }
} catch (e) {
  console.log(`::error::Nouveautés non comparées : ${(e as Error).message}`);
  process.exitCode = 1;
}
