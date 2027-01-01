import { expect, it } from 'vitest';
import { indexerReponses, type Sens, type UniteDeCarte } from '../cartes/unites.js';
import { hasardScripte, poidsObserves } from '../hasard.fixture.js';
import { hasardDeterministe } from '../hasard.js';
import type { EtatUnite } from '../progression/etat.js';
import { optionsQcm, questionDeQuiz } from './quiz.js';

/* Données factices, écrites à la main (invariant 7). Ce fichier est muté : pas de `describe`. */

function unite(
  id: string,
  sens: Sens,
  type: string,
  question: string,
  reponse: string,
  reponses?: string[],
): UniteDeCarte {
  return {
    id,
    carte: id.replace(':inverse', ''),
    module: 'mc000001',
    numero: 1,
    type,
    sens,
    question,
    reponse,
    ...(reponses === undefined ? {} : { reponses }),
  };
}

const direct = (id: string, type: string, reponse: string) =>
  unite(id, 'direct', type, `Frage ${id}`, reponse);

const etat = (boite: number): EtatUnite => ({
  boite,
  echeance: '2026-10-20',
  justes: 1,
  fausses: 0,
});

const POOL = [
  direct('a1', 'b', 'Organ im Brustkorb'),
  direct('a2', 'b', 'Grosse Drüse'),
  direct('a3', 'b', 'Paariges Organ'),
  direct('a4', 'b', 'Hohlorgan'),
  direct('p1', 'p', 'über dem Mass'),
  direct('p2', 'p', 'unter'),
  direct('p3', 'p', 'schnell'),
];
const INDEX = indexerReponses(POOL);

it('options_qcm_une_bonne_reponse_et_trois_distracteurs_distincts', () => {
  for (const unite of POOL) {
    const options = optionsQcm(unite, POOL, INDEX, hasardDeterministe(11));

    expect(options, unite.id).toHaveLength(4);
    expect(options.filter((o) => o === unite.reponse)).toHaveLength(1);
    expect(new Set(options).size).toBe(4);
    expect(options.every((o) => POOL.some((p) => p.reponse === o))).toBe(true);
  }
});

it('options_qcm_prefere_les_distracteurs_du_meme_type', () => {
  const [a1] = POOL;
  for (let graine = 1; graine <= 30; graine++) {
    const options = optionsQcm(a1, POOL, INDEX, hasardDeterministe(graine));

    // Trois autres unités du type « b » : elles complètent la question avant tout autre type.
    expect([...options].sort()).toEqual(
      ['Organ im Brustkorb', 'Grosse Drüse', 'Paariges Organ', 'Hohlorgan'].sort(),
    );
  }
});

it('options_qcm_complete_avec_les_autres_types_quand_le_type_manque', () => {
  const p1 = POOL[4];
  for (let graine = 1; graine <= 30; graine++) {
    const options = optionsQcm(p1, POOL, INDEX, hasardDeterministe(graine));

    // Deux autres « p », puis une unité d'un autre type.
    expect(options).toHaveLength(4);
    expect(options).toContain('unter');
    expect(options).toContain('schnell');
    expect(options.filter((o) => ['über dem Mass', 'unter', 'schnell'].includes(o))).toHaveLength(
      3,
    );
  }
});

it('options_qcm_ne_repete_jamais_un_meme_texte', () => {
  const pool = [
    direct('a1', 'b', 'Organ'),
    direct('a2', 'b', 'Drüse'),
    direct('a3', 'b', 'Drüse'),
    direct('a4', 'b', 'Organ'),
    direct('a5', 'p', 'Drüse'),
    direct('a6', 'p', 'Hülle'),
    direct('a7', 'p', 'Gefäss'),
  ];

  for (let graine = 1; graine <= 30; graine++) {
    const options = optionsQcm(pool[0], pool, indexerReponses(pool), hasardDeterministe(graine));

    // « Organ » est la bonne réponse : ses doublons ne sont pas des distracteurs.
    expect(options.filter((o) => o === 'Organ')).toHaveLength(1);
    expect(new Set(options).size).toBe(options.length);
    expect(options).toHaveLength(4);
  }
});

