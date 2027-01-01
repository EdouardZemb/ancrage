import { expect, it } from 'vitest';
import type { Module, Planning } from './contenu/modele.js';
import {
  activiteParSemaine,
  aRelancer,
  avancementDesEtapes,
  fonctionsUtilisees,
  type LigneDUsage,
  masquer,
  questionsRatees,
  versionsVues,
} from './utilisation.js';

const JOUR = '2026-12-27';

const carte = (id: string) => ({
  id,
  type: 't',
  recto: `recto ${id}`,
  verso: `verso ${id}`,
  statut: 'source' as const,
});
const cartes = (id: string, ...ids: string[]): Module => ({
  type: 'cartes',
  id,
  fichier: `${id}.yaml`,
  numero: 1,
  titre: id,
  cartes: ids.map(carte),
});
const TEXTES: Module = {
  type: 'texte-annote',
  id: 'textes',
  fichier: 'textes.yaml',
  titre: 'textes',
  reussite: 0.6,
  textes: [
    { id: 'texte1', titre: 'Un texte', texte: '', segments: [], questions: [], statut: 'source' },
  ],
};
const MODULES = [cartes('m1', 'a', 'b'), cartes('m2', 'c'), TEXTES];

const ligne = (personne: number, reste: Partial<LigneDUsage> = {}): LigneDUsage => ({
  personne: `p${personne}`,
  unite: 'a',
  type: 'reponse',
  mode: 'retournee',
  niveau: null,
  jour: JOUR,
  nombre: 1,
  justes: 1,
  premiere: `${JOUR}T08:00:00.000+01:00`,
  premiereJuste: 1,
  ...reste,
});
/** Une même ligne pour `n` personnes. */
const pour = (n: number, reste: Partial<LigneDUsage> = {}) =>
  Array.from({ length: n }, (_, i) => ligne(i, reste));

it('un_nombre_de_une_a_quatre_personnes_est_masque', () => {
  expect([0, 1, 4, 5, 6].map(masquer)).toEqual([0, null, null, 5, 6]);
});

it('l_activite_compte_les_personnes_par_periodes_de_sept_jours', () => {
  const lignes = [
    ...pour(5),
    ...pour(6, { jour: '2026-12-21' }),
    ...pour(7, { jour: '2026-12-20', type: 'examen', mode: null }),
    ...pour(8, { jour: '2026-12-07' }),
    ...pour(9, { jour: '2026-12-06' }),
    ...pour(9, { jour: '2026-11-29' }),
  ];
  expect(activiteParSemaine(lignes, JOUR)).toEqual([6, 7, 8, 9]);
});

it('l_activite_compte_un_telephone_en_avance_sur_le_serveur', () => {
  expect(activiteParSemaine(pour(5, { jour: '2026-12-28' }), JOUR)).toEqual([5, 0, 0, 0]);
});

it('une_question_ratee_se_montre_a_partir_de_cinq_personnes', () => {
  const ratee = { justes: 0 };
  expect(questionsRatees(pour(4, ratee), MODULES)).toEqual([]);
  expect(questionsRatees(pour(5, ratee), MODULES)).toEqual([
    {
      unite: 'a',
      fichier: 'm1.yaml',
      texte: 'recto a',
      reponse: 'verso a',
      erreur: 100,
      personnes: 5,
    },
  ]);
});

it('chaque_personne_compte_autant_dans_le_taux_d_erreur', () => {
  // Une personne répond cent fois faux ; les quatre autres, une fois juste.
  const lignes = [ligne(0, { nombre: 60, justes: 0 }), ligne(0, { nombre: 40, justes: 0 })].concat(
    [1, 2, 3, 4].map((n) => ligne(n)),
  );
  expect(questionsRatees(lignes, MODULES)[0]?.erreur).toBe(20);
});

it('le_verso_demande_echange_la_question_et_la_reponse', () => {
  expect(questionsRatees(pour(5, { unite: 'a:inverse', justes: 0 }), MODULES)[0]).toMatchObject({
    unite: 'a:inverse',
    texte: 'verso a',
    reponse: 'recto a',
  });
});

it('un_texte_entier_n_a_pas_de_reponse', () => {
  expect(questionsRatees(pour(5, { unite: 'texte1', justes: 0 }), MODULES)[0]).toMatchObject({
    texte: 'Un texte',
    reponse: null,
  });
  const inverse = pour(5, { unite: 'texte1:inverse', justes: 0 });
  expect(questionsRatees(inverse, MODULES)[0]).toMatchObject({ texte: 'Un texte', reponse: null });
});

it('ni_un_pretest_ni_une_fiche_a_venir_ni_un_examen_ne_rate_une_question', () => {
  const lignes = [
    ...pour(5, { justes: 0, mode: 'pretest' }),
    ...pour(5, { justes: 0, mode: 'anticipee' }),
    ...pour(5, { justes: 0, niveau: 'discerner' }),
    ...pour(5, { justes: 0, type: 'examen', mode: null }),
  ];
  expect(questionsRatees(lignes, MODULES)).toEqual([]);
});

it('une_question_toujours_juste_ou_retiree_du_cours_ne_se_montre_pas', () => {
  const lignes = [...pour(5), ...pour(5, { unite: 'retiree', justes: 0 })];
  expect(questionsRatees(lignes, MODULES)).toEqual([]);
});

it('les_dix_plus_ratees_la_pire_en_tete_puis_la_plus_vue', () => {
  const ids = Array.from({ length: 12 }, (_, i) => `x${i}`);
  const lignes = ids.flatMap((unite, i) => pour(5, { unite, nombre: 20, justes: i }));
  const module = cartes('m3', ...ids);
  expect(questionsRatees(lignes, [module]).map(({ unite }) => unite)).toEqual(ids.slice(0, 10));

  const egales = [...pour(5, { unite: 'x0', justes: 0 }), ...pour(6, { unite: 'x1', justes: 0 })];
  expect(questionsRatees(egales, [module]).map(({ unite }) => unite)).toEqual(['x1', 'x0']);
});

