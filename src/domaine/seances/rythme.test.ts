import { expect, it } from 'vitest';
import type { Planning } from '../contenu/modele.js';
import { CHAPITRE_1, CHAPITRE_2 } from '../cours/cours.fixture.js';
import { datees, etape, leCours } from './rythme.fixture.js';
import {
  horizonDuRythme,
  JOURS_APRES_LA_DERNIERE_ETAPE,
  rythmeDuJour,
  unitesDuPlanning,
} from './rythme.js';

/* Données factices, écrites à la main (invariant 7). Les attendus sont calculés à la main. */

const AUJOURDHUI = '2026-10-17';
const _A_10H = `${AUJOURDHUI}T10:00:00.000+02:00`;
const _HIER_A_10H = '2026-10-16T10:00:00.000+02:00';

function u(id: string, module: string, sens: 'direct' | 'inverse') {
  return { id, module, sens };
}

const TROIS_MODULES = [
  u('a1', 'MA', 'direct'),
  u('a1:i', 'MA', 'inverse'),
  u('a2', 'MA', 'direct'),
  u('a2:i', 'MA', 'inverse'),
  u('b1', 'MB', 'direct'),
  u('b1:i', 'MB', 'inverse'),
  u('c1', 'MC', 'direct'),
  u('c1:i', 'MC', 'inverse'),
];

const idsDe = (unites: { id: string }[]) => unites.map(({ id }) => id);

it('unites_du_planning_l_etape_la_plus_recente_d_abord_puis_les_modules_non_nommes', () => {
  const cours = leCours();
  // L'étape 1 cite CHAPITRE_1, l'étape 2, ouverte après elle, CHAPITRE_2 : CHAPITRE_2 d'abord.
  const planning = datees(['2026-10-10', [CHAPITRE_1]], ['2026-10-12', [CHAPITRE_2]]);
  const unites = unitesDuPlanning(planning, AUJOURDHUI, AUJOURDHUI, cours.unites);
  expect(unites).toHaveLength(25);
  expect(unites.slice(0, 10).every(({ module }) => module === CHAPITRE_2)).toBe(true);
  expect(unites.slice(10).every(({ module }) => module === CHAPITRE_1)).toBe(true);

  // Aucune étape ne nomme CHAPITRE_1 : il vient après CHAPITRE_2.
  const seul = datees(['2026-10-10', [CHAPITRE_2]]);
  const modules = unitesDuPlanning(seul, AUJOURDHUI, AUJOURDHUI, cours.unites).map((x) => x.module);
  expect(modules.filter((m, i) => m !== modules[i - 1])).toEqual([CHAPITRE_2, CHAPITRE_1]);
});

it('unites_du_planning_sans_les_modules_fermes', () => {
  const cours = leCours();
  // CHAPITRE_1 n'est cité que par une étape qui s'ouvre dans trois jours : il est fermé.
  const planning = datees(['2026-10-10', [CHAPITRE_2]], ['2026-10-20', [CHAPITRE_1]]);
  const unites = unitesDuPlanning(planning, AUJOURDHUI, AUJOURDHUI, cours.unites);
  expect(unites).toHaveLength(10);
  expect(unites.every(({ module }) => module === CHAPITRE_2)).toBe(true);
});

it('unites_du_planning_un_module_non_nomme_entre_deux_nommes_vient_en_dernier', () => {
  // MB, dans le cours entre MA et MC, n'est cité par aucune étape ; l'étape cite MC puis MA.
  const planning = datees(['2026-10-10', ['MC', 'MA']]);
  const rendu = unitesDuPlanning(planning, AUJOURDHUI, AUJOURDHUI, TROIS_MODULES);
  expect(idsDe(rendu)).toEqual(['c1', 'c1:i', 'a1', 'a2', 'a1:i', 'a2:i', 'b1', 'b1:i']);
});

