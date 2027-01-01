import { expect, it } from 'vitest';
import { AIDE_MAXIMALE, type ValeursDeCarte } from './champs.js';
import { schemaDeCorrection } from './proposition.js';
import {
  avecLeChamp,
  changements,
  depuisSaisie,
  enTexte,
  manquesDe,
  reprendre,
  versSaisie,
} from './saisie.js';

/* Pas de `describe` ici : Stryker ne retrouverait pas ces tests (voir `../acces.test.ts`). */

const NUE: ValeursDeCarte = {
  recto: 'rüsten',
  verso: 'Gemüse vorbereiten',
  aide: null,
  reponses: null,
  definition: null,
  distracteurs: null,
};
const PLEINE: ValeursDeCarte = {
  recto: 'rüsten',
  verso: 'Gemüse vorbereiten',
  aide: 'Denk an das Messer.',
  reponses: ['vorbereiten', 'putzen'],
  definition: {
    indispensables: ['waschen', 'schälen'],
    enPlus: ['vor dem Kochen'],
    aNePasDire: [{ texte: 'garen', pourquoi: 'Das kommt erst danach.' }, { texte: 'würzen' }],
  },
  distracteurs: { recto: ['dünsten'], verso: ['Gemüse garen', 'Gemüse kühlen'] },
};
const avec = (valeurs: ValeursDeCarte, suite: Partial<ReturnType<typeof versSaisie>>) => ({
  ...versSaisie(valeurs),
  ...suite,
});

it('une_carte_pleine_se_tape_une_ligne_par_element', () => {
  expect(versSaisie(PLEINE)).toStrictEqual({
    recto: 'rüsten',
    verso: 'Gemüse vorbereiten',
    aide: 'Denk an das Messer.',
    reponses: 'vorbereiten\nputzen',
    indispensables: 'waschen\nschälen',
    enPlus: 'vor dem Kochen',
    aNePasDire: [
      { texte: 'garen', pourquoi: 'Das kommt erst danach.' },
      { texte: 'würzen', pourquoi: '' },
      { texte: '', pourquoi: '' },
    ],
    faussesReponses: 'Gemüse garen\nGemüse kühlen',
    faussesQuestions: 'dünsten',
  });
});

it('une_carte_nue_a_des_cases_vides', () => {
  const vide = { texte: '', pourquoi: '' };
  expect(versSaisie(NUE)).toStrictEqual({
    recto: 'rüsten',
    verso: 'Gemüse vorbereiten',
    aide: '',
    reponses: '',
    indispensables: '',
    enPlus: '',
    aNePasDire: [vide, vide, vide],
    faussesReponses: '',
    faussesQuestions: '',
  });
});

it.each([
  ['nue', NUE],
  ['pleine', PLEINE],
  ['sans_points_en_plus', { ...PLEINE, definition: { indispensables: ['a', 'b'] } }],
  ['faux_choix_d_un_seul_sens', { ...PLEINE, distracteurs: { verso: ['x'] } }],
  ['faux_choix_de_l_autre_sens', { ...PLEINE, distracteurs: { recto: ['x'] } }],
])('l_aller_retour_ne_change_rien_%s', (_nom, valeurs) => {
  expect(depuisSaisie(versSaisie(valeurs))).toStrictEqual(valeurs);
  expect(changements(valeurs, versSaisie(valeurs))).toStrictEqual({});
  expect(manquesDe(versSaisie(valeurs))).toStrictEqual([]);
});

it('les_blancs_et_les_lignes_vides_ne_comptent_pas', () => {
  const saisie = avec(PLEINE, {
    recto: ' rüsten ',
    verso: 'Gemüse \n vorbereiten\n',
    aide: ' Denk an das Messer. ',
    reponses: '\n vorbereiten \n\nputzen\n',
    aNePasDire: [
      { texte: ' garen ', pourquoi: ' Das kommt erst danach. ' },
      { texte: ' ', pourquoi: ' ' },
      { texte: 'würzen', pourquoi: ' ' },
    ],
  });
  expect(changements(PLEINE, saisie)).toStrictEqual({});
});

it('seul_ce_qui_change_part_avec_le_texte_montre', () => {
  const proposes = changements(PLEINE, avec(PLEINE, { verso: 'neu', aide: ' ' }));

  expect(proposes).toStrictEqual({
    verso: { avant: 'Gemüse vorbereiten', apres: 'neu' },
    aide: { avant: 'Denk an das Messer.', apres: null },
  });
  expect(schemaDeCorrection.safeParse({ champs: proposes }).success).toBe(true);
});

it('vider_toutes_les_cases_d_un_champ_le_retire', () => {
  const videes = avec(PLEINE, {
    indispensables: '',
    enPlus: '',
    aNePasDire: [],
    faussesReponses: '',
    faussesQuestions: '',
    reponses: ' ',
  });
  expect(depuisSaisie(videes)).toStrictEqual({ ...NUE, aide: PLEINE.aide });
});

it('des_points_en_plus_sans_indispensable_restent_une_definition', () => {
  const vides = { indispensables: '', aNePasDire: [] };
  expect(depuisSaisie(avec(PLEINE, vides)).definition).toStrictEqual({
    indispensables: [],
    enPlus: ['vor dem Kochen'],
  });
  const faux = { ...vides, enPlus: '', aNePasDire: [{ texte: 'garen', pourquoi: '' }] };
  expect(depuisSaisie(avec(PLEINE, faux)).definition).toStrictEqual({
    indispensables: [],
    aNePasDire: [{ texte: 'garen' }],
  });
});