const etape = (titre: string, seance: string, ...modules: string[]) => ({
  titre,
  seance,
  genre: 'cours' as const,
  modules,
});
const PLANNING: Planning = {
  etapes: [
    etape('Un', '2026-12-01', 'm1'),
    etape('Deux', '2026-12-20', 'm2'),
    { ...etape('Révision', '2026-12-21', 'm1'), genre: 'revision' },
    etape('Trois', '2027-01-10', 'm2'),
  ],
};
const avancer = (lignes: LigneDUsage[], planning = PLANNING, jour = JOUR) =>
  avancementDesEtapes(lignes, MODULES, planning, undefined, jour);

it('les_etapes_ouvertes_disent_combien_les_ont_commencees_et_leur_reussite', () => {
  const lignes = [
    ...pour(6, { unite: 'a', nombre: 4, justes: 3 }),
    ...pour(4, { unite: 'c:inverse' }),
    ...pour(9, { unite: 'c', mode: 'pretest' }),
    ...pour(9, { unite: 'c', niveau: 'expliquer' }),
  ];
  expect(avancer(lignes)).toEqual([
    { titre: 'Deux', enCours: false, personnes: null, reussite: null },
    { titre: 'Un', enCours: false, personnes: 6, reussite: 75 },
  ]);
});

it('l_etape_en_cours_vient_en_tete_des_le_jour_de_son_ouverture', () => {
  const titres = (jour: string) =>
    avancer([], PLANNING, jour).map(({ titre, enCours }) => [titre, enCours]);
  expect(titres('2026-12-19')).toEqual([['Un', true]]);
  expect(titres('2026-12-20')).toEqual([
    ['Deux', true],
    ['Un', false],
  ]);
  expect(avancer([])[0]?.personnes).toBe(0);
});

it('un_programme_en_semaines_montre_ses_etapes_commencees_sans_etape_en_cours', () => {
  const planning: Planning = {
    etapes: [
      { titre: 'Semaine 1', semaine: 1, genre: 'cours', modules: ['m1'] },
      { titre: 'Semaine 2', semaine: 2, genre: 'cours', modules: ['m2'] },
      { titre: 'Semaine 3', semaine: 3, genre: 'cours', modules: ['textes'] },
    ],
  };
  const lignes = [...pour(5), ...pour(5, { unite: 'c' })];
  expect(avancer(lignes, planning).map(({ titre, enCours }) => [titre, enCours])).toEqual([
    ['Semaine 2', false],
    ['Semaine 1', false],
  ]);
});

it('les_fonctions_du_cours_disent_qui_s_en_sert_depuis_vingt_huit_jours', () => {
  const lignes = [
    ...pour(6, { jour: '2026-11-30' }),
    ...pour(7, { jour: '2026-11-29' }),
    ...pour(5, { unite: 'module', type: 'examen', mode: null }),
    ...pour(3, { mode: 'ecoutee' }),
    ...pour(9, { unite: 'retiree' }),
  ];
  expect(fonctionsUtilisees(lignes, MODULES, JOUR)).toEqual([
    { fonction: 'cartes', personnes: 6 },
    { fonction: 'ecoute', personnes: null },
    { fonction: 'texte-annote', personnes: 0 },
    { fonction: 'examen', personnes: 5 },
  ]);
  expect(fonctionsUtilisees([], MODULES, JOUR).map(({ fonction }) => fonction)).toEqual([
    'cartes',
    'texte-annote',
  ]);
});

it('une_personne_a_relancer_dit_une_seule_raison', () => {
  const compte = (id: string, creeLe: string, derniere: string | null, aRepondu: boolean) => ({
    id,
    creeLe: `${creeLe}T08:00:00.000Z`,
    derniereActivite: derniere === null ? null : `${derniere}T08:00:00.000Z`,
    aRepondu,
  });
  const comptes = [
    compte('neuf', '2026-12-20', '2026-12-20', false),
    compte('muet', '2026-12-19', '2026-12-26', false),
    compte('actif', '2026-10-01', '2026-12-14', true),
    compte('parti', '2026-10-01', '2026-12-13', true),
    compte('deconnecte', '2026-10-01', null, true),
    compte('deconnecte-neuf', '2026-12-20', null, true),
  ];
  expect(aRelancer(comptes, JOUR)).toEqual([
    { id: 'muet', raison: 'sans_reponse' },
    { id: 'parti', raison: 'sans_activite' },
    { id: 'deconnecte', raison: 'sans_activite' },
  ]);
});

it('une_personne_compte_une_fois_pour_son_appareil_le_plus_en_retard', () => {
  const session = (n: number, revision: string | null) => ({ personne: `p${n}`, revision });
  const sessions = [
    ...[0, 1, 2, 3, 4].map((n) => session(n, 'neuve')),
    ...[5, 6, 7, 8, 9, 10].flatMap((n) => [session(n, 'neuve'), session(n, 'vieille')]),
    ...[11, 12, 13, 14, 15, 16, 17].flatMap((n) => [session(n, 'vieille'), session(n, null)]),
  ];
  expect(versionsVues(sessions, 'neuve')).toEqual({ aJour: 5, ancienne: 6, inconnue: 7 });
  expect(versionsVues(sessions.slice(0, 4), 'neuve')).toEqual({
    aJour: null,
    ancienne: 0,
    inconnue: 0,
  });
});
