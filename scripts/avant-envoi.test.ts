import { execFileSync, execSync, spawnSync } from 'node:child_process';
import {
  chmodSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, expect, it } from 'vitest';

// Le vrai script, lancé par git lui-même : un dépôt temporaire dont le hook `pre-push` l'appelle
// comme le fait celui du modèle, et un dépôt nu local pour distant. Aucun envoi ne sort du poste.
const RACINE = fileURLToPath(new URL('..', import.meta.url)).replaceAll('\\', '/');
// Un texte du cours d'exemple, jamais du vrai cours.
const TEXTE_DU_COURS = 'Gerät zum Schlagen von Eiweiss und Sahne';
const LISTE = '.config/modele-projet/motifs-interdits.txt';
const REFUS = 'avant-envoi : envoi refusé';

let dossier: string;
let depot: string;
let distant: string;

// Hors du cloud, sans liste privée ni dépôt de données désigné, quel que soit l'endroit où les tests
// tournent.
function environnement(env: Record<string, string>): NodeJS.ProcessEnv {
  const base: NodeJS.ProcessEnv = { ...process.env, HOME: join(dossier, 'maison') };
  for (const nom of ['CLAUDE_CODE_REMOTE', 'MOTIFS_INTERDITS', 'ANCRAGE_DONNEES']) delete base[nom];
  return { ...base, ...env };
}

function git(...args: string[]): string {
  return execFileSync('git', ['-C', depot, ...args], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
    env: environnement({}),
  }).trim();
}

function commiter(fichier: string, contenu: string): void {
  writeFileSync(join(depot, fichier), contenu);
  git('add', fichier);
  git('commit', '-q', '-m', `test ${fichier}`);
}

function envoyer(refs: string[], env: Record<string, string> = {}, vers = 'origin', ou = depot) {
  const r = spawnSync('git', ['-C', ou, 'push', vers, ...refs], {
    encoding: 'utf8',
    env: environnement(env),
  });
  return { passe: r.status === 0, erreur: r.stderr };
}

function refsDuDistant(): string[] {
  const sortie = execFileSync('git', ['-C', distant, 'for-each-ref', '--format=%(refname)'], {
    encoding: 'utf8',
  });
  return sortie.split('\n').filter((nom) => nom !== '');
}

const donnees = () => join(dossier, 'ancrage-donnees');

beforeEach(() => {
  // Une espace dans le chemin : le script le cite partout.
  dossier = mkdtempSync(join(tmpdir(), 'avant envoi-'));
  mkdirSync(donnees());
  cpSync(join(RACINE, 'exemple-contenu'), join(donnees(), 'contenu'), { recursive: true });
  distant = join(dossier, 'distant.git');
  execFileSync('git', ['init', '-q', '--bare', distant]);
  depot = join(dossier, 'code');
  mkdirSync(depot);
  git('init', '-q', '-b', 'travail');
  const crochets = join(dossier, 'crochets');
  mkdirSync(crochets);
  writeFileSync(
    join(crochets, 'pre-push'),
    `#!/bin/sh\nexec sh "${RACINE}scripts/avant-envoi.sh" "$@"\n`,
    { mode: 0o755 },
  );
  git('config', 'user.name', 't');
  git('config', 'user.email', 't@exemple.invalid');
  git('config', 'core.hooksPath', crochets);
  git('remote', 'add', 'origin', distant);
  commiter('LISEZMOI.md', 'rien du cours ici\n');
}, 30000);

afterEach(() => {
  rmSync(dossier, { recursive: true, force: true });
});

// Le commit courant est déjà chez le distant, sans passer par le hook.
function dejaPublie(): void {
  git('push', '-q', '--no-verify', 'origin', 'travail');
}

it('laisse_partir_un_envoi_sain', () => {
  const r = envoyer(['travail']);
  expect(r.erreur).not.toContain(REFUS);
  expect(r.passe).toBe(true);
  expect(refsDuDistant()).toEqual(['refs/heads/travail']);
}, 60000);

it('refuse_un_texte_du_cours_qu_un_commit_suivant_a_retire', () => {
  dejaPublie();
  commiter('notes.txt', `${TEXTE_DU_COURS}\n`);
  const fautif = git('rev-parse', 'HEAD');
  git('rm', '-q', 'notes.txt');
  git('commit', '-q', '-m', 'retrait');
  const r = envoyer(['travail:refs/heads/autre']);
  expect(r.passe).toBe(false);
  expect(r.erreur).toContain(`${fautif}/notes.txt`);
  expect(refsDuDistant()).toEqual(['refs/heads/travail']);
}, 60000);

it('cherche_chaque_reference_de_l_envoi', () => {
  git('checkout', '-q', '-b', 'fuite');
  commiter('notes.txt', `${TEXTE_DU_COURS}\n`);
  expect(envoyer(['travail', 'fuite']).passe).toBe(false);
  expect(envoyer(['fuite', 'travail']).passe).toBe(false);
  expect(refsDuDistant()).toEqual([]);
}, 60000);

it('cherche_aussi_quand_le_distant_est_une_adresse', () => {
  git('remote', 'remove', 'origin');
  commiter('notes.txt', `${TEXTE_DU_COURS}\n`);
  const r = envoyer(['travail'], {}, distant);
  expect(r.passe).toBe(false);
  expect(r.erreur).toContain('/notes.txt');
}, 60000);

it('trouve_les_donnees_et_cherche_depuis_un_worktree', () => {
  const arbre = join(dossier, 'code.worktrees', 'sujet');
  git('worktree', 'add', '-q', '-b', 'sujet', arbre);
  expect(envoyer(['sujet'], {}, 'origin', arbre).passe).toBe(true);
  commiter('notes.txt', `${TEXTE_DU_COURS}\n`);
  const r = envoyer(['travail'], {}, 'origin', arbre);
  expect(r.passe).toBe(false);
  expect(r.erreur).toContain('/notes.txt');
}, 60000);