it('options_qcm_garde_le_sens_de_la_question', () => {
  const pool = [
    direct('a1', 'b', 'Organ'),
    direct('a2', 'b', 'Drüse'),
    direct('a3', 'b', 'Hülle'),
    direct('a4', 'b', 'Gefäss'),
    unite('a1:inverse', 'inverse', 'b', 'Organ', 'Herz'),
    unite('a2:inverse', 'inverse', 'b', 'Drüse', 'Leber'),
    unite('a3:inverse', 'inverse', 'b', 'Hülle', 'Pleura'),
    unite('a4:inverse', 'inverse', 'b', 'Gefäss', 'Vene'),
  ];
  const index = indexerReponses(pool);

  for (let graine = 1; graine <= 20; graine++) {
    expect([...optionsQcm(pool[0], pool, index, hasardDeterministe(graine))].sort()).toEqual([
      'Drüse',
      'Gefäss',
      'Hülle',
      'Organ',
    ]);
    expect([...optionsQcm(pool[4], pool, index, hasardDeterministe(graine))].sort()).toEqual([
      'Herz',
      'Leber',
      'Pleura',
      'Vene',
    ]);
  }
});

it('options_qcm_inverse_sans_distracteur_accepte_par_la_question', () => {
  // Deux cartes ont la même question inverse : chacune accepte la réponse de l'autre.
  const pool = [
    unite('a1:inverse', 'inverse', 'b', 'Kuchenbasis', 'Hefeteig ruhend'),
    unite('a2:inverse', 'inverse', 'b', 'Kuchenbasis', 'Hefeteig'),
    unite('a3:inverse', 'inverse', 'b', 'Gelbe Frucht', 'Zitrus'),
    unite('a4:inverse', 'inverse', 'b', 'Kaltes Getränk', 'Limonade'),
    unite('a5:inverse', 'inverse', 'b', 'Warmes Getränk', 'Tee'),
    unite('a6:inverse', 'inverse', 'b', 'Heisse Suppe', 'Bouillon'),
  ];
  const index = indexerReponses(pool);

  for (let graine = 1; graine <= 40; graine++) {
    const options = optionsQcm(pool[0], pool, index, hasardDeterministe(graine));

    expect(options.filter((o) => o === 'Hefeteig ruhend')).toHaveLength(1);
    expect(options).not.toContain('Hefeteig');
    expect(options).toHaveLength(4);
  }
});

it('options_qcm_inverse_exclut_une_reponse_ecrite_autrement', () => {
  // « Citrus » et « Zitrus » comptent pour la même chose (c → z devant i).
  const pool = [
    unite('a1:inverse', 'inverse', 'b', 'Gelbe Frucht', 'Zitrus'),
    unite('a2:inverse', 'inverse', 'b', 'Gelbe Frucht, englisch geschrieben', 'Citrus'),
    unite('a3:inverse', 'inverse', 'b', 'Kaltes Getränk', 'Limonade'),
    unite('a4:inverse', 'inverse', 'b', 'Warmes Getränk', 'Tee'),
    unite('a5:inverse', 'inverse', 'b', 'Heisse Suppe', 'Bouillon'),
    unite('a6:inverse', 'inverse', 'b', 'Süsse Beilage', 'Kompott'),
  ];
  const index = indexerReponses(pool);

  for (let graine = 1; graine <= 40; graine++) {
    const options = optionsQcm(pool[0], pool, index, hasardDeterministe(graine));

    expect(options).not.toContain('Citrus');
    expect(options.filter((o) => o === 'Zitrus')).toHaveLength(1);
    expect(options).toHaveLength(4);
  }
});

