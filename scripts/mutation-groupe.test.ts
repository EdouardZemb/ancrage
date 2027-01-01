import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { parse } from 'yaml';

const RACINE = fileURLToPath(new URL('..', import.meta.url));
const SCRIPT = join(RACINE, 'scripts', 'mutation-groupe.mjs');
const GROUPES = [
  'cartes',
  'choix',
  'corrections',
  'domaine',
  'ecoute',
  'examen',
  'journee',
  'manuels',
  'musique',
  'notation',
  'progression',
  'seances',
  'serveur',
  'textes',
  'voix',
];

let dossier: string;

beforeEach(() => {
  dossier = mkdtempSync(join(tmpdir(), 'mutation-groupe-test-'));
});

afterEach(() => {
  rmSync(dossier, { recursive: true, force: true });
});

function lancer(...args: string[]) {
  return spawnSync(process.execPath, [SCRIPT, ...args], { cwd: RACINE, encoding: 'utf8' });
}

/** Une configuration de Stryker inventée, qui ne porte que `mutate`. */
function configuration(mutate: string[]): string {
  const fichier = join(dossier, 'stryker.json');
  writeFileSync(fichier, JSON.stringify({ mutate }));
  return fichier;
}

it('chaque_glob_va_dans_un_seul_groupe_dans_l_ordre_de_la_configuration', () => {
  const config = configuration([
    'src/domaine/acces.ts',
    'src/domaine/seances/un.ts',
    'src/domaine/seances/heute.ts',
    'src/domaine/seances/heute-autre.ts',
    'src/domaine/seances/quiz.ts',
    'src/domaine/seances/examen-garde.ts',
    'src/domaine/seances/projection.ts',
    'src/serveur/purge.ts',
    'src/domaine/journal/*.ts',
    '!src/domaine/journal/*.test.ts',
    'src/domaine/feuilles/deux.ts',
    '!src/domaine/seances/trois.ts',
    'src/domaine/neuf/quatre.ts',
    'src/domaine/progression/huit.ts',
    'src/domaine/cartes/cinq.ts',
    'src/domaine/contenu/six.ts',
    'src/domaine/contenu/notions.ts',
    'src/domaine/cours/sept.ts',
    'src/domaine/cours/manuels.ts',
    'src/domaine/contenu/analyse-manuels.ts',
    'src/domaine/ecoute/*.ts',
    '!src/domaine/ecoute/*.test.ts',
    'src/domaine/voix/neuf.ts',
    'src/domaine/corrections/dix.ts',
    'src/domaine/cours-perdus.ts',
  ]);
  const globs = (groupe: string) => lancer(groupe, '--config', config).stdout.trim();

  expect(globs('seances')).toBe(
    'src/domaine/seances/un.ts,src/domaine/seances/heute-autre.ts,src/domaine/feuilles/deux.ts,!src/domaine/seances/trois.ts',
  );
  expect(globs('journee')).toBe('src/domaine/seances/heute.ts');
  expect(globs('choix')).toBe('src/domaine/seances/quiz.ts');
  expect(globs('examen')).toBe(
    'src/domaine/seances/examen-garde.ts,src/domaine/seances/projection.ts',
  );
  expect(globs('domaine')).toBe(
    'src/domaine/acces.ts,src/domaine/journal/*.ts,!src/domaine/journal/*.test.ts,src/domaine/neuf/quatre.ts,src/domaine/cours-perdus.ts',
  );
  expect(globs('progression')).toBe('src/domaine/progression/huit.ts');
  expect(globs('cartes')).toBe('src/domaine/cartes/cinq.ts,src/domaine/contenu/notions.ts');
  expect(globs('manuels')).toBe(
    'src/domaine/cours/manuels.ts,src/domaine/contenu/analyse-manuels.ts',
  );
  expect(globs('textes')).toBe('src/domaine/contenu/six.ts,src/domaine/cours/sept.ts');
  expect(globs('ecoute')).toBe('src/domaine/ecoute/*.ts,!src/domaine/ecoute/*.test.ts');
  expect(globs('voix')).toBe('src/domaine/voix/neuf.ts');
  expect(globs('corrections')).toBe('src/domaine/corrections/dix.ts');
  expect(globs('serveur')).toBe('src/serveur/purge.ts');
});

it('les_groupes_du_workflow_couvrent_toute_la_liste_de_stryker_sans_doublon', () => {
  const workflow = parse(readFileSync(join(RACINE, '.github/workflows/mutation.yml'), 'utf8'));
  const groupes: string[] = workflow.jobs.mutation.strategy.matrix.groupe;
  const { mutate } = JSON.parse(readFileSync(join(RACINE, 'stryker.config.json'), 'utf8'));

  expect([...groupes].sort()).toEqual(GROUPES);
  const repartis = groupes.flatMap((groupe) => lancer(groupe).stdout.trim().split(','));
  expect(repartis.sort()).toEqual([...mutate].sort());
});

it('un_glob_d_aucun_groupe_echoue_en_le_nommant', () => {
  const r = lancer('serveur', '--config', configuration(['src/serveur/a.ts', 'src/client/b.ts']));
  expect(r.status).toBe(1);
  expect(r.stderr).toContain('src/client/b.ts');
});

it('une_option_inconnue_se_dit_comme_une_option', () => {
  const r = lancer('domaine', '--confg', 'x');
  expect(r.status).toBe(1);
  expect(r.stderr).toContain('Option inconnue : « --confg »');
});

it('un_groupe_inconnu_se_dit_comme_un_groupe', () => {
  const r = lancer('client');
  expect(r.status).toBe(1);
  expect(r.stderr).toContain('Groupe de mutation inconnu : « client »');
});

/** L'étape du workflow qui lance Stryker, jouée avec un faux `pnpm` et un autre seuil. */
function jouerLaPasse(seuil: string, code: string) {
  const workflow = parse(readFileSync(join(RACINE, '.github/workflows/mutation.yml'), 'utf8'));
  const etape = workflow.jobs.mutation.steps.find((e: { name?: string }) => e.name === 'Mutation');
  writeFileSync(join(dossier, 'pnpm'), '#!/bin/sh\necho "pnpm $*"\nexit "$CODE"\n', {
    mode: 0o755,
  });
  return spawnSync('bash', ['-e', '-c', etape.run], {
    encoding: 'utf8',
    env: {
      PATH: `${dossier}:${process.env.PATH}`,
      CODE: code,
      FICHIERS: 'a.ts,b.ts',
      GROUPE: 'domaine',
      SEUIL_MINUTES: seuil,
    },
  });
}

it('une_passe_trop_longue_avertit_sans_echouer', () => {
  const r = jouerLaPasse('0', '0');
  expect(r.status).toBe(0);
  expect(r.stdout).toContain('pnpm mutation --mutate a.ts,b.ts');
  expect(r.stdout).toMatch(/::warning::.*« domaine »/);
});

it('une_passe_courte_ne_dit_rien_et_un_echec_reste_un_echec', () => {
  expect(jouerLaPasse('20', '0').stdout).not.toContain('::warning::');
  expect(jouerLaPasse('20', '0').status).toBe(0);
  expect(jouerLaPasse('0', '1').status).toBe(1);
});
