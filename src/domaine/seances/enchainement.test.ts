import { expect, it } from 'vitest';
import type { EtapeDePlanning, Planning } from '../contenu/modele.js';
import {
  anticipeeDeTest,
  examenRemisDeTest,
  ouvertureDeTest,
  pretestDeTest,
  reponseDeTest,
  reponseHauteDeTest,
} from '../evenements.fixture.js';
import type { Evenement } from '../journal/evenement.js';
import { type CoursDeLangue, coursDeLangueDeTest } from './cours-de-langue.fixture.js';
import {
  estFait,
  type Ouvertes,
  ouvertesCeJour,
  ouverturesAEcrire,
  ouverturesDuJournal,
  type PourOuvrir,
  pasDuProgramme,
  planningEnchaine,
  resteDuPas,
  suiteAOuvrir,
  vuesDuJournal,
} from './enchainement.js';

/*
 * Le programme qui suit l'effort (lot LG7). Données factices, écrites à la main (invariant 7) : cinq
 * étapes sur quatre dates, deux paliers.
 */

const etape = (id: string, seance: string, palier = 'pa000001'): EtapeDePlanning => ({
  id,
  titre: `Étape ${id}`,
  seance,
  genre: 'cours',
  modules: [`mo-${id}`],
  palier,
});

const PLANNING: Planning = {
  effort: true,
  etapes: [
    etape('e1', '2027-01-04'),
    etape('e2', '2027-01-11'),
    etape('e3', '2027-01-11'),
    etape('e4', '2027-01-18', 'pa000002'),
    etape('e5', '2027-01-25', 'pa000002'),
  ],
  paliers: [
    {
      id: 'pa000001',
      titre: 'Un',
      but: 'A1',
      examen: { date: '2027-01-17', taille: 20, barre: 0.6 },
    },
    {
      id: 'pa000002',
      titre: 'Deux',
      but: 'A2',
      examen: { date: '2027-02-01', taille: 20, barre: 0.6 },
    },
  ],
};

const DEPART = '2027-01-04';

/** Ce qui est ouvert ; rien n'est au journal, et rien n'est fait, sauf mention. */
const ouvertes = (essai: Partial<PourOuvrir> = {}): Ouvertes =>
  ouvertesCeJour({
    planning: PLANNING,
    depart: DEPART,
    aujourdhui: DEPART,
    posees: new Map(),
    fait: () => false,
    ...essai,
  });

const posees = (...jours: [string, string][]) => new Map(jours);

it('un_pas_reunit_les_etapes_de_meme_date_ecrite', () => {
  const pas = pasDuProgramme(PLANNING, DEPART);
  expect(pas.map((etapes) => etapes.map(({ id }) => id))).toEqual([
    ['e1'],
    ['e2', 'e3'],
    ['e4'],
    ['e5'],
  ]);
});

it('qui_commence_n_a_que_le_premier_pas', () => {
  expect(ouvertes()).toEqual({ pas: [DEPART], examens: new Map() });
  // Commencé plus tard que les dates écrites : le premier pas s'ouvre ce jour-là, et lui seul.
  const plusTard = { depart: '2027-01-20', aujourdhui: '2027-01-20' };
  expect(ouvertes(plusTard)).toEqual({ pas: ['2027-01-20'], examens: new Map() });
});

it('sans_pas_ouvert_rien_ne_se_demande_de_lui', () => {
  const fait = () => {
    throw new Error('aucun pas à juger');
  };
  expect(ouvertes({ depart: '2027-01-02', aujourdhui: '2027-01-02', fait }).pas).toEqual([]);
});

it('avant_la_premiere_date_rien_n_est_ouvert', () => {
  const avant = { depart: '2027-01-02', aujourdhui: '2027-01-02' };
  expect(ouvertes(avant)).toEqual({ pas: [], examens: new Map() });
  // Commencé l'avant-veille, le programme n'a toujours rien ouvert.
  expect(ouvertes({ ...avant, aujourdhui: '2027-01-03' })).toEqual({ pas: [], examens: new Map() });
});

