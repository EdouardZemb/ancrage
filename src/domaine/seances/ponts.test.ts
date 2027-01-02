import { expect, it } from 'vitest';
import type { NotionServie, PontServi } from '../cours/ponts-servis.js';
import type { Evenement } from '../journal/evenement.js';
import { ETAT_NEUF, type EtatUnite } from '../progression/etat.js';
import { type Avancees, etatDuPont, notionsLiees, pontNeuf, pontsDus } from './ponts.js';

/* Données factices, écrites à la main (invariant 7). Ce fichier est muté : pas de `describe`. */

const JOUR = '2026-10-17';
const AUCUN_REPORT = new Map<string, number>();

const notion = (cours: string, carte: string): NotionServie => ({
  cours: { id: cours, titre: `Cours ${cours}`, langue: 'fr' },
  carte: { id: carte, recto: `Terme ${carte}`, verso: `Définition ${carte}` },
});

/** Un pont entre la carte `a` du cours `A` et la carte `b` du cours `B`. */
const pont = (id: string, a = 'a', b = 'b'): PontServi => ({
  id,
  question: `Question ${id}`,
  points: ['Un', 'Deux'],
  notions: [notion('A', a), notion('B', b)],
});

const etat = (boite: number, echeance = JOUR): EtatUnite => ({
  boite,
  echeance,
  justes: 1,
  fausses: 0,
});

let numero = 0;
function reponse(unite: string, jour: string, plus: object = {}): Evenement {
  numero += 1;
  return {
    v: 1,
    id: `0000000000000000000000${String(1000 + numero)}`,
    cours: 'A',
    type: 'reponse',
    unite,
    resultat: { juste: true, mode: 'retournee', ...plus },
    repondu_a: `${jour}T10:00:00+02:00`,
    appareil: 'test',
  } as Evenement;
}

/** Les deux cours, aux états donnés ; les réponses vont au journal de `A`, le cours d'attache. */
function avancees(
  a: Record<string, EtatUnite>,
  b: Record<string, EtatUnite>,
  evenements: Evenement[] = [],
): Avancees {
  return new Map([
    ['A', { evenements, etats: new Map(Object.entries(a)) }],
    ['B', { evenements: [], etats: new Map(Object.entries(b)) }],
  ]);
}

const SOLIDES = { a: etat(4) };
const SOLIDES_B = { b: etat(4) };

it('l_etat_d_un_pont_se_lit_au_cours_d_attache_seul', () => {
  const p = pont('p1');
  expect(etatDuPont(p, avancees({ p1: etat(3) }, {}))).toEqual(etat(3));
  expect(etatDuPont(p, avancees({}, { p1: etat(3) }))).toEqual(ETAT_NEUF);
  expect(etatDuPont(p, new Map())).toEqual(ETAT_NEUF);
});

it('un_pont_est_du_a_son_echeance_meme_si_une_notion_a_faibli', () => {
  const ponts = [pont('p1'), pont('p2'), pont('p3')];
  const etats = { p1: etat(2), p2: etat(2, '2026-10-18'), a: etat(1) };
  expect(pontsDus(ponts, avancees(etats, {}), JOUR)).toEqual([ponts[0]]);
});

it('un_pont_neuf_attend_ses_deux_notions_solides', () => {
  const p = pont('p1');
  const lire = (a: number, b: number) =>
    pontNeuf([p], avancees({ a: etat(a) }, { b: etat(b) }), JOUR, AUCUN_REPORT);
  expect(lire(4, 4)).toBe(p);
  expect(lire(5, 5)).toBe(p);
  expect(lire(3, 4)).toBeUndefined();
  expect(lire(4, 3)).toBeUndefined();
  // L'autre sens d'une carte ne compte pas, ni un cours que l'appareil n'a pas.
  const inverse = avancees({ 'a:inverse': etat(5) }, SOLIDES_B);
  expect(pontNeuf([p], inverse, JOUR, AUCUN_REPORT)).toBeUndefined();
  const seul: Avancees = new Map([...avancees(SOLIDES, {})].slice(0, 1));
  expect(pontNeuf([p], seul, JOUR, AUCUN_REPORT)).toBeUndefined();
  const sansAttache: Avancees = new Map([...avancees({}, SOLIDES_B)].slice(1));
  expect(pontNeuf([p], sansAttache, JOUR, AUCUN_REPORT)).toBeUndefined();
});

it('un_pont_deja_repondu_n_est_plus_neuf', () => {
  const ponts = [pont('p1'), pont('p2')];
  const etats = avancees(SOLIDES, SOLIDES_B, [reponse('p1', JOUR)]);
  expect(pontNeuf(ponts, etats, JOUR, AUCUN_REPORT)).toBe(ponts[1]);
});

it('deux_ponts_commences_en_sept_jours_ferment_la_semaine', () => {
  const ponts = [pont('p1'), pont('p2'), pont('p3')];
  const lire = (...evenements: Evenement[]) =>
    pontNeuf(ponts, avancees(SOLIDES, SOLIDES_B, evenements), JOUR, AUCUN_REPORT);
  expect(lire(reponse('p1', '2026-10-11'), reponse('p2', JOUR))).toBeUndefined();
  // Le premier a commencé il y a plus de sept jours : une place se libère.
  expect(lire(reponse('p1', '2026-10-10'), reponse('p2', JOUR))).toBe(ponts[2]);
  // Une révision ne fait pas un nouveau pont, quel que soit l'ordre du journal.
  const revu = [reponse('p1', '2026-10-16'), reponse('p1', '2026-10-01')];
  expect(lire(...revu, reponse('p2', JOUR))).toBe(ponts[2]);
  // Une réponse à une carte n'en est pas un.
  expect(lire(reponse('a', JOUR), reponse('p2', JOUR))).toBe(ponts[0]);
});

it('un_pont_remis_trois_fois_passe_derriere_sans_disparaitre', () => {
  const ponts = [pont('p1'), pont('p2')];
  const lire = (reports: Record<string, number>) =>
    pontNeuf(ponts, avancees(SOLIDES, SOLIDES_B), JOUR, new Map(Object.entries(reports)));
  expect(lire({ p1: 2 })).toBe(ponts[0]);
  expect(lire({ p1: 3 })).toBe(ponts[1]);
  expect(lire({ p1: 4, p2: 3 })).toBe(ponts[0]);
});

it('une_carte_nomme_l_autre_cote_de_ses_ponts', () => {
  const ponts = [pont('p1'), pont('p2', 'autre', 'b'), pont('p3', 'autre', 'loin')];
  const etats = avancees(SOLIDES, {});
  expect(notionsLiees(ponts, 'a', etats)).toEqual([
    { pont: 'p1', notion: ponts[0].notions[1], jamaisVue: true },
  ]);
  expect(notionsLiees(ponts, 'b', etats)).toEqual([
    { pont: 'p1', notion: ponts[0].notions[0], jamaisVue: false },
    { pont: 'p2', notion: ponts[1].notions[0], jamaisVue: true },
  ]);
  expect(notionsLiees(ponts, 'inconnue', etats)).toEqual([]);
});
