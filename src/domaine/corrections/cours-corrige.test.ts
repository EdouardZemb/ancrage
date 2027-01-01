import { expect, it } from 'vitest';
import { analyserContenus } from '../contenu/analyse.js';
import { exempleDeCours } from '../contenu/exemple.fixture.js';
import { valeursDe } from './champs.js';
import { cartesSituees, etatDuCours } from './cours-corrige.js';
import type { Correction } from './superposition.js';

/* Pas de `describe` ici : Stryker ne retrouverait pas ces tests (voir `../acces.test.ts`). */

const [COURS] = analyserContenus(exempleDeCours()).cours;
const MODULES = COURS.modules.flatMap((module) => (module.type === 'cartes' ? [module] : []));
const [PREMIERE, DEUXIEME] = MODULES[0].cartes;
const AILLEURS = MODULES[1].cartes[0];

/** Une correction du recto de cette carte, prise sur `base`. */
const correction = (
  id: string,
  { id: element, recto: base }: { id: string; recto: string },
  apres: string,
  suite: Partial<Correction> = {},
): Correction => ({
  id,
  element,
  champs: [{ champ: 'recto', base, avant: base, apres }],
  verifieLe: null,
  annulee: false,
  reportee: false,
  ...suite,
});

it('chaque_carte_se_situe_comme_le_controle_la_nomme', () => {
  const cartes = cartesSituees(COURS);

  expect(cartes.size).toBe(MODULES.reduce((total, { cartes: c }) => total + c.length, 0));
  expect(cartes.get(DEUXIEME.id)).toStrictEqual({
    carte: DEUXIEME,
    fichier: 'essai/cartes/01-grundbegriffe.yaml',
    lieu: 'cartes[1]',
  });
  expect(cartes.get(AILLEURS.id)?.fichier).toBe('essai/cartes/02-vorsilben.yaml');
});

it('sans_correction_rien_a_poser', () => {
  expect(etatDuCours(COURS, [])).toStrictEqual({
    corrigees: [],
    aReporter: [],
    ecarts: [],
    absentes: [],
  });
});

it('chaque_carte_corrigee_garde_ses_corrections_et_son_fichier', () => {
  const etat = etatDuCours(COURS, [
    correction('1', PREMIERE, 'Neu'),
    correction('2', AILLEURS, 'Anders', { verifieLe: '2027-01-01' }),
  ]);

  expect(etat).toStrictEqual({
    corrigees: [
      {
        fichier: 'essai/cartes/01-grundbegriffe.yaml',
        carte: PREMIERE.id,
        valeurs: { recto: 'Neu' },
        verifieLe: null,
      },
      {
        fichier: 'essai/cartes/02-vorsilben.yaml',
        carte: AILLEURS.id,
        valeurs: { recto: 'Anders' },
        verifieLe: '2027-01-01',
      },
    ],
    aReporter: [],
    ecarts: [],
    absentes: [],
  });
});

it('ce_que_git_porte_deja_ne_se_reecrit_pas', () => {
  const portee = correction('1', { id: PREMIERE.id, recto: 'Alt' }, PREMIERE.recto);

  expect(etatDuCours(COURS, [portee])).toStrictEqual({
    corrigees: [],
    aReporter: ['1'],
    ecarts: [],
    absentes: [],
  });
});

it('un_troisieme_texte_de_git_est_un_ecart_de_sa_carte', () => {
  const etat = etatDuCours(COURS, [correction('1', { id: PREMIERE.id, recto: 'Alt' }, 'Neu')]);

  expect(etat.corrigees.map(({ valeurs }) => valeurs)).toStrictEqual([{ recto: 'Neu' }]);
  expect(etat.ecarts).toStrictEqual([
    { element: PREMIERE.id, champ: 'recto', git: valeursDe(PREMIERE).recto, montre: 'Neu' },
  ]);
});

it('une_carte_partie_du_cours_ne_rend_que_ses_corrections_encore_actives', () => {
  const partie = { id: 'zzzzzzz1', recto: 'Weg' };
  const etat = etatDuCours(COURS, [
    correction('1', partie, 'A'),
    correction('2', partie, 'B', { annulee: true }),
    correction('3', partie, 'C', { reportee: true }),
  ]);

  expect(etat).toStrictEqual({ corrigees: [], aReporter: [], ecarts: [], absentes: ['1'] });
});