it('a_l_arrivee_de_la_cle_ce_que_les_dates_ecrites_ont_ouvert_le_reste', () => {
  expect(ouvertes({ aujourdhui: '2027-01-18' })).toEqual({
    pas: ['2027-01-04', '2027-01-11', '2027-01-18'],
    examens: new Map([['pa000001', '2027-01-17']]),
  });
  // L'examen du palier, ouvert à sa date écrite avant que le palier suivant ne s'ouvre.
  expect(ouvertes({ aujourdhui: '2027-01-17' }).examens).toEqual(
    new Map([['pa000001', '2027-01-17']]),
  );
  expect(ouvertes({ aujourdhui: '2027-01-16' }).examens).toEqual(new Map());
});

it('le_pas_suivant_s_ouvre_quand_le_courant_est_fait_trois_jours_au_moins_apres_lui', () => {
  const fait = () => true;
  const e1 = posees(['e1', '2027-01-04']);
  expect(ouvertes({ posees: e1, fait, aujourdhui: '2027-01-06' }).pas).toEqual(['2027-01-04']);
  expect(ouvertes({ posees: e1, fait, aujourdhui: '2027-01-07' }).pas).toEqual([
    '2027-01-04',
    '2027-01-07',
  ]);
  // Pas fait, il attend, si tard que ce soit, même passé les dates écrites.
  expect(ouvertes({ posees: e1, aujourdhui: '2027-03-01' }).pas).toEqual(['2027-01-04']);
});

it('seul_le_dernier_pas_ouvert_doit_etre_fait', () => {
  const vus: unknown[] = [];
  ouvertes({
    posees: posees(['e1', '2027-01-04'], ['e2', '2027-01-07'], ['e3', '2027-01-07']),
    aujourdhui: '2027-01-12',
    fait: (pas) => vus.push(pas.map(({ id }) => id)) < 0,
  });
  expect(vus).toEqual([['e2', 'e3']]);
});

it('ce_qui_est_au_journal_est_ouvert_et_ouvre_ce_qui_precede', () => {
  // `e2` ajoutée au programme après coup, ou son ouverture perdue : elle prend le jour de la suivante.
  expect(ouvertes({ posees: posees(['e4', '2027-01-09']), aujourdhui: '2027-01-12' }).pas).toEqual([
    '2027-01-09',
    '2027-01-09',
    '2027-01-09',
  ]);
  expect(
    ouvertes({
      posees: posees(['e1', '2027-01-04'], ['e3', '2027-01-08'], ['e2', '2027-01-07']),
      aujourdhui: '2027-01-12',
    }).pas,
  ).toEqual(['2027-01-04', '2027-01-07']);
  // Deux étapes d'un pas ouvertes sur deux appareils : le premier des deux jours, dans un sens ou l'autre.
  const inverse = posees(['e3', '2027-01-07'], ['e2', '2027-01-08']);
  expect(ouvertes({ posees: inverse, aujourdhui: '2027-01-12' }).pas).toEqual([
    '2027-01-07',
    '2027-01-07',
  ]);
});

it('une_horloge_en_avance_n_ouvre_rien_pour_plus_tard', () => {
  expect(ouvertes({ posees: posees(['e1', '2027-02-20']), aujourdhui: '2027-01-12' }).pas).toEqual([
    '2027-01-12',
  ]);
});

it('des_jours_au_journal_ne_reculent_pas_d_un_pas_au_suivant', () => {
  expect(
    ouvertes({
      posees: posees(['e1', '2027-01-10'], ['e2', '2027-01-07']),
      aujourdhui: '2027-01-12',
    }).pas,
  ).toEqual(['2027-01-07', '2027-01-07']);
});