it('unites_du_planning_garde_l_ordre_du_cours_dans_un_module', () => {
  const directes = ['x3', 'x1', 'x2'].map((id) => u(id, 'MX', 'direct'));
  const rendu = unitesDuPlanning(datees(['2026-10-10', ['MX']]), AUJOURDHUI, AUJOURDHUI, directes);
  expect(idsDe(rendu)).toEqual(['x3', 'x1', 'x2']);
});

it('unites_du_planning_les_directes_d_un_module_avant_ses_inverses', () => {
  const cours = leCours();
  const planning = datees(['2026-10-10', [CHAPITRE_1, CHAPITRE_2]]);
  const rendu = unitesDuPlanning(planning, AUJOURDHUI, AUJOURDHUI, cours.unites);
  const un = ['c1000001', 'c1000002', 'c1000003', 'c1000004', 'c1000005', 'c1000006', 'c1000007'];
  const deux = ['c2000001', 'c2000002', 'c2000003', 'c2000004', 'c2000005'];
  expect(idsDe(rendu)).toEqual([
    ...un,
    'c1000008',
    ...un.map((id) => `${id}:inverse`),
    ...deux,
    ...deux.map((id) => `${id}:inverse`),
  ]);
});

it('unites_du_planning_une_etape_revision_ouvre_ses_modules', () => {
  const planning = datees(['2026-10-10', ['MA']], ['2026-10-17', ['MC'], 'revision']);
  const rendu = unitesDuPlanning(planning, AUJOURDHUI, AUJOURDHUI, TROIS_MODULES);
  expect(idsDe(rendu)).toEqual(['c1', 'c1:i', 'a1', 'a2', 'a1:i', 'a2:i', 'b1', 'b1:i']);
});

it('unites_du_planning_une_etape_sans_module_laisse_la_place_aux_precedentes', () => {
  const planning = datees(['2026-10-10', ['MA']], ['2026-10-12', ['MB']], ['2026-10-17', []]);
  const rendu = unitesDuPlanning(planning, AUJOURDHUI, AUJOURDHUI, TROIS_MODULES);
  expect(idsDe(rendu)).toEqual(['b1', 'b1:i', 'a1', 'a2', 'a1:i', 'a2:i', 'c1', 'c1:i']);
});

it('unites_du_planning_le_jour_d_ouverture_range_les_etapes_et_non_leur_place', () => {
  // Écrites dans le désordre : MB (12/10) est plus récente que MC (11/10) et que MA (10/10).
  const planning = datees(['2026-10-12', ['MB']], ['2026-10-10', ['MA']], ['2026-10-11', ['MC']]);
  const rendu = unitesDuPlanning(planning, AUJOURDHUI, AUJOURDHUI, TROIS_MODULES);
  expect(idsDe(rendu)).toEqual(['b1', 'b1:i', 'c1', 'c1:i', 'a1', 'a2', 'a1:i', 'a2:i']);
  // Le même jour : la dernière du planning d'abord, celle que le Lernplan dit en cours.
  const memeJour = datees(['2026-10-12', ['MA']], ['2026-10-12', ['MB']]);
  expect(
    idsDe(unitesDuPlanning(memeJour, AUJOURDHUI, AUJOURDHUI, TROIS_MODULES)).slice(0, 2),
  ).toEqual(['b1', 'b1:i']);
});

it('unites_du_planning_le_rang_vient_de_l_etape_ouverte_la_plus_recente_qui_cite', () => {
  // L'étape du 20/10, fermée, cite MC ; celle du 10/10, ouverte, cite MB puis MC : MB avant MC.
  const fermee = datees(['2026-10-10', ['MB', 'MC']], ['2026-10-20', ['MC']]);
  expect(idsDe(unitesDuPlanning(fermee, AUJOURDHUI, AUJOURDHUI, TROIS_MODULES))).toEqual([
    'b1',
    'b1:i',
    'c1',
    'c1:i',
    'a1',
    'a2',
    'a1:i',
    'a2:i',
  ]);
  // MA est citée par deux étapes ouvertes : elle prend le rang de la plus récente.
  const doublon = datees(['2026-10-10', ['MA', 'MB']], ['2026-10-12', ['MC', 'MA']]);
  expect(idsDe(unitesDuPlanning(doublon, AUJOURDHUI, AUJOURDHUI, TROIS_MODULES))).toEqual([
    'c1',
    'c1:i',
    'a1',
    'a2',
    'a1:i',
    'a2:i',
    'b1',
    'b1:i',
  ]);
});