it('options_qcm_direct_ecarte_une_definition_commune', () => {
  const pool = [
    direct('a1', 'b', 'Zitrus, sauer'),
    direct('a2', 'b', 'Citrus'),
    direct('a3', 'b', 'Tee'),
    direct('a4', 'b', 'Bouillon'),
  ];

  const options = optionsQcm(pool[0], pool, indexerReponses(pool), hasardDeterministe(2));

  expect([...options].sort()).toEqual(['Bouillon', 'Tee', 'Zitrus, sauer']);
});

it('options_qcm_direct_ecarte_l_autre_definition_du_meme_terme', () => {
  const pool = [
    unite('a1', 'direct', 'b', 'Rahm', 'Schweizer Wort für Sahne'),
    unite('a2', 'direct', 'b', 'Rahm', 'fetter Teil der Milch'),
    unite('a3', 'direct', 'b', 'Anke', 'Butter'),
  ];

  const options = optionsQcm(pool[0], pool, indexerReponses(pool), hasardDeterministe(2));

  expect([...options].sort()).toEqual(['Butter', 'Schweizer Wort für Sahne']);
});

it('options_qcm_revient_a_l_ancienne_regle_quand_tout_se_recouvre', () => {
  const pool = [
    direct('a1', 'b', 'Obst, rot'),
    direct('a2', 'b', 'Obst, gelb'),
    direct('a3', 'b', 'Obst, rot'),
  ];

  const options = optionsQcm(pool[0], pool, indexerReponses(pool), hasardDeterministe(2));

  expect([...options].sort()).toEqual(['Obst, gelb', 'Obst, rot']);
});

it('options_qcm_revenu_a_l_ancienne_regle_n_ecarte_que_ce_que_la_question_accepte', () => {
  const inverses = [
    unite('a1:inverse', 'inverse', 'b', 'Kuchenbasis', 'Hefeteig ruhend'),
    unite('a2:inverse', 'inverse', 'b', 'Kuchenbasis', 'Hefeteig'),
    unite('a3:inverse', 'inverse', 'b', 'Kuchenbasis, süss', 'Mürbeteig'),
  ];
  const index = indexerReponses(inverses);
  expect([...optionsQcm(inverses[0], inverses, index, hasardDeterministe(1))].sort()).toEqual([
    'Hefeteig ruhend',
    'Mürbeteig',
  ]);

  // Une directe n'écarte que le texte identique.
  const directes = [direct('a1', 'b', 'Obst, rot'), direct('a2', 'b', 'Obst')];
  const options = optionsQcm(directes[0], directes, new Map(), hasardDeterministe(1));
  expect([...options].sort()).toEqual(['Obst', 'Obst, rot']);
});

/** Des définitions sans rien de commun avec la question, puis de moins en moins de lettres communes. */
const PROCHES = [
  'Kuchenform',
  'Kuchenblech',
  'Kuchenrost',
  'Kuchenteig',
  'Kuchenguss',
  'Kuchengabel',
];
const LOINTAINES = ['Zimt', 'Öl', 'Pilz', 'Dill', 'Wild', 'Salz'];

it('options_qcm_tire_parmi_les_six_plus_proches', () => {
  const question = direct('q', 'b', 'Kuchenplatte');
  // Une réponse répétée ne prend qu'une des six places.
  const pool = [
    question,
    ...[...LOINTAINES, ...PROCHES, 'Kuchenform'].map((x, i) => ({
      ...direct(`a${i}`, 'b', x),
      question: '…',
    })),
  ];
  const vues = new Set<string>();

  for (let graine = 1; graine <= 60; graine++) {
    const options = optionsQcm(question, pool, new Map(), hasardDeterministe(graine));
    expect(options).toHaveLength(4);
    for (const option of options) vues.add(option);
  }

  expect([...vues].sort()).toEqual(['Kuchenplatte', ...PROCHES].sort());
});