it('l_examen_d_un_palier_s_ouvre_quand_son_dernier_pas_est_fait', () => {
  const duPalier = posees(['e1', '2027-01-04'], ['e2', '2027-01-07'], ['e3', '2027-01-07']);
  const le8 = { posees: duPalier, aujourdhui: '2027-01-08' };
  expect(ouvertes(le8).examens).toEqual(new Map());
  // Le pas d'après attend son troisième jour ; l'examen, non.
  expect(ouvertes({ ...le8, fait: () => true })).toEqual({
    pas: ['2027-01-04', '2027-01-07'],
    examens: new Map([['pa000001', '2027-01-08']]),
  });
  // Le palier d'avant le dernier : fait, le premier pas n'ouvre aucun examen.
  const le5 = { posees: posees(['e1', '2027-01-04']), aujourdhui: '2027-01-05', fait: () => true };
  expect(ouvertes(le5).examens).toEqual(new Map());
});

it('un_pas_partage_entre_deux_paliers_finit_le_premier', () => {
  const [e1, e2, e3, ...suite] = PLANNING.etapes;
  const planning = { ...PLANNING, etapes: [e1, e2, { ...e3, palier: 'pa000002' }, ...suite] };
  const le8 = { planning, posees: posees(['e2', '2027-01-07']), aujourdhui: '2027-01-08' };
  expect(ouvertes({ ...le8, fait: () => true }).examens).toEqual(
    new Map([['pa000001', '2027-01-08']]),
  );
});

it('l_examen_d_un_palier_est_ouvert_quand_le_palier_suivant_l_est', () => {
  const suite = { posees: posees(['e4', '2027-01-09']), aujourdhui: '2027-01-12' };
  expect(ouvertes(suite).examens).toEqual(new Map([['pa000001', '2027-01-09']]));
  const pose = { ...suite, posees: posees(['e4', '2027-01-09'], ['pa000001', '2027-01-06']) };
  expect(ouvertes(pose).examens).toEqual(new Map([['pa000001', '2027-01-06']]));
});

it('une_fois_le_journal_commence_la_date_ecrite_d_un_examen_ne_compte_plus', () => {
  const tard = { posees: posees(['e1', '2027-01-04']), aujourdhui: '2027-03-01' };
  expect(ouvertes(tard).examens).toEqual(new Map());
});

it('le_dernier_examen_s_ouvre_a_la_fin_du_programme', () => {
  const fin = { posees: posees(['e5', '2027-01-20']), aujourdhui: '2027-02-10' };
  expect(ouvertes(fin).examens.get('pa000002')).toBeUndefined();
  expect(ouvertes({ ...fin, fait: () => true }).examens.get('pa000002')).toBe('2027-02-10');
  expect(ouvertes({ ...fin, fait: () => true }).pas).toHaveLength(4);
});

it('un_planning_sans_palier_ou_un_palier_sans_examen_n_en_ouvre_aucun', () => {
  const { paliers: _, ...sans } = PLANNING;
  const tard = { aujourdhui: '2027-03-01' };
  expect(ouvertes({ ...tard, planning: sans }).examens).toEqual(new Map());
  const planning: Planning = { ...PLANNING, paliers: [{ id: 'pa000001', titre: 'Un', but: 'A1' }] };
  expect(ouvertes({ ...tard, planning }).examens).toEqual(new Map());
});

it('la_premiere_ouverture_du_journal_fait_foi', () => {
  expect(
    ouverturesDuJournal([
      ouvertureDeTest('cm5r8t23', 1, 'e1', '2027-01-05'),
      ouvertureDeTest('cm5r8t23', 2, 'e1', '2027-01-04'),
      ouvertureDeTest('cm5r8t23', 3, 'e1', '2027-01-06'),
      ouvertureDeTest('cm5r8t23', 4, 'e2', '2027-01-08'),
    ]),
  ).toEqual(posees(['e1', '2027-01-04'], ['e2', '2027-01-08']));
});

