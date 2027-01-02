import { expect, it } from 'vitest';
import { ajouterJours } from '../journal/temps.js';
import type { NiveauHaut } from '../niveaux.js';
import { ETAT_NEUF, type EtatUnite } from './etat.js';
import {
  apresReponse,
  assezDePoints,
  type Cran,
  cransDesNotions,
  cransDesQuestions,
  type EtatDeNotion,
  notionsMontees,
  questionDuCran,
  type ReponseRejouee,
} from './niveaux.js';

/*
 * NE PAS METTRE DE `describe` DANS CE FICHIER : voir le commentaire de `../acces.test.ts` (Stryker
 * ne retrouve pas un test placé dans une suite).
 *
 * La mémoire y est une valeur écrite à la main : ces tests ne disent que le cran et l'échéance. FSRS
 * et Leitner ont les leurs.
 */

const JOUR = '2026-05-10';
const HIER = '2026-05-09';
const DEMAIN = '2026-05-11';
const TOUS: readonly NiveauHaut[] = ['discerner', 'expliquer', 'transferer'];
const AUCUNE = { discerner: 0, expliquer: 0, transferer: 0 };

const notion = (niveau: Cran, reste: Partial<EtatDeNotion> = {}): EtatDeNotion => ({
  niveau,
  reussi: false,
  poses: AUCUNE,
  ...reste,
});
/** Une notion solide, due aujourd'hui, au cran dit. */
const solide = (niveau: Cran, reste: Partial<EtatUnite> = {}): EtatUnite => ({
  boite: 4,
  echeance: JOUR,
  justes: 3,
  fausses: 1,
  notion: notion(niveau),
  ...reste,
});
const juste = (reste: Partial<ReponseRejouee> = {}): ReponseRejouee => ({
  jour: JOUR,
  juste: true,
  niveau: undefined,
  autreJour: true,
  ...reste,
});
const faute = (reste: Partial<ReponseRejouee> = {}) => juste({ juste: false, ...reste });
const memoire =
  (boite = 4, echeance = '2026-05-20') =>
  () => ({ boite, echeance });
const interdite = () => {
  throw new Error('la mémoire ne doit pas avancer');
};
const cranApres = (avant: EtatUnite, reponse: ReponseRejouee, crans = TOUS, boite = 4) => {
  const { niveau, reussi } = apresReponse(avant, reponse, crans, memoire(boite)).notion ?? {};
  return [niveau, reussi];
};

it('sans_cran_l_etat_est_celui_de_la_memoire_sans_notion', () => {
  expect(apresReponse(ETAT_NEUF, juste(), [], memoire(1, '2027-01-01'))).toStrictEqual({
    boite: 1,
    echeance: '2027-01-01',
    justes: 1,
    fausses: 0,
  });
  expect(apresReponse(solide('retenir'), faute(), [], memoire(1, JOUR))).toStrictEqual({
    boite: 1,
    echeance: JOUR,
    justes: 3,
    fausses: 2,
  });
});

it('une_notion_solide_monte_d_un_cran_a_la_fois', () => {
  expect(cranApres(solide('retenir'), juste())).toEqual(['discerner', false]);
  expect(cranApres(solide('discerner'), juste({ niveau: 'discerner' }))).toEqual([
    'expliquer',
    false,
  ]);
  expect(cranApres(solide('expliquer'), juste({ niveau: 'expliquer' }))).toEqual([
    'transferer',
    false,
  ]);
  expect(cranApres(solide('transferer'), juste({ niveau: 'transferer' }))).toEqual([
    'transferer',
    true,
  ]);
});

it('un_niveau_sans_question_se_saute', () => {
  expect(cranApres(solide('retenir'), juste(), ['transferer'])).toEqual(['transferer', false]);
  const { notion: apres } = apresReponse(
    solide('discerner'),
    juste({ niveau: 'discerner' }),
    ['discerner', 'transferer'],
    memoire(),
  );
  expect(apres).toEqual(notion('transferer', { poses: { ...AUCUNE, discerner: 1 } }));
});