it('unites_du_planning_vide_quand_tout_est_ferme', () => {
  const cours = leCours();
  const planning = datees(['2026-10-18', [CHAPITRE_1, CHAPITRE_2]]);
  expect(unitesDuPlanning(planning, AUJOURDHUI, AUJOURDHUI, cours.unites)).toEqual([]);
});

it('horizon_la_prochaine_ouverture_datee', () => {
  const planning = datees(['2026-10-10', []], ['2026-10-20', []], ['2026-10-25', []]);
  expect(horizonDuRythme(planning, AUJOURDHUI, AUJOURDHUI, undefined)).toBe('2026-10-20');
});

it('horizon_la_prochaine_ouverture_relative', () => {
  // Départ le 14/10 : les semaines 1, 2 et 3 s'ouvrent les 14, 21 et 28.
  const planning: Planning = {
    etapes: [1, 2, 3].map((n) => etape(`Woche ${n}`, { semaine: n }, [])),
  };
  expect(horizonDuRythme(planning, '2026-10-14', AUJOURDHUI, undefined)).toBe('2026-10-21');
});

it('horizon_le_jour_d_une_ouverture_c_est_la_suivante', () => {
  const planning = datees(['2026-10-10', []], ['2026-10-17', []], ['2026-10-24', []]);
  expect(horizonDuRythme(planning, AUJOURDHUI, AUJOURDHUI, undefined)).toBe('2026-10-24');
});

it('horizon_deux_etapes_le_meme_jour', () => {
  const planning = datees(['2026-10-10', []], ['2026-10-20', []], ['2026-10-20', []]);
  expect(horizonDuRythme(planning, AUJOURDHUI, AUJOURDHUI, undefined)).toBe('2026-10-20');
});

it('horizon_apres_la_derniere_ouverture_sept_jours', () => {
  expect(JOURS_APRES_LA_DERNIERE_ETAPE).toBe(7);
  const planning = datees(['2026-10-01', []], ['2026-10-12', []]);
  expect(horizonDuRythme(planning, AUJOURDHUI, AUJOURDHUI, undefined)).toBe('2026-10-19');
  // La dernière ouverture, même dans le désordre, est la plus tardive.
  const desordre = datees(['2026-10-12', []], ['2026-10-01', []]);
  expect(horizonDuRythme(desordre, AUJOURDHUI, AUJOURDHUI, undefined)).toBe('2026-10-19');
  // Plus de sept jours après la dernière ouverture : l'horizon est déjà passé.
  const ancien = datees(['2026-10-01', []], ['2026-10-05', []]);
  expect(horizonDuRythme(ancien, AUJOURDHUI, AUJOURDHUI, undefined)).toBe('2026-10-12');
});

it('horizon_un_programme_qui_suit_l_effort_dit_sa_fin', () => {
  const planning = { ...datees(['2026-10-01', []], ['2026-10-12', []]), fin: '2026-11-02' };
  expect(horizonDuRythme(planning, AUJOURDHUI, AUJOURDHUI, undefined)).toBe('2026-11-02');
  // Une ouverture à venir passe d'abord.
  const suite = { ...datees(['2026-10-01', []], ['2026-10-20', []]), fin: '2026-11-02' };
  expect(horizonDuRythme(suite, AUJOURDHUI, AUJOURDHUI, undefined)).toBe('2026-10-20');
});

it('horizon_une_etape_revision_compte', () => {
  const planning = datees(['2026-10-10', []], ['2026-10-19', [], 'revision'], ['2026-10-24', []]);
  expect(horizonDuRythme(planning, AUJOURDHUI, AUJOURDHUI, undefined)).toBe('2026-10-19');
});