it('ce_qui_est_ouvert_sans_etre_au_journal_s_ecrit', () => {
  const ouvert: Ouvertes = {
    pas: ['2027-01-04', '2027-01-07'],
    examens: new Map([['pa000001', '2027-01-09']]),
  };
  const ecrire = (dites: ReadonlyMap<string, string>, planning = PLANNING) =>
    ouverturesAEcrire({ planning, depart: DEPART, posees: dites }, ouvert);
  expect(ecrire(posees(['e1', '2027-01-04'], ['e3', '2027-01-07']))).toEqual([
    { unite: 'e2', depuis: '2027-01-07' },
    { unite: 'pa000001', depuis: '2027-01-09' },
  ]);
  // Sans identifiant, une étape ne s'écrit pas.
  const etapes = PLANNING.etapes.map(({ id: _, ...autre }) => autre);
  expect(ecrire(new Map(), { ...PLANNING, etapes })).toEqual([
    { unite: 'pa000001', depuis: '2027-01-09' },
  ]);
});

it('ouvrir_la_suite_ouvre_toutes_les_etapes_du_pas_suivant', () => {
  const suite = (pas: string[], planning = PLANNING) =>
    suiteAOuvrir(planning, DEPART, { pas, examens: new Map() }, '2027-01-05');
  expect(suite(['2027-01-04'])).toEqual([
    { unite: 'e2', depuis: '2027-01-05' },
    { unite: 'e3', depuis: '2027-01-05' },
  ]);
  expect(suite(Array(4).fill('2027-01-04'))).toEqual([]);
  const etapes = PLANNING.etapes.map(({ id: _, ...autre }) => autre);
  expect(suite(['2027-01-04'], { ...PLANNING, etapes })).toEqual([]);
});

it('le_planning_enchaine_porte_les_jours_ouverts_puis_les_jours_estimes', () => {
  const ouvert: Ouvertes = {
    pas: ['2027-01-04', '2027-01-07'],
    examens: new Map([['pa000001', '2027-01-09']]),
  };
  const enSemaines: Planning = {
    ...PLANNING,
    etapes: PLANNING.etapes.map(({ seance: _, ...autre }, rang) => ({
      ...autre,
      semaine: [1, 2, 2, 3, 4][rang],
    })),
  };
  const rendu = planningEnchaine(enSemaines, DEPART, ouvert, {
    pas: ['2027-01-12', '2027-01-16'],
    examens: new Map([['pa000002', '2027-01-20']]),
    fin: '2027-01-21',
  });
  expect(rendu.etapes.map(({ seance }) => seance)).toEqual([
    '2027-01-04',
    '2027-01-07',
    '2027-01-07',
    '2027-01-12',
    '2027-01-16',
  ]);
  expect(rendu.etapes[0]).not.toHaveProperty('semaine');
  expect(rendu.etapes[0]).toMatchObject({ id: 'e1', titre: 'Étape e1', modules: ['mo-e1'] });
  expect(rendu.paliers?.map(({ examen }) => examen)).toEqual([
    { date: '2027-01-09', taille: 20, barre: 0.6 },
    { date: '2027-01-20', taille: 20, barre: 0.6 },
  ]);
  expect(rendu).toMatchObject({ effort: true, fin: '2027-01-21' });
});

it('sans_estimation_ce_qui_n_est_pas_ouvert_est_hors_d_atteinte', () => {
  const planning: Planning = {
    ...PLANNING,
    paliers: [
      { id: 'pa000001', titre: 'Un', but: 'A1' },
      { id: 'pa000002', titre: 'Deux', but: 'A2', examen: { semaine: 4, taille: 20, barre: 0.6 } },
    ],
  };
  const rendu = planningEnchaine(planning, DEPART, { pas: ['2027-01-04'], examens: new Map() });
  expect(new Set(rendu.etapes.slice(1).map(({ seance }) => seance))).toEqual(
    new Set(['9990-01-01']),
  );
  expect(rendu).not.toHaveProperty('fin');
  expect(rendu.paliers?.[0]).toEqual({ id: 'pa000001', titre: 'Un', but: 'A1' });
  const examen = rendu.paliers?.[1]?.examen;
  expect(examen?.date).toBe('9990-01-01');
  expect(examen).not.toHaveProperty('semaine');
  const { paliers: _, ...sans } = PLANNING;
  expect(planningEnchaine(sans, DEPART, { pas: [], examens: new Map() })).not.toHaveProperty(
    'paliers',
  );
});