it('options_qcm_complete_parmi_les_six_plus_proches_des_autres_types', () => {
  const question = direct('q', 'b', 'Kuchenplatte');
  const pool = [
    ...['Kuchenplatten', 'Kuchenplatt'].map((x, i) => direct(`b${i}`, 'b', x)),
    ...PROCHES.map((x, i) => direct(`a${i}`, 'p', x)),
  ].map((x) => ({ ...x, question: '…' }));
  const vues = new Set<string>();

  for (let graine = 1; graine <= 60; graine++) {
    const options = optionsQcm(question, pool, new Map(), hasardDeterministe(graine));
    expect(options).toHaveLength(4);
    for (const x of options) if (PROCHES.includes(x)) vues.add(x);
  }

  // Les deux cartes du même type ne prennent aucune des six places.
  expect([...vues].sort()).toEqual([...PROCHES].sort());
});

it('options_qcm_varie_a_ressemblance_egale', () => {
  const question = { ...direct('q', 'b', 'Mehl'), question: '…' };
  const pool = ['Zi', 'Öd', 'Pu', 'Ba', 'Wa', 'Sa', 'Ga', 'Ky'].map((x, i) => ({
    ...direct(`a${i}`, 'b', x),
    question: '?',
  }));
  const vues = new Set<string>();

  for (let graine = 1; graine <= 60; graine++) {
    for (const x of optionsQcm(question, pool, new Map(), hasardDeterministe(graine))) vues.add(x);
  }

  expect(vues.size).toBe(9);
});

it('options_qcm_met_la_bonne_reponse_a_toutes_les_places', () => {
  const places = new Set<number>();
  for (let graine = 1; graine <= 60; graine++) {
    const options = optionsQcm(POOL[0], POOL, INDEX, hasardDeterministe(graine));
    places.add(options.indexOf(POOL[0].reponse));
  }
  expect([...places].sort()).toEqual([0, 1, 2, 3]);
});

/** Six cartes très proches de la question, puis une septième qui n'a rien de commun avec elle. */
const AUTOUR = PROCHES.map((x, i) => direct(`a${i}`, 'b', x));

it.each([
  ['la question la nomme', { confonduAvec: 'loin' }, {}],
  ['elle nomme la question', {}, { confonduAvec: 'q' }],
])('options_qcm_propose_toujours_la_carte_confondue : %s', (_nom, surQuestion, surAutre) => {
  const question = { ...direct('q', 'b', 'Kuchenplatte'), ...surQuestion };
  // D'un autre type : seul le lien la fait venir.
  const loin = { ...direct('loin', 'z', 'Zimt'), ...surAutre };

  for (let graine = 1; graine <= 20; graine++) {
    const pool = [question, ...AUTOUR, loin];
    expect(optionsQcm(question, pool, new Map(), hasardDeterministe(graine))).toContain('Zimt');
  }
  // Hors du tirage, elle est ignorée.
  expect(optionsQcm(question, AUTOUR, new Map(), hasardDeterministe(1))).not.toContain('Zimt');
});

it('options_qcm_propose_d_abord_les_distracteurs_ecrits', () => {
  const ecrits = Object.freeze(['Eins', 'Zwei']) as string[];
  const question = { ...direct('q', 'b', 'Kuchenplatte'), distracteurs: ecrits };

  for (let graine = 1; graine <= 20; graine++) {
    const options = optionsQcm(question, AUTOUR, new Map(), hasardDeterministe(graine));
    expect(options).toHaveLength(4);
    expect(options).toEqual(expect.arrayContaining(['Kuchenplatte', 'Eins', 'Zwei']));
  }
});

it('options_qcm_avec_un_distracteur_ecrit_ne_revient_pas_a_l_ancienne_regle', () => {
  const question = { ...direct('q', 'b', 'Obst, rot'), distracteurs: ['Gemüse'] };
  const pool = [question, direct('a2', 'b', 'Obst, gelb')];

  const options = optionsQcm(question, pool, new Map(), hasardDeterministe(1));

  expect([...options].sort()).toEqual(['Gemüse', 'Obst, rot']);
});

