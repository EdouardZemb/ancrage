import { spawnSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { lireLeRapport } from './survivants.js';

const RACINE = fileURLToPath(new URL('..', import.meta.url));
const SCRIPT = join(RACINE, 'scripts', 'survivants.ts');

let dossier: string;

beforeEach(() => {
  dossier = mkdtempSync(join(tmpdir(), 'survivants-test-'));
});

afterEach(() => {
  rmSync(dossier, { recursive: true, force: true });
});

interface MutantDeTest {
  status: string;
  statusReason?: string;
  mutatorName?: string;
  ligne?: number;
}

/** Un rapport d'un fichier, `src/domaine/essai.ts`, inventé. */
function rapport(mutants: MutantDeTest[], source = 'export const un = 1;\n'): string {
  return JSON.stringify({
    schemaVersion: '1.0',
    files: {
      'src/domaine/essai.ts': {
        language: 'typescript',
        source,
        mutants: mutants.map(({ ligne = 7, mutatorName = 'EqualityOperator', ...reste }, i) => ({
          id: String(i),
          mutatorName,
          location: { start: { line: ligne, column: 3 }, end: { line: ligne, column: 9 } },
          ...reste,
        })),
      },
    },
  });
}

/** Le script lancé sur un fichier qui porte `contenu` ; sans contenu, le fichier est absent. */
function lancer(contenu?: string) {
  const fichier = join(dossier, 'mutation.json');
  if (contenu !== undefined) writeFileSync(fichier, contenu);
  const r = spawnSync(process.execPath, [SCRIPT, fichier], { encoding: 'utf8', cwd: RACINE });
  return { code: r.status, sortie: r.stdout + r.stderr };
}

const refus = (texte: string): string[] => lireLeRapport(texte).refus;

it('un_rapport_sans_survivant_passe', () => {
  const { code, sortie } = lancer(rapport([{ status: 'Killed' }, { status: 'Timeout' }]));
  expect(code).toBe(0);
  expect(sortie).toContain('2 mutants');
});

/** Une source dont la ligne 3 est annotée pour `EqualityOperator`, avec `raison`. */
const annotee = (raison: string): string =>
  `const a = 1;\n// Stryker disable next-line EqualityOperator: ${raison}\nconst b = a < 2;\n`;

it('un_rapport_dont_chaque_survivant_est_annote_passe', () => {
  const raison = 'équivalent, la valeur ne sert que le typage';
  const mutants = [{ status: 'Killed' }, { status: 'Ignored', statusReason: raison, ligne: 3 }];
  const attendu = { mutants: 2, annotes: 1, refus: [] };
  expect(lireLeRapport(rapport(mutants, annotee(raison)))).toEqual(attendu);
  const enBloc = `/* Stryker disable next-line EqualityOperator: ${raison} */\nconst b = 1 < 2;\n`;
  expect(lireLeRapport(rapport(mutants, enBloc))).toEqual(attendu);
});

it('un_mutant_ignore_sans_annotation_dans_la_source_est_refuse', () => {
  const raison = 'équivalent';
  const ignore = { status: 'Ignored', statusReason: raison, ligne: 3 };
  expect(refus(rapport([ignore], annotee(raison)))).toEqual([]);
  // En bloc, sur la ligne même de l'expression : Stryker l'admet.
  const surLaLigne = `const b = /* Stryker disable next-line EqualityOperator: ${raison} */ 1 < 2;\n`;
  expect(refus(rapport([{ ...ignore, ligne: 1 }], surLaLigne))).toEqual([]);
  // Une raison que Stryker tire de sa configuration.
  const exclu = {
    ...ignore,
    statusReason: 'Ignored because of excluded mutation "EqualityOperator"',
  };
  expect(refus(rapport([exclu], annotee(raison)))).toHaveLength(1);
  // Une annotation d'un autre mutateur, ou placée après le mutant.
  const autre = { ...ignore, mutatorName: 'ArrowFunction' };
  expect(refus(rapport([autre], annotee(raison)))).toHaveLength(1);
  expect(refus(rapport([{ ...ignore, ligne: 1 }], annotee(raison)))).toHaveLength(1);
});

it('un_survivant_est_refuse_avec_son_fichier_sa_ligne_et_son_mutateur', () => {
  const { code, sortie } = lancer(
    rapport([
      { status: 'Killed' },
      { status: 'Survived', ligne: 42, mutatorName: 'BlockStatement' },
    ]),
  );
  expect(code).toBe(1);
  expect(sortie).toContain('file=src/domaine/essai.ts,line=42');
  expect(sortie).toContain('un mutant BlockStatement survit');
});

it('un_mutant_sans_couverture_est_refuse', () => {
  const lignes = refus(rapport([{ status: 'NoCoverage' }]));
  expect(lignes).toHaveLength(1);
  expect(lignes[0]).toContain("n'est atteint par aucun test");
});

it('chaque_survivant_est_nomme', () => {
  const lignes = refus(
    rapport([
      { status: 'Survived', ligne: 3 },
      { status: 'Survived', ligne: 9 },
    ]),
  );
  expect(lignes).toHaveLength(2);
  expect(lignes[1]).toContain('line=9');
});

it('une_annotation_sans_raison_est_refusee', () => {
  for (const raison of [undefined, '', 'Ignored using a comment']) {
    const mutant = { status: 'Ignored', statusReason: raison, ligne: 3 };
    expect(refus(rapport([mutant], annotee(''))), String(raison)).toHaveLength(1);
  }
});

it('une_annotation_sans_next_line_est_refusee', () => {
  const tues = [{ status: 'Killed' }];
  for (const directive of [
    '// Stryker disable EqualityOperator: une raison',
    '// Stryker disable all: une raison',
    '/* Stryker disable EqualityOperator: une raison */',
    '//Stryker disable EqualityOperator: une raison',
    '/*\nStryker disable EqualityOperator: une raison */',
  ]) {
    const lignes = refus(rapport(tues, `const a = 1;\n${directive}\nconst b = 2;\n`));
    expect(lignes, directive).toHaveLength(1);
    expect(lignes[0], directive).toContain('line=2');
  }
});

it('une_annotation_de_tous_les_mutateurs_est_refusee', () => {
  const tues = [{ status: 'Killed' }];
  for (const mutateurs of ['all', 'EqualityOperator, all', 'All']) {
    const source = `// Stryker disable next-line ${mutateurs}: une raison\nconst b = 2;\n`;
    expect(refus(rapport(tues, source)), mutateurs).toHaveLength(1);
  }
});

it('une_annotation_bien_formee_ne_refuse_pas_le_fichier', () => {
  const source =
    '// Stryker disable next-line EqualityOperator,ArrowFunction: all, une raison\nconst b = 2;\n';
  expect(refus(rapport([{ status: 'Killed' }], source))).toEqual([]);
});

it('un_rapport_absent_ou_illisible_est_refuse', () => {
  for (const contenu of [undefined, '{']) {
    const { code, sortie } = lancer(contenu);
    expect(code, String(contenu)).toBe(1);
    expect(sortie, String(contenu)).toContain('::error::Rapport de mutation illisible');
  }
});

it('un_rapport_d_une_autre_forme_leve', () => {
  const sansMutants = JSON.stringify({ files: { 'a.ts': { source: '' } } });
  const sansSource = JSON.stringify({ files: { 'a.ts': { mutants: [] } } });
  const sansPlace = JSON.stringify({
    files: { 'a.ts': { source: '', mutants: [{ status: 'Survived' }] } },
  });
  for (const texte of ['', 'null', '[]', '{}', sansMutants, sansSource, sansPlace]) {
    expect(() => lireLeRapport(texte), texte).toThrow();
  }
});

it('un_rapport_sans_aucun_mutant_est_refuse', () => {
  expect(() => lireLeRapport(rapport([]))).toThrow('aucun mutant');
  expect(() => lireLeRapport('{"files":{}}')).toThrow('aucun mutant');
});

it('un_etat_inconnu_ou_en_attente_est_refuse', () => {
  expect(refus(rapport([{ status: 'Pending' }]))).toHaveLength(1);
  expect(refus(rapport([{ status: 'Nouveau' }]))).toHaveLength(1);
});

it('un_mutant_qui_ne_compile_pas_ou_leve_passe', () => {
  expect(refus(rapport([{ status: 'CompileError' }, { status: 'RuntimeError' }]))).toEqual([]);
});

interface MutantInstrumente extends MutantDeTest {
  location: { start: { line: number } };
}

/** Les mutants que l'instrumenteur installé tire de `source`, avec l'état qu'il leur donne. */
async function instrumenter(
  source: string,
  excludedMutations: string[] = [],
): Promise<MutantDeTest[]> {
  // L'instrumenteur est une dépendance de Stryker, pas du projet : il se résout depuis elle.
  const stryker = realpathSync(join(RACINE, 'node_modules/@stryker-mutator/core'));
  const depuisStryker = createRequire(join(stryker, 'package.json'));
  const module = depuisStryker.resolve('@stryker-mutator/instrumenter');
  const { Instrumenter } = await import(/* @vite-ignore */ pathToFileURL(module).href);
  const muet = { debug() {}, info() {}, warn() {}, isDebugEnabled: () => false };
  const options = { plugins: null, excludedMutations, ignorers: [] };
  const fichiers = [{ name: 'essai.ts', mutate: true, content: source }];
  const { mutants } = await new Instrumenter(muet).instrument(fichiers, options);
  // Un mutant sans état attend sa passe ; ici, il est compté survivant.
  return mutants.map(
    ({ status = 'Survived', statusReason, mutatorName, location }: MutantInstrumente) => ({
      status,
      statusReason,
      mutatorName,
      // L'instrumenteur compte les lignes depuis 0, le rapport depuis 1.
      ligne: location.start.line + 1,
    }),
  );
}

it('une_annotation_sans_raison_est_refusee_sur_un_vrai_instrumenteur', async () => {
  const source = (annotation: string) => `${annotation}\nexport const f = 1 < Date.now();\n`;
  const refusDe = async (annotation: string) =>
    refus(rapport(await instrumenter(source(annotation)), source(annotation))).length;
  const debut =
    '// Stryker disable next-line EqualityOperator,ConditionalExpression,BooleanLiteral';

  const nus = await refusDe('// rien');
  expect(nus).toBeGreaterThan(0);
  expect(await refusDe(debut)).toBe(nus);
  expect(await refusDe(`${debut}:`)).toBe(nus);
  expect(await refusDe(`${debut}: `)).toBe(nus);
  expect(await refusDe(`${debut}: équivalent`)).toBe(0);
  // Ce que la configuration tait n'a pas de raison dans la source.
  const exclu = await instrumenter(source('// rien'), [
    'EqualityOperator',
    'ConditionalExpression',
  ]);
  expect(exclu.some(({ status }) => status === 'Ignored')).toBe(true);
  expect(refus(rapport(exclu, source('// rien')))).toHaveLength(exclu.length);
  // Charger l'instrumenteur et ses analyseurs prend 7 s à froid.
}, 60_000);