it('une_notion_neuve_commence_a_sa_definition', () => {
  expect(apresReponse(ETAT_NEUF, juste({ autreJour: false }), TOUS, memoire(4))).toStrictEqual({
    boite: 4,
    echeance: '2026-05-20',
    justes: 1,
    fausses: 0,
    notion: notion('retenir'),
  });
  // Même sue d'emblée, un autre jour qu'une faute haute qui l'a laissée neuve.
  expect(cranApres(ETAT_NEUF, juste())).toEqual(['retenir', false]);
});

it.each<[string, EtatUnite, ReponseRejouee, number]>([
  ['la mémoire ne la tient pas huit jours', solide('retenir'), juste(), 3],
  ['la réponse vient en avance', solide('retenir', { echeance: DEMAIN }), juste(), 4],
  ['la réponse d’avant est du même jour', solide('retenir'), juste({ autreJour: false }), 4],
  ['la réponse est d’un niveau plus haut', solide('retenir'), juste({ niveau: 'discerner' }), 4],
])('une_juste_ne_fait_pas_monter_si_%s', (_cas, avant, reponse, boite) => {
  expect(cranApres(avant, reponse, TOUS, boite)).toEqual(['retenir', false]);
});

it('une_definition_juste_ne_fait_pas_monter_une_notion_deja_montee', () => {
  expect(cranApres(solide('expliquer'), juste())).toEqual(['expliquer', false]);
});

it('une_echeance_passee_fait_monter_comme_celle_du_jour', () => {
  expect(cranApres(solide('retenir', { echeance: HIER }), juste())).toEqual(['discerner', false]);
});

it('une_faute_haute_ramene_au_cran_du_dessous_sans_toucher_la_memoire', () => {
  expect(
    apresReponse(solide('expliquer'), faute({ niveau: 'expliquer' }), TOUS, interdite),
  ).toStrictEqual({
    boite: 4,
    echeance: DEMAIN,
    justes: 3,
    fausses: 1,
    notion: notion('discerner', { poses: { ...AUCUNE, expliquer: 1 } }),
  });
  const descendre = (de: Cran, niveau: NiveauHaut, crans: readonly NiveauHaut[]) =>
    apresReponse(solide(de), faute({ niveau }), crans, interdite).notion?.niveau;
  expect(descendre('discerner', 'discerner', TOUS)).toBe('retenir');
  expect(descendre('transferer', 'transferer', TOUS)).toBe('expliquer');
  expect(descendre('transferer', 'transferer', ['discerner', 'transferer'])).toBe('discerner');
  // Déjà plus bas (deux appareils) : elle y reste.
  expect(descendre('retenir', 'transferer', TOUS)).toBe('retenir');
  expect(descendre('discerner', 'transferer', TOUS)).toBe('discerner');
});

it('une_faute_haute_sans_cran_garde_la_memoire_et_revient_le_lendemain', () => {
  expect(
    apresReponse(solide('expliquer'), faute({ niveau: 'expliquer' }), [], interdite),
  ).toStrictEqual({ boite: 4, echeance: DEMAIN, justes: 3, fausses: 1 });
});

it('une_faute_haute_laisse_neuve_une_notion_jamais_repondue', () => {
  expect(apresReponse(ETAT_NEUF, faute({ niveau: 'discerner' }), TOUS, interdite)).toStrictEqual({
    ...ETAT_NEUF,
    notion: notion('retenir', { poses: { ...AUCUNE, discerner: 1 } }),
  });
});

it('une_definition_manquee_ramene_a_la_definition', () => {
  const avant = solide('transferer', { notion: notion('transferer', { reussi: true }) });
  expect(apresReponse(avant, faute(), TOUS, memoire(1, JOUR))).toStrictEqual({
    boite: 1,
    echeance: JOUR,
    justes: 3,
    fausses: 2,
    notion: notion('retenir'),
  });
});