it('options_qcm_met_les_distracteurs_ecrits_avant_la_carte_confondue', () => {
  const question = {
    ...direct('q', 'b', 'Kuchenplatte'),
    distracteurs: ['Eins', 'Zwei', 'Drei'],
    confonduAvec: 'loin',
  };

  const pool = [question, direct('loin', 'b', 'Zimt')];
  const options = optionsQcm(question, pool, new Map(), hasardDeterministe(1));

  expect([...options].sort()).toEqual(['Drei', 'Eins', 'Kuchenplatte', 'Zwei']);
});

it('options_qcm_garde_une_liste_incomplete_ecrite_pour_une_question', () => {
  const incomplete = (type: string) =>
    optionsQcm(
      { ...direct('q', type, 'Mehl, Ei, Milch'), distracteurs: ['Mehl, Ei'] },
      [],
      new Map(),
      hasardDeterministe(1),
    );

  expect(incomplete('q')).toContain('Mehl, Ei');
  expect(incomplete('g')).toContain('Mehl, Ei');
  expect(incomplete('b')).toEqual(['Mehl, Ei, Milch']);
});

it('options_qcm_tire_parmi_plus_de_trois_distracteurs_ecrits', () => {
  const question = {
    ...direct('q', 'b', 'Kuchenplatte'),
    distracteurs: ['Eins', 'Zwei', 'Drei', 'Vier'],
  };
  const vues = new Set<string>();
  for (let graine = 1; graine <= 40; graine++) {
    const options = optionsQcm(question, AUTOUR, new Map(), hasardDeterministe(graine));
    expect(options).toHaveLength(4);
    for (const x of options) vues.add(x);
  }
  expect([...vues].sort()).toEqual(['Drei', 'Eins', 'Kuchenplatte', 'Vier', 'Zwei']);
});

it('options_qcm_ecarte_un_distracteur_ecrit_qui_serait_juste', () => {
  const directe = {
    ...direct('q', 'b', 'Sahne, fett'),
    distracteurs: ['fett, Sahne', 'Sahne, fett', 'Sahne, mager'],
  };
  expect([...optionsQcm(directe, [], new Map(), hasardDeterministe(1))].sort()).toEqual([
    'Sahne, fett',
    'Sahne, mager',
  ]);

  const inverse = {
    ...unite('q:inverse', 'inverse', 'b', 'Gelbe Frucht', 'Zitrus, gelb'),
    distracteurs: ['citrus', 'gelb', 'gelb, Zitrone'],
  };
  const index = indexerReponses([inverse]);
  expect([...optionsQcm(inverse, [], index, hasardDeterministe(1))].sort()).toEqual([
    'Zitrus, gelb',
    'gelb, Zitrone',
  ]);
});

it('options_qcm_inverse_juge_un_distracteur_ecrit_sur_ce_que_la_question_accepte', () => {
  const question = {
    ...unite('q:inverse', 'inverse', 'b', 'Sahne', 'Rahm, fett', ['Obers']),
    // Une autre réponse de la carte, deux textes vides, et une partie du terme, qu'elle n'accepte pas.
    distracteurs: ['Obers', '', ' ', 'Rahm'],
  };

  const options = optionsQcm(question, [], indexerReponses([question]), hasardDeterministe(1));

  expect([...options].sort()).toEqual(['Rahm', 'Rahm, fett']);
});

it.each([
  ['un texte', 'Eins'],
  ['rien', null],
  ['un objet', { 0: 'Eins' }],
  ['des valeurs qui ne sont pas des textes', [1, null, '', ' ']],
])('options_qcm_ignore_des_distracteurs_illisibles : %s', (_nom, distracteurs) => {
  const question = { ...direct('q', 'b', 'Kuchenplatte'), distracteurs: distracteurs as string[] };

  const options = optionsQcm(question, AUTOUR, new Map(), hasardDeterministe(3));

  expect(options).toHaveLength(4);
  expect(options.every((x) => x === 'Kuchenplatte' || PROCHES.includes(x))).toBe(true);
});