/* Ce qui reste d'une étape : le cours de langue de test, tous ses modules dans une étape. */

const TOUS = ['mc000002', 'te000001', 'ex000001', 'fe000001', 'te000002'];
const jour = (n: number) => `2027-01-${String(n).padStart(2, '0')}T12:00:00+01:00`;

const reste = (
  evenements: Evenement[] = [],
  {
    modules = TOUS,
    sens = 'mix' as const,
    avant,
    ...cours
  }: CoursDeLangue & {
    modules?: string[];
    sens?: 'mix' | 'direct' | 'inverse';
    avant?: string;
  } = {},
) =>
  resteDuPas(
    coursDeLangueDeTest(cours),
    [{ titre: 'Une', genre: 'cours', modules }],
    sens,
    vuesDuJournal(evenements, avant),
  );

const ids = (...unites: string[]) =>
  unites.map((unite, n) => reponseDeTest(n + 1, unite, true, jour(5)));

it('une_etape_neuve_a_tout_a_faire', () => {
  const { fiches, ...autres } = reste();
  expect(autres).toEqual({
    cartes: 10,
    regle: 3,
    dialogues: [{ texte: 't1000001', jours: 2 }],
    dire: 1,
  });
  expect(fiches.map(({ id }) => id)).toEqual(['fe000001']);
  expect(estFait(reste())).toBe(false);
});

it('les_cartes_se_comptent_au_sens_choisi_dans_les_modules_de_l_etape', () => {
  expect(reste([], { sens: 'direct' }).cartes).toBe(5);
  expect(reste(ids('c2000001', 'c1000001')).cartes).toBe(9);
  expect(reste([], { modules: ['te000001'] })).toEqual({
    cartes: 0,
    regle: 0,
    dialogues: [{ texte: 't1000001', jours: 2 }],
    dire: 0,
    fiches: [],
  });
});

it('un_pretest_ou_une_question_haute_manquee_ne_fait_pas_voir_une_carte', () => {
  expect(reste([pretestDeTest(1, 'c2000001', true, jour(5))]).cartes).toBe(10);
  expect(reste([reponseHauteDeTest(1, 'c2000001', 'expliquer', false, jour(5))]).cartes).toBe(10);
  // Un examen remis n'est pas une réponse, quelle que soit son unité.
  const examen = { ...examenRemisDeTest('cm5r8t23', 1, jour(5)), unite: 'c2000001' };
  expect(reste([examen]).cartes).toBe(10);
  // La réponse donnée au même élément après elle compte.
  const puis = [
    reponseHauteDeTest(1, 'c2000001', 'expliquer', false, jour(5)),
    reponseDeTest(2, 'c2000001', false, jour(6)),
  ];
  expect(reste(puis).cartes).toBe(9);
});

it('un_dialogue_se_reussit_deux_jours_et_un_seul_suffit', () => {
  const lu = (...reussites: [string, boolean, number][]) =>
    reste(reussites.map(([id, juste, n], rang) => reponseDeTest(rang + 1, id, juste, jour(n))))
      .dialogues;
  expect(lu(['t1000002', true, 5])).toEqual([{ texte: 't1000002', jours: 1 }]);
  expect(lu(['t1000002', true, 5], ['t1000002', true, 5])).toEqual([
    { texte: 't1000002', jours: 1 },
  ]);
  expect(lu(['t1000002', true, 5], ['t1000002', false, 6])).toHaveLength(1);
  expect(lu(['t1000002', true, 5], ['t1000002', true, 6])).toEqual([]);
  expect(lu(['t1000002', true, 5], ['t1000002', true, 6], ['t1000002', true, 7])).toEqual([]);
});

it('un_texte_qui_ne_s_ecoute_pas_n_est_pas_a_faire', () => {
  expect(reste([], { sonores: ['t3000001'] }).dialogues).toEqual([{ texte: 't3000001', jours: 2 }]);
  expect(reste([], { sonores: [] }).dialogues).toEqual([]);
});

