import { expect, it } from 'vitest';
import type { Champ, Valeur, ValeursDeCarte } from './champs.js';
import { type Correction, superposer } from './superposition.js';

const GIT: ValeursDeCarte = {
  recto: 'A',
  verso: 'V',
  aide: null,
  reponses: null,
  definition: null,
  distracteurs: null,
};

/** Une correction d'un champ ; `suite` en ajoute d'autres, ou la marque annulée ou reportée. */
function correction(
  id: string,
  champs: [Champ, Valeur, Valeur, Valeur?][],
  suite: Partial<Correction> = {},
): Correction {
  return {
    id,
    element: 'carte',
    champs: champs.map(([champ, avant, apres, base = avant]) => ({ champ, base, avant, apres })),
    verifieLe: null,
    annulee: false,
    reportee: false,
    ...suite,
  };
}

const RIEN = { valeurs: {}, verifieLe: null, aReporter: [], ecarts: [] };

it('sans_correction_le_texte_de_git', () => {
  expect(superposer(GIT, [])).toStrictEqual(RIEN);
});

it('une_correction_remplace_son_champ_et_lui_seul', () => {
  expect(superposer(GIT, [correction('1', [['recto', 'A', 'B']])])).toStrictEqual({
    ...RIEN,
    valeurs: { recto: 'B' },
  });
});

it('la_derniere_correction_d_un_champ_se_montre', () => {
  const suite = [
    correction('1', [['recto', 'A', 'B']]),
    correction('2', [['recto', 'B', 'C', 'A']]),
  ];
  expect(superposer(GIT, suite).valeurs).toStrictEqual({ recto: 'C' });
});

it('une_annulation_rend_le_texte_d_avant', () => {
  const un = correction('1', [['recto', 'A', 'B']]);
  const deux = correction('2', [['recto', 'B', 'C', 'A']]);
  const annulee = { annulee: true };
  expect(superposer(GIT, [un, { ...deux, ...annulee }]).valeurs).toStrictEqual({ recto: 'B' });
  expect(superposer(GIT, [{ ...un, ...annulee }, deux]).valeurs).toStrictEqual({ recto: 'C' });
  expect(superposer(GIT, [{ ...un, ...annulee }])).toStrictEqual(RIEN);
});

it('un_champ_vide_se_remplit_et_un_champ_rempli_se_vide', () => {
  const git = { ...GIT, reponses: ['a'] };
  const suite = [
    correction('1', [
      ['aide', null, 'x'],
      ['reponses', ['a'], null],
    ]),
  ];
  expect(superposer(git, suite).valeurs).toStrictEqual({ aide: 'x', reponses: null });
});

it('git_porte_le_texte_la_correction_est_a_reporter', () => {
  const suite = [correction('1', [['recto', 'A', 'B']])];
  expect(superposer({ ...GIT, recto: 'B' }, suite)).toStrictEqual({ ...RIEN, aReporter: ['1'] });
});

it('git_porte_une_correction_intermediaire_la_suite_reste_sans_ecart', () => {
  const suite = [
    correction('1', [['recto', 'A', 'B']]),
    correction('2', [['recto', 'B', 'C', 'A']]),
    correction('3', [['recto', 'C', 'D', 'A']]),
  ];
  expect(superposer({ ...GIT, recto: 'C' }, suite)).toStrictEqual({
    ...RIEN,
    valeurs: { recto: 'D' },
    aReporter: ['1', '2'],
  });
});

it('un_geste_a_deux_champs_n_est_reporte_que_si_git_porte_les_deux', () => {
  const suite = [
    correction('1', [
      ['recto', 'A', 'B'],
      ['verso', 'V', 'W'],
    ]),
  ];
  expect(superposer({ ...GIT, recto: 'B' }, suite)).toStrictEqual({
    ...RIEN,
    valeurs: { verso: 'W' },
  });
  expect(superposer({ ...GIT, recto: 'B', verso: 'W' }, suite).aReporter).toEqual(['1']);
});

it('un_troisieme_texte_de_git_laisse_la_correction_et_signale_l_ecart', () => {
  const suite = [correction('1', [['recto', 'A', 'B']])];
  expect(superposer({ ...GIT, recto: 'Z' }, suite)).toStrictEqual({
    ...RIEN,
    valeurs: { recto: 'B' },
    ecarts: [{ champ: 'recto', git: 'Z', montre: 'B' }],
  });
});

it('une_correction_faite_sur_le_texte_neuf_de_git_regle_l_ecart', () => {
  const suite = [
    correction('1', [['recto', 'A', 'B']]),
    correction('2', [['recto', 'B', 'C', 'Z']]),
  ];
  expect(superposer({ ...GIT, recto: 'Z' }, suite)).toStrictEqual({
    ...RIEN,
    valeurs: { recto: 'C' },
  });
});

it('une_correction_reportee_ne_revient_pas_quand_git_change_ensuite', () => {
  const suite = [correction('1', [['recto', 'A', 'B']], { reportee: true })];
  expect(superposer({ ...GIT, recto: 'Z' }, suite)).toStrictEqual(RIEN);
  // Git la porte toujours : elle est déjà marquée.
  expect(superposer({ ...GIT, recto: 'B' }, suite)).toStrictEqual(RIEN);
});

it('une_correction_apres_une_reportee_part_du_texte_de_git', () => {
  const suite = [
    correction('1', [['recto', 'A', 'B']], { reportee: true }),
    correction('2', [['recto', 'B', 'C']]),
  ];
  expect(superposer({ ...GIT, recto: 'B' }, suite)).toStrictEqual({
    ...RIEN,
    valeurs: { recto: 'C' },
  });
  // Git revient au premier texte : aucune correction active n'en est partie.
  expect(superposer(GIT, suite).ecarts).toEqual([{ champ: 'recto', git: 'A', montre: 'C' }]);
});

it('une_correction_annulee_ne_compte_ni_pour_git_ni_pour_l_ecart', () => {
  const suite = [
    correction('1', [['recto', 'A', 'B']], { annulee: true }),
    correction('2', [['recto', 'A', 'C']]),
  ];
  expect(superposer({ ...GIT, recto: 'B' }, suite)).toStrictEqual({
    ...RIEN,
    valeurs: { recto: 'C' },
    ecarts: [{ champ: 'recto', git: 'B', montre: 'C' }],
  });
});

it('la_relecture_est_celle_de_la_derniere_correction_montree', () => {
  const relue = { verifieLe: '2027-01-02' };
  const un = correction('1', [['recto', 'A', 'B']]);
  const deux = correction('2', [['verso', 'V', 'W']]);
  expect(superposer(GIT, [un, { ...deux, ...relue }]).verifieLe).toBe('2027-01-02');
  expect(superposer(GIT, [{ ...un, ...relue }, deux]).verifieLe).toBeNull();
  // La dernière est dans git : reste celle d'avant.
  const git = { ...GIT, verso: 'W' };
  expect(superposer(git, [{ ...un, ...relue }, deux]).verifieLe).toBe('2027-01-02');
  expect(superposer(GIT, [{ ...un, ...relue, annulee: true }]).verifieLe).toBeNull();
});
