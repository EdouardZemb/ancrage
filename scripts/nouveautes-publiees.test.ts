import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, expect, it } from 'vitest';

const SCRIPT = fileURLToPath(new URL('nouveautes-publiees.ts', import.meta.url));

let depot: string;

function git(...args: string[]): void {
  const auteur = ['-c', 'user.name=Test', '-c', 'user.email=test@example.invalid'];
  const { status, stderr } = spawnSync(
    'git',
    [...auteur, '-c', 'commit.gpgsign=false', '-c', 'tag.gpgsign=false', ...args],
    { cwd: depot, encoding: 'utf8' },
  );
  if (status !== 0) throw new Error(stderr);
}

/** Écrit la liste des nouveautés, une ligne par entrée. */
function ecrire(...entrees: string[]): void {
  const corps = entrees.map((entree) => `  { ligne: '${entree}' },\n`).join('');
  writeFileSync(
    join(depot, 'src/client/nouveautes.ts'),
    `export const NOUVEAUTES: readonly Nouveaute[] = [\n${corps}];\n\nconst PREFIXE = 'x';\n`,
  );
}

function publier(etiquette: string): void {
  git('add', 'src/client/nouveautes.ts');
  git('commit', '--allow-empty', '--no-verify', '-qm', etiquette);
  git('tag', etiquette);
}

function lancer() {
  const { status, stdout } = spawnSync(process.execPath, [SCRIPT], {
    cwd: depot,
    encoding: 'utf8',
  });
  return { code: status, sortie: stdout };
}

beforeEach(() => {
  depot = mkdtempSync(join(tmpdir(), 'nouveautes-publiees-test-'));
  mkdirSync(join(depot, 'src/client'), { recursive: true });
  git('init', '-q');
  ecrire('un');
  publier('v0.9.0');
  ecrire('un', 'deux');
  publier('v0.10.0');
});

afterEach(() => {
  rmSync(depot, { recursive: true, force: true });
});

it('une_entree_ajoutee_apres_les_publiees_passe', () => {
  expect(lancer().code).toBe(0);
  ecrire('un', 'deux', 'trois');
  expect(lancer()).toEqual({
    code: 0,
    sortie: 'nouveautés : les entrées de la v0.10.0 sont intactes.\n',
  });
});

it('une_entree_publiee_qui_change_ou_disparait_est_refusee', () => {
  // La plus haute version est la 0.10.0, et non la 0.9.0 : l'entrée « deux » est publiée.
  for (const entrees of [['un', 'deux, complétée'], ['un'], ['un, changée', 'deux']]) {
    ecrire(...entrees);
    const { code, sortie } = lancer();
    expect(code, entrees.join()).toBe(1);
    expect(sortie).toContain('v0.10.0');
  }
});

it('une_etiquette_qui_n_est_pas_une_version_ne_compte_pas', () => {
  ecrire('un', 'deux', 'essai');
  publier('v0.11.0-essai');
  ecrire('un', 'deux', 'trois');
  expect(lancer().code).toBe(0);
});

it('sans_etiquette_ou_sans_liste_la_porte_refuse', () => {
  writeFileSync(join(depot, 'src/client/nouveautes.ts'), 'export {};\n');
  expect(lancer().code).toBe(1);
  ecrire('un', 'deux');
  git('tag', '-d', 'v0.9.0', 'v0.10.0');
  const { code, sortie } = lancer();
  expect(code).toBe(1);
  expect(sortie).toContain('aucune étiquette');
});