it('horizon_l_examen_avant_la_prochaine_ouverture', () => {
  const planning = datees(['2026-10-10', []], ['2026-10-24', []]);
  expect(horizonDuRythme(planning, AUJOURDHUI, AUJOURDHUI, '2026-10-20')).toBe('2026-10-20');
  // Après la dernière ouverture (le 12/10, soit un horizon au 19/10) : l'examen borne aussi.
  const derniere = datees(['2026-10-12', []]);
  expect(horizonDuRythme(derniere, AUJOURDHUI, AUJOURDHUI, '2026-10-18')).toBe('2026-10-18');
});

it('horizon_l_examen_d_aujourd_hui_ou_passe_ne_compte_pas', () => {
  const planning = datees(['2026-10-10', []], ['2026-10-24', []]);
  expect(horizonDuRythme(planning, AUJOURDHUI, AUJOURDHUI, '2026-10-17')).toBe('2026-10-24');
  expect(horizonDuRythme(planning, AUJOURDHUI, AUJOURDHUI, '2026-10-16')).toBe('2026-10-24');
});

it('horizon_l_examen_apres_l_horizon_ne_compte_pas', () => {
  const planning = datees(['2026-10-10', []], ['2026-10-24', []]);
  expect(horizonDuRythme(planning, AUJOURDHUI, AUJOURDHUI, '2026-10-30')).toBe('2026-10-24');
  // Le même jour que l'horizon : rien ne change.
  expect(horizonDuRythme(planning, AUJOURDHUI, AUJOURDHUI, '2026-10-24')).toBe('2026-10-24');
});

it('rythme_arrondi_vers_le_haut', () => {
  // 18 cartes sur 7 jours (17/10 au 24/10) : 2,57, soit 3.
  expect(rythmeDuJour(18, AUJOURDHUI, '2026-10-24')).toBe(3);
});

it('rythme_quotient_exact', () => {
  expect(rythmeDuJour(14, AUJOURDHUI, '2026-10-24')).toBe(2);
});

it('rythme_une_carte_au_moins_tant_qu_il_en_reste', () => {
  expect(rythmeDuJour(1, AUJOURDHUI, '2026-10-24')).toBe(1);
});

it('rythme_nul_sans_carte', () => {
  expect(rythmeDuJour(0, AUJOURDHUI, '2026-10-24')).toBe(0);
});

it('rythme_horizon_passe_vaut_un_jour', () => {
  expect(rythmeDuJour(5, AUJOURDHUI, '2026-10-16')).toBe(5);
  // Un horizon d'aujourd'hui, et de demain : de même.
  expect(rythmeDuJour(5, AUJOURDHUI, AUJOURDHUI)).toBe(5);
  expect(rythmeDuJour(5, AUJOURDHUI, '2026-10-18')).toBe(5);
});

it('rythme_les_jours_libres_ne_comptent_pas', () => {
  const libre =
    (...jours: string[]) =>
    (jour: string) =>
      jours.includes(jour);
  // Sept jours du 17 au 23, dont un libre, puis trois ; l'horizon lui-même n'a jamais compté.
  expect(rythmeDuJour(12, AUJOURDHUI, '2026-10-24', libre('2026-10-20'))).toBe(2);
  expect(rythmeDuJour(12, AUJOURDHUI, '2026-10-24', libre('2026-10-24'))).toBe(2);
  expect(
    rythmeDuJour(12, AUJOURDHUI, '2026-10-24', libre('2026-10-18', '2026-10-19', '2026-10-20')),
  ).toBe(3);
  // Aujourd'hui libre : l'effort se compte sur les jours d'après.
  expect(rythmeDuJour(12, AUJOURDHUI, '2026-10-20', libre(AUJOURDHUI))).toBe(6);
  // Aucun jour de révision avant l'horizon : un jour au moins.
  expect(rythmeDuJour(5, AUJOURDHUI, '2026-10-19', () => true)).toBe(5);
});