it('descendre_annule_la_derniere_reussite_et_une_juste_la_garde', () => {
  const reussie = solide('transferer', { notion: notion('transferer', { reussi: true }) });
  expect(cranApres(reussie, juste({ niveau: 'transferer' }))).toEqual(['transferer', true]);
  expect(cranApres(reussie, juste())).toEqual(['transferer', true]);
  expect(cranApres(reussie, faute({ niveau: 'transferer' }))).toEqual(['expliquer', false]);
  // Une question plus haute, retirée du cours depuis : manquée, elle ne fait pas descendre.
  const auDernier = solide('discerner', { notion: notion('discerner', { reussi: true }) });
  expect(cranApres(auDernier, faute({ niveau: 'transferer' }), ['discerner'])).toEqual([
    'discerner',
    true,
  ]);
});

const echeanceApres = (avant: EtatUnite, reponse: ReponseRejouee, echeance: string) =>
  apresReponse(avant, reponse, TOUS, memoire(4, echeance)).echeance;

it('trois_semaines_au_plus_tant_qu_une_question_attend', () => {
  expect(echeanceApres(solide('retenir'), juste(), '2026-05-31')).toBe('2026-05-31');
  expect(echeanceApres(solide('retenir'), juste(), '2026-06-01')).toBe('2026-05-31');
  expect(echeanceApres(solide('retenir'), juste(), '2026-05-30')).toBe('2026-05-30');
  expect(echeanceApres(ETAT_NEUF, juste(), '2026-08-01')).toBe('2026-05-31');
});

it('la_derniere_question_reussie_rend_la_memoire_a_elle_meme', () => {
  const derniere = solide('transferer');
  const haute = juste({ niveau: 'transferer' });
  expect(echeanceApres(derniere, haute, '2026-08-01')).toBe('2026-08-01');
  // Au dernier cran, sa question pas encore réussie : la borne tient.
  expect(echeanceApres(derniere, juste(), '2026-08-01')).toBe('2026-05-31');
});

it('une_juste_en_avance_ne_recule_pas_un_rendez_vous_a_venir', () => {
  const avant = solide('discerner', { echeance: '2026-05-14' });
  expect(echeanceApres(avant, juste(), '2026-05-28')).toBe('2026-05-14');
  expect(echeanceApres(avant, juste(), '2026-05-12')).toBe('2026-05-12');
  // Un rendez-vous plus loin que la borne, d'avant l'écriture des questions.
  const loin = solide('retenir', { echeance: '2026-09-01' });
  expect(echeanceApres(loin, juste(), '2026-10-01')).toBe('2026-05-31');
  // Celui du jour est tenu : le suivant est celui de la mémoire.
  expect(echeanceApres(solide('discerner'), juste(), '2026-05-28')).toBe('2026-05-28');
});

it('les_crans_suivent_l_ordre_des_niveaux_chacun_une_fois', () => {
  const de = (...niveaux: NiveauHaut[]) => cransDesQuestions(niveaux.map((niveau) => ({ niveau })));
  expect(de('transferer', 'discerner', 'transferer')).toEqual(['discerner', 'transferer']);
  expect(de()).toEqual([]);
});

it('les_questions_d_un_niveau_alternent_au_rang_de_ses_reponses', () => {
  const questions = [
    { id: 'd1', niveau: 'discerner' },
    { id: 'e1', niveau: 'expliquer' },
    { id: 'd2', niveau: 'discerner' },
  ] as const;
  const posee = (niveau: Cran, discerner = 0) =>
    questionDuCran(notion(niveau, { poses: { ...AUCUNE, discerner } }), questions)?.id;
  expect([0, 1, 2, 3].map((n) => posee('discerner', n))).toEqual(['d1', 'd2', 'd1', 'd2']);
  expect(posee('expliquer', 1)).toBe('e1');
  expect(posee('retenir')).toBeUndefined();
  expect(posee('transferer')).toBeUndefined();
});

it('la_question_posee_ne_depasse_pas_le_cran_donne', () => {
  const questions = [
    { id: 'd1', niveau: 'discerner' },
    { id: 'e1', niveau: 'expliquer' },
  ] as const;
  const posee = (niveau: Cran, auPlus: Cran) =>
    questionDuCran(notion(niveau), questions, auPlus)?.id;
  expect(posee('discerner', 'retenir')).toBeUndefined();
  expect(posee('expliquer', 'discerner')).toBe('d1');
  expect(posee('expliquer', 'expliquer')).toBe('e1');
  // Un cran perdu depuis se suit : la question redescend avec lui.
  expect(posee('discerner', 'expliquer')).toBe('d1');
  expect(posee('retenir', 'expliquer')).toBeUndefined();
});