it('refuse_sans_depot_de_donnees_ou_sans_cours', () => {
  rmSync(join(donnees(), 'contenu'), { recursive: true });
  mkdirSync(join(donnees(), 'contenu'));
  expect(envoyer(['travail']).passe).toBe(false);
  rmSync(donnees(), { recursive: true });
  const r = envoyer(['travail']);
  expect(r.passe).toBe(false);
  expect(r.erreur).toContain('dépôt de données absent');
  expect(r.erreur).toContain(`${REFUS}, voir ci-dessus`);
}, 60000);

it('refuse_quand_node_rend_0_sans_avoir_cherche', () => {
  const faux = join(dossier, 'faux');
  mkdirSync(faux);
  writeFileSync(join(faux, 'node'), '#!/bin/sh\nexit 0\n');
  chmodSync(join(faux, 'node'), 0o755);
  const chemin = process.env.PATH ?? process.env.Path ?? '';
  const r = envoyer(['travail'], { PATH: `${faux}${delimiter}${chemin}` });
  expect(r.passe).toBe(false);
  expect(r.erreur).toContain(REFUS);
}, 60000);

it('hors_du_cloud_laisse_passer_sans_recherche_une_etiquette_sur_un_commit_publie', () => {
  dejaPublie();
  rmSync(donnees(), { recursive: true });
  git('tag', '-a', 'v1.2.3', '-m', 'version');
  const r = envoyer(['v1.2.3']);
  expect(r.erreur).not.toContain(REFUS);
  expect(refsDuDistant()).toContain('refs/tags/v1.2.3');
}, 60000);

it('hors_du_cloud_cherche_une_etiquette_sur_un_commit_neuf', () => {
  dejaPublie();
  commiter('notes.txt', `${TEXTE_DU_COURS}\n`);
  git('tag', '-a', 'v1.2.3', '-m', 'version');
  expect(envoyer(['v1.2.3']).passe).toBe(false);
}, 60000);

it('refuse_une_etiquette_posee_sur_un_fichier', () => {
  dejaPublie();
  writeFileSync(join(depot, 'notes.txt'), `${TEXTE_DU_COURS}\n`);
  git('tag', 'v1.2.3', git('hash-object', '-w', 'notes.txt'));
  const r = envoyer(['v1.2.3']);
  expect(r.passe).toBe(false);
  expect(r.erreur).toContain('pas un commit');
}, 60000);

it('laisse_passer_une_suppression_sans_recherche', () => {
  dejaPublie();
  rmSync(donnees(), { recursive: true });
  execFileSync('git', ['-C', distant, 'symbolic-ref', 'HEAD', 'refs/heads/absente']);
  expect(envoyer([':travail']).passe).toBe(true);
  expect(refsDuDistant()).toEqual([]);
}, 60000);

it('refuse_une_ligne_de_git_qu_il_ne_sait_pas_lire', () => {
  dejaPublie();
  const r = envoyer(['HEAD@{0 seconds ago}:refs/heads/autre']);
  expect(r.passe).toBe(false);
  expect(r.erreur).toContain('sans espace');
}, 60000);

it('dans_le_cloud_refuse_sans_liste_privee_et_passe_avec_elle', () => {
  const cloud = { CLAUDE_CODE_REMOTE: 'true' };
  const r = envoyer(['travail'], cloud);
  expect(r.passe).toBe(false);
  expect(r.erreur).toContain('liste privée absente');
  const liste = join(dossier, 'maison', LISTE);
  mkdirSync(join(liste, '..'), { recursive: true });
  writeFileSync(liste, '');
  expect(envoyer(['travail'], cloud).passe).toBe(false);
  writeFileSync(liste, 'motif-factice\n');
  expect(envoyer(['travail'], cloud).passe).toBe(true);
}, 60000);

it('dans_le_cloud_refuse_une_etiquette_meme_sur_un_commit_publie_ou_a_supprimer', () => {
  dejaPublie();
  git('tag', 'v1.2.3');
  git('push', '-q', '--no-verify', 'origin', 'v1.2.3');
  git('tag', 'v1.2.4');
  const cloud = { CLAUDE_CODE_REMOTE: 'true', MOTIFS_INTERDITS: 'motif-factice' };
  for (const ref of ['v1.2.4', ':refs/tags/v1.2.3', 'travail:refs/tags/v1.2.5']) {
    const r = envoyer([ref], cloud);
    expect(r.passe, ref).toBe(false);
    expect(r.erreur).toContain('une étiquette est à Edouard');
  }
  expect(refsDuDistant()).toEqual(['refs/heads/travail', 'refs/tags/v1.2.3']);
}, 60000);

// `prepare`, que pnpm lance à l'installation, par `sh` ou par `cmd`.
it('prepare_pose_les_hooks_du_clone_et_jamais_ceux_d_un_depot_parent', () => {
  const { prepare } = JSON.parse(readFileSync(join(RACINE, 'package.json'), 'utf8')).scripts;
  const pose = (cwd: string) => execSync(prepare, { cwd, stdio: 'ignore', env: environnement({}) });
  git('config', '--unset', 'core.hooksPath');
  const fils = join(depot, 'fils');
  mkdirSync(fils);
  pose(fils); // sans `.git` à lui, comme dans la construction de l'image : rien, et aucun échec
  expect(git('config', '--default', 'absent', '--get', 'core.hooksPath')).toBe('absent');
  pose(depot);
  expect(git('config', '--get', 'core.hooksPath')).toBe('.githooks');
}, 30000);