it('options_qcm_avec_peu_d_unites_rend_moins_de_quatre_options', () => {
  const pool = [direct('a1', 'b', 'Organ'), direct('a2', 'b', 'Drüse'), direct('a3', 'p', 'Hülle')];

  const options = optionsQcm(pool[0], pool, indexerReponses(pool), hasardDeterministe(1));

  // Comme le prototype : on n'invente pas de distracteur.
  expect([...options].sort()).toEqual(['Drüse', 'Hülle', 'Organ']);
  expect(optionsQcm(pool[0], [pool[0]], indexerReponses(pool), hasardDeterministe(1))).toEqual([
    'Organ',
  ]);
});

it('options_qcm_ne_modifie_ni_le_pool_ni_les_reponses_partagees', () => {
  const reponses = Object.freeze(['hyper', 'ueber']) as string[];
  const pool = Object.freeze([
    Object.freeze(unite('a1:inverse', 'inverse', 'p', 'über dem Mass', 'hyper-', reponses)),
    Object.freeze(unite('a2:inverse', 'inverse', 'p', 'unter', 'hypo-')),
    Object.freeze(unite('a3:inverse', 'inverse', 'p', 'schnell', 'tachy-')),
    Object.freeze(unite('a4:inverse', 'inverse', 'p', 'langsam', 'brady-')),
  ]);

  const options = optionsQcm(pool[0], pool, indexerReponses(pool), hasardDeterministe(3));

  expect(options).toHaveLength(4);
  expect(reponses).toEqual(['hyper', 'ueber']);
  expect(pool.map((u) => u.id)).toEqual(['a1:inverse', 'a2:inverse', 'a3:inverse', 'a4:inverse']);
});

const A = direct('a', 'b', 'Antwort A');
const B = direct('b', 'b', 'Antwort B');
const C = direct('c', 'b', 'Antwort C');
const D = direct('d', 'b', 'Antwort D');
const E = direct('e', 'b', 'Antwort E');
const CHOIX = [A, B, C, D];

it('quiz_pondere_par_la_boite', () => {
  const etats = new Map<string, EtatUnite>([
    // Neuve, boîte 3 : poids 3. Boîtes 4 et 5, déjà sues : poids 1.
    ['b', etat(3)],
    ['c', etat(4)],
    ['d', etat(5)],
  ]);

  // La liste pondérée est a a a b b b c d : huit cases.
  const poids = poidsObserves(
    8,
    (hasard) => questionDeQuiz(CHOIX, etats, new Map(), [...CHOIX, E], hasard),
    (q) => q.unite.id,
  );

  expect(Object.fromEntries(poids)).toEqual({ a: 3, b: 3, c: 1, d: 1 });
});

it('quiz_tire_d_abord_l_unite_puis_les_options', () => {
  const etats = new Map<string, EtatUnite>();

  // Le premier tirage choisit l'unité (3 cases par unité neuve) ; les suivants, les options.
  const q = questionDeQuiz(CHOIX, etats, new Map(), [...CHOIX, E], hasardScripte([0.99]));

  expect(q.unite.id).toBe('d');
  expect(q.options).toHaveLength(4);
  expect(q.options).toContain('Antwort D');
});

it('quiz_propose_des_options_tirees_du_pool_d_options', () => {
  // Le pool du tirage peut être réduit à un sens ; les options viennent de tout le chapitre.
  const q = questionDeQuiz([A], new Map(), new Map(), [A, B, C, D, E], hasardDeterministe(5));

  expect(q.unite).toBe(A);
  expect(q.options).toHaveLength(4);
  expect(q.options.filter((o) => o === 'Antwort A')).toHaveLength(1);
  expect(
    q.options.every((o) =>
      ['Antwort A', 'Antwort B', 'Antwort C', 'Antwort D', 'Antwort E'].includes(o),
    ),
  ).toBe(true);
});

it('quiz_sans_unite_a_tirer_leve_une_erreur_claire', () => {
  expect(() => questionDeQuiz([], new Map(), new Map(), CHOIX, hasardDeterministe(1))).toThrow(
    RangeError,
  );
});