it('chaque_reponse_haute_compte_une_pose_juste_ou_non', () => {
  const une = apresReponse(solide('discerner'), juste({ niveau: 'discerner' }), TOUS, memoire());
  const deux = apresReponse(une, faute({ niveau: 'discerner' }), TOUS, interdite);
  const trois = apresReponse(deux, juste(), TOUS, memoire());
  expect(trois.notion?.poses).toEqual({ discerner: 2, expliquer: 0, transferer: 0 });
});

it('les_montees_se_comptent_depuis_les_crans_du_depart', () => {
  const a = (niveau: Cran): EtatUnite => ({
    boite: 4,
    echeance: '2026-01-10',
    justes: 4,
    fausses: 0,
    notion: { niveau, reussi: false, poses: { discerner: 0, expliquer: 0, transferer: 0 } },
  });
  const unites = [{ id: 'neuve', questions: [1] }, { id: 'haute', questions: [1] }, { id: 'sans' }];
  const depart = cransDesNotions(unites, new Map([['haute', a('expliquer')]]));
  expect(depart).toEqual({ neuve: 'retenir', haute: 'expliquer' });

  const montees = (neuve: Cran, haute: Cran) =>
    notionsMontees(
      depart,
      new Map([
        ['neuve', a(neuve)],
        ['haute', a(haute)],
        ['sans', a('transferer')],
      ]),
    );
  expect(montees('retenir', 'expliquer')).toBe(0);
  expect(montees('discerner', 'expliquer')).toBe(1);
  expect(montees('discerner', 'transferer')).toBe(2);
  // Une descente ne compte pas, et n'annule rien.
  expect(montees('discerner', 'retenir')).toBe(1);
  expect(notionsMontees(depart, new Map())).toBe(0);
});

it('un_etat_sans_cran_compte_pour_une_notion_neuve_et_ne_monte_pas', () => {
  const sansCran = new Map<string, EtatUnite>([
    ['carte', { boite: 4, echeance: '2026-01-10', justes: 4, fausses: 0 }],
  ]);
  expect(cransDesNotions([{ id: 'carte', questions: [1] }], sansCran)).toEqual({
    carte: 'retenir',
  });
  expect(notionsMontees({ carte: 'retenir' }, sansCran)).toBe(0);
});

it('deux_tiers_des_points_font_une_reponse_juste', () => {
  const justes = (total: number) =>
    Array.from({ length: total + 1 }, (_, coches) => coches).filter((n) => assezDePoints(n, total));
  expect(justes(2)).toEqual([2]);
  expect(justes(3)).toEqual([2, 3]);
  expect(justes(4)).toEqual([3, 4]);
  expect(justes(6)).toEqual([4, 5, 6]);
});

it('une_serie_manquee_ne_revient_pas_avant_le_lendemain', () => {
  // La mémoire rend le jour même après une faute : la série, elle, attend demain (MU2-D7).
  expect(
    apresReponse(solide('retenir'), faute({ serie: true }), [], memoire(1, JOUR)),
  ).toStrictEqual({
    boite: 1,
    echeance: ajouterJours(JOUR, 1),
    justes: 3,
    fausses: 2,
  });
  // Une série juste garde l'échéance de sa mémoire, et une faute ordinaire revient le jour même.
  expect(
    apresReponse(solide('retenir'), juste({ serie: true }), [], memoire(2, '2027-01-01')).echeance,
  ).toBe('2027-01-01');
  expect(
    apresReponse(solide('retenir'), faute({ serie: false }), [], memoire(1, JOUR)).echeance,
  ).toBe(JOUR);
  expect(apresReponse(solide('retenir'), faute(), [], memoire(1, JOUR)).echeance).toBe(JOUR);
});