it('une_question_de_la_regle_repondue_ne_reste_pas', () => {
  expect(reste(ids('e1000001', 'e1000003')).regle).toBe(1);
  expect(reste(ids('e1000001', 'e1000002', 'e1000003')).regle).toBe(0);
});

it('une_seule_chose_dite_suffit', () => {
  const questions = ['fb000013', 'fb000014'];
  expect(reste([], { questions }).dire).toBe(1);
  expect(reste([reponseDeTest(1, 'fb000014', false, jour(5))], { questions }).dire).toBe(0);
});

it('une_fiche_est_rendue_a_la_moitie_de_ses_elements_hors_regle_et_questions_ouvertes', () => {
  // Douze éléments, et une question ouverte.
  const six = ['fb000001', 'fb000002', 'fb000003', 'fb000004', 'fb000005', 'fb000006'];
  expect(reste(ids(...six.slice(1))).fiches).toHaveLength(1);
  expect(reste(ids(...six.slice(1), 'fb000013')).fiches).toHaveLength(1);
  expect(reste(ids(...six)).fiches).toEqual([]);
  // La première partie est la règle : sa part ne compte plus, et la moitié de six suffit.
  const regle = { regles: [0], famille: null };
  expect(reste(ids(...six), regle).fiches).toHaveLength(1);
  expect(reste(ids('fb000007', 'fb000008'), regle).fiches).toHaveLength(1);
  expect(reste(ids('fb000007', 'fb000008', 'fb000009'), regle).fiches).toEqual([]);
  expect(reste([], { regles: [0, 1, 2, 3] }).fiches).toEqual([]);
});

it('une_reponse_donnee_avant_la_correction_rend_la_fiche', () => {
  const six = ['fb000001', 'fb000002', 'fb000003', 'fb000004', 'fb000005', 'fb000006'];
  const anticipees = six.map((id, n) => anticipeeDeTest(n + 1, id, true, jour(5)));
  expect(reste(anticipees).fiches).toEqual([]);
});

it('hors_d_un_cours_de_langue_seules_les_cartes_et_les_fiches_comptent', () => {
  const { fiches, ...autres } = reste([], { langue: null });
  expect(autres).toEqual({ cartes: 10, regle: 0, dialogues: [], dire: 0 });
  expect(fiches).toHaveLength(1);
});

it('le_matin_ne_compte_que_les_jours_d_avant', () => {
  const vues = [
    reponseDeTest(1, 'c2000001', true, jour(5)),
    reponseDeTest(2, 'c2000002', true, jour(6)),
  ];
  expect(reste(vues).cartes).toBe(8);
  expect(reste(vues, { avant: '2027-01-06' }).cartes).toBe(9);
});

it('un_pas_additionne_ses_etapes', () => {
  const cours = coursDeLangueDeTest();
  const une = { titre: 'Une', genre: 'cours' as const, modules: ['mc000002', 'te000001'] };
  const autre = { titre: 'Autre', genre: 'cours' as const, modules: ['te000002', 'fe000001'] };
  const pas = resteDuPas(cours, [une, autre], 'mix', vuesDuJournal([]));
  expect(pas).toMatchObject({
    cartes: 10,
    regle: 0,
    dialogues: [
      { texte: 't1000001', jours: 2 },
      { texte: 't3000001', jours: 2 },
    ],
    dire: 1,
  });
});

it('fait_veut_dire_que_rien_ne_reste', () => {
  const rien = { cartes: 0, regle: 0, dialogues: [], dire: 0, fiches: [] };
  expect(estFait(rien)).toBe(true);
  expect(estFait({ ...rien, cartes: 1 })).toBe(false);
  expect(estFait({ ...rien, regle: 1 })).toBe(false);
  expect(estFait({ ...rien, dialogues: [{ texte: 't1000001', jours: 1 }] })).toBe(false);
  expect(estFait({ ...rien, dire: 1 })).toBe(false);
  expect(estFait({ ...rien, fiches: reste().fiches })).toBe(false);
});