it('dans_un_cours_de_langue_deux_phrases_qui_partagent_un_morceau_s_opposent', () => {
  const phrases = ['Ja, gern.', 'Ja, bitte.', 'Ja, morgen.', 'Ja, gern!'].map((reponse, n) => ({
    ...unite(`l${n}:inverse`, 'inverse', 'p', `Phrase ${n}`, reponse),
    langueApprise: 'de' as const,
  }));
  const options = optionsQcm(phrases[0], phrases, indexerReponses(phrases), hasardDeterministe(3));
  // « Ja, gern! » dit la même chose : ce ne serait pas une mauvaise réponse.
  expect([...options].sort()).toEqual(['Ja, bitte.', 'Ja, gern.', 'Ja, morgen.']);
  const directes = phrases.map((x) => ({ ...x, sens: 'direct' as const }));
  const choix = optionsQcm(directes[0], directes, new Map(), hasardDeterministe(3));
  expect([...choix].sort()).toEqual(['Ja, bitte.', 'Ja, gern.', 'Ja, morgen.']);
});

it('dans_un_cours_de_langue_un_distracteur_ecrit_se_compare_comme_une_phrase', () => {
  const inverse = {
    ...unite('m1:inverse', 'inverse', 'p', 'Phrase', 'Ja, gern.'),
    langueApprise: 'de' as const,
    distracteurs: ['Ja gern', 'Ja'],
  };
  const de = (x: UniteDeCarte) =>
    [...optionsQcm(x, [x], indexerReponses([x]), hasardDeterministe(3))].sort();
  expect(de(inverse)).toEqual(['Ja', 'Ja, gern.']);
  expect(de({ ...inverse, sens: 'direct' })).toEqual(['Ja', 'Ja, gern.']);
});

it('en_anglais_un_distracteur_dont_une_lecture_est_acceptee_ne_se_propose_pas', () => {
  // « She's » se lit aussi « she has » : la seule lecture acceptée suffit à l'écarter.
  const inverse = {
    ...unite('m2:inverse', 'inverse', 'p', 'Phrase', 'She is painting.'),
    langueApprise: 'en' as const,
    distracteurs: ["She's painting", 'She paints'],
  };
  const options = optionsQcm(inverse, [inverse], indexerReponses([inverse]), hasardDeterministe(3));
  expect([...options].sort()).toEqual(['She is painting.', 'She paints']);
});

it('en_anglais_une_reponse_dont_une_lecture_est_acceptee_ne_complete_pas_un_quiz', () => {
  // La seule autre carte dit la même chose : le repli ne la reprend pas.
  const cartes = ['She has painted it.', "She's painted it."].map((reponse, n) => ({
    ...unite(`a${n}:inverse`, 'inverse', 'p', `Phrase ${n}`, reponse),
    langueApprise: 'en' as const,
  }));
  const options = optionsQcm(cartes[0], cartes, indexerReponses(cartes), hasardDeterministe(3));
  expect(options).toEqual(['She has painted it.']);
});

it('options_qcm_tire_les_cartes_au_meme_recto_quand_leurs_extraits_different', () => {
  const portee = (id: string, notes: string, reponse: string): UniteDeCarte => ({
    ...unite(id, 'direct', 'n', 'Welcher Ton?', reponse),
    musique: { question: { portee: 'sol', notes } },
  });
  const soeurs = [
    portee('n1', 'C', 'Anton'),
    portee('n2', 'D', 'Berta'),
    portee('n3', 'E', 'Cäsar'),
    portee('n4', 'F', 'Dora'),
    // La même portée qu'une autre, et la même réponse qu'une autre : ni l'une ni l'autre ne sert.
    portee('n5', ' C ', 'Emil'),
    portee('n6', 'G', 'Anton'),
  ];
  const textes = [direct('t1', 'k', 'Sieb'), direct('t2', 'k', 'Topf')];
  const pool = [...soeurs, ...textes];
  const options = optionsQcm(soeurs[0], pool, indexerReponses(pool), hasardDeterministe(7));
  expect(options.toSorted()).toEqual(['Anton', 'Berta', 'Cäsar', 'Dora']);
});