const n = (combien: number) => Array.from({ length: combien }, (_, i) => `x${i}`).join('\n');
const LONG = 'x'.repeat(2001);

it.each([
  ['question_vide', { recto: ' ' }, 'recto', 'vide'],
  ['reponse_vide', { verso: '' }, 'verso', 'vide'],
  ['aide_trop_longue', { aide: 'x'.repeat(AIDE_MAXIMALE + 1) }, 'aide', 'trop_long'],
  ['une_reponse_trop_longue', { reponses: `a\n${LONG}` }, 'reponses', 'trop_long'],
  ['un_faux_choix_trop_long', { faussesReponses: LONG }, 'distracteurs', 'trop_long'],
  [
    'une_raison_trop_longue',
    { aNePasDire: [{ texte: 'a', pourquoi: LONG }] },
    'definition',
    'trop_long',
  ],
  ['trop_de_reponses', { reponses: n(21) }, 'reponses', 'trop_de_lignes'],
  ['trop_de_faux_choix', { faussesReponses: n(21) }, 'distracteurs', 'trop_de_lignes'],
  ['trop_de_fausses_questions', { faussesQuestions: n(21) }, 'distracteurs', 'trop_de_lignes'],
  ['un_seul_indispensable', { indispensables: 'a' }, 'definition', 'points'],
  ['cinq_indispensables', { indispensables: n(5) }, 'definition', 'points'],
  ['quatre_points_en_plus', { enPlus: n(4) }, 'definition', 'points'],
  [
    'une_raison_sans_son_point',
    {
      aNePasDire: [
        { texte: 'garen', pourquoi: '' },
        { texte: '', pourquoi: 'weil' },
      ],
    },
    'definition',
    'points',
  ],
])('un_manque_se_dit_avant_l_envoi_%s', (_nom, suite, champ, manque) => {
  const saisie = avec(PLEINE, suite);
  expect(manquesDe(saisie)).toStrictEqual([{ champ, manque }]);
  // Le serveur refuserait la même chose : l'écran n'invente pas de règle.
  const proposes = changements(PLEINE, saisie);
  expect(schemaDeCorrection.safeParse({ champs: proposes }).success).toBe(false);
});

it('les_bornes_passent', () => {
  const saisie = avec(PLEINE, {
    aide: 'x'.repeat(AIDE_MAXIMALE),
    verso: 'x'.repeat(2000),
    reponses: n(20),
    faussesReponses: n(20),
    indispensables: n(4),
    enPlus: n(3),
  });
  expect(manquesDe(saisie)).toStrictEqual([]);
  expect(schemaDeCorrection.safeParse({ champs: changements(PLEINE, saisie) }).success).toBe(true);
});

it('chaque_manque_se_dit_dans_l_ordre_du_formulaire', () => {
  const saisie = avec(PLEINE, { verso: '', recto: '', indispensables: 'a' });
  expect(manquesDe(saisie).map(({ champ }) => champ)).toStrictEqual([
    'recto',
    'verso',
    'definition',
  ]);
});

it('une_carte_changee_entre_temps_garde_la_saisie_et_prend_le_reste', () => {
  const saisie = avec(PLEINE, { verso: 'mein Text', aide: 'gleich', enPlus: 'mehr' });
  const nouvelles: ValeursDeCarte = {
    ...PLEINE,
    recto: 'neue Frage',
    verso: 'anderer Text',
    aide: 'gleich',
  };

  const repris = reprendre(PLEINE, saisie, nouvelles);

  expect(repris.saisie).toStrictEqual({
    ...versSaisie(nouvelles),
    verso: 'mein Text',
    enPlus: 'mehr',
  });
  // L'aide est la même des deux côtés, les points n'ont changé que chez la personne : aucun conflit.
  expect(repris.conflits).toStrictEqual(['verso']);
  expect(Object.keys(changements(nouvelles, repris.saisie))).toStrictEqual(['verso', 'definition']);
});

it.each([
  ['recto', { recto: 'x' }],
  ['verso', { verso: 'x' }],
  ['aide', { aide: 'x' }],
  ['reponses', { reponses: 'x' }],
  ['definition', { indispensables: 'x', enPlus: 'y', aNePasDire: [] }],
  ['distracteurs', { faussesReponses: 'x', faussesQuestions: 'y' }],
] as const)('chaque_champ_se_garde_et_se_rend_entier_%s', (champ, tapee) => {
  const saisie = avec(PLEINE, {
    ...tapee,
    aNePasDire: [...('aNePasDire' in tapee ? [] : versSaisie(PLEINE).aNePasDire)],
  });

  expect(reprendre(PLEINE, saisie, NUE).saisie).toStrictEqual({
    ...versSaisie(NUE),
    ...tapee,
  });
  expect(avecLeChamp(saisie, champ, PLEINE)).toStrictEqual(versSaisie(PLEINE));
});

it('une_valeur_se_lit_une_ligne_par_texte', () => {
  expect(enTexte(null)).toBe('');
  expect(enTexte('rüsten')).toBe('rüsten');
  expect(enTexte(PLEINE.definition)).toBe(
    'waschen\nschälen\nvor dem Kochen\ngaren\nDas kommt erst danach.\nwürzen',
  );
});
