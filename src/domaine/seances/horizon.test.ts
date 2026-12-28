import { expect, it } from 'vitest';
import type { UniteDeCarte } from '../cartes/unites.js';
import type { Evenement } from '../journal/evenement.js';
import { lesPretesDAbord, pointsDeDepart, propositions } from './horizon.js';
import { boites, carte, inverse } from './liens.fixture.js';

/* Données factices, écrites à la main (invariant 7). Ce fichier est muté : pas de `describe`. */

const JOUR = '2026-10-17';

const lesDeuxSens = (cartes: UniteDeCarte[]): UniteDeCarte[] =>
  cartes.flatMap((u) => [u, inverse(u)]);

let numero = 0;
function reponse(unite: string, juste = true, jour = JOUR, plus: object = {}): Evenement {
  numero += 1;
  return {
    v: 1,
    id: `0000000000000000000000${String(1000 + numero)}`,
    cours: 'cours001',
    type: 'reponse',
    unite,
    resultat: { juste, mode: 'retournee', ...plus },
    repondu_a: `${jour}T10:00:00+02:00`,
    appareil: 'test',
  } as Evenement;
}

const ids = (unites: UniteDeCarte[]) => unites.map(({ id }) => id);
const AB = lesDeuxSens([carte('a'), carte('b')]);

it('une_notion_solide_sue_aujourd_hui_est_un_depart', () => {
  const lire = (boite: number, ...evenements: Evenement[]) =>
    ids(pointsDeDepart(AB, boites({ a: boite }), evenements, JOUR));
  expect(lire(4, reponse('a'))).toEqual(['a']);
  expect(lire(5, reponse('a'))).toEqual(['a']);
  expect(lire(3, reponse('a'))).toEqual([]);
  expect(lire(4, reponse('a', true, '2026-10-16'))).toEqual([]);
  expect(lire(4)).toEqual([]);
});

it('la_derniere_reponse_du_jour_decide', () => {
  const lire = (...evenements: Evenement[]) =>
    ids(pointsDeDepart(AB, boites({ a: 4 }), evenements, JOUR));
  expect(lire(reponse('a'), reponse('a', false))).toEqual([]);
  expect(lire(reponse('a', false), reponse('a'))).toEqual(['a']);
});

it('ni_le_sens_inverse_ni_un_pre_test_ni_un_passage_d_examen_ne_sont_des_departs', () => {
  const etats = boites({ a: 4, 'a:inverse': 5 });
  expect(pointsDeDepart(AB, etats, [reponse('a:inverse')], JOUR)).toEqual([]);
  expect(pointsDeDepart(AB, etats, [reponse('a', true, JOUR, { mode: 'pretest' })], JOUR)).toEqual(
    [],
  );
  const examen = { ...reponse('a'), type: 'examen' } as unknown as Evenement;
  expect(pointsDeDepart(AB, etats, [examen], JOUR)).toEqual([]);
});

it('les_departs_suivent_l_ordre_du_cours', () => {
  const etats = boites({ a: 4, b: 4 });
  expect(ids(pointsDeDepart(AB, etats, [reponse('b'), reponse('a')], JOUR))).toEqual(['a', 'b']);
});

/** Les propositions de `cartes` depuis les `departs`, en « voisine<départ ». */
function proposer(
  cartes: UniteDeCarte[],
  departs: string[],
  vues: Record<string, number>,
  {
    exclues = [],
    place = 9,
    montrees = [],
  }: { exclues?: string[]; place?: number; montrees?: string[] } = {},
): string[] {
  const unites = lesDeuxSens(cartes);
  return propositions(
    unites.filter(({ id }) => departs.includes(id)),
    unites,
    boites(vues),
    new Set(exclues),
    place,
    montrees,
  ).map(({ notion, depuis }) => `${notion.id}<${depuis.id}`);
}

it('une_voisine_emploie_le_depart_ou_en_est_employee', () => {
  const cours = [carte('oeuf'), carte('emulsion', ['oeuf']), carte('mayonnaise', ['emulsion'])];
  expect(proposer(cours, ['emulsion'], { emulsion: 4 })).toEqual([
    'oeuf<emulsion',
    'mayonnaise<emulsion',
  ]);
  expect(proposer([...cours, carte('seule')], [], { emulsion: 4 })).toEqual([]);
});

it('une_notion_vue_dans_un_seul_sens_n_est_plus_proposee', () => {
  const cours = [carte('a'), carte('b', ['a']), carte('c', ['a'])];
  expect(proposer(cours, ['a'], { a: 4, b: 1 })).toEqual(['c<a']);
  expect(proposer(cours, ['a'], { a: 4, 'b:inverse': 1 })).toEqual(['c<a']);
});

it('une_exclue_n_est_pas_proposee', () => {
  const cours = [carte('a'), carte('b', ['a']), carte('c', ['a'])];
  expect(proposer(cours, ['a'], { a: 4 }, { exclues: ['b'] })).toEqual(['c<a']);
});

it('celles_dont_toutes_les_notions_sont_vues_passent_d_abord', () => {
  // « b » suppose encore « z » ; « c » n'emploie que du déjà vu, dont une notion dans un seul sens.
  const cours = [
    carte('a'),
    carte('v'),
    carte('b', ['a', 'z']),
    carte('c', ['a', 'v']),
    carte('z'),
  ];
  expect(proposer(cours, ['a'], { a: 4, 'v:inverse': 1 })).toEqual(['c<a', 'b<a']);
});

it('puis_celles_que_le_plus_de_departs_touchent', () => {
  const cours = [carte('a'), carte('d'), carte('b', ['d']), carte('c', ['a', 'd'])];
  expect(proposer(cours, ['a', 'd'], { a: 4, d: 4 })).toEqual(['c<a', 'b<d']);
  // Prête passe avant plus de départs.
  const avecZ = [
    carte('a'),
    carte('d'),
    carte('c', ['a', 'd', 'z']),
    carte('b', ['d']),
    carte('z'),
  ];
  expect(proposer(avecZ, ['a', 'd'], { a: 4, d: 4 })).toEqual(['b<d', 'c<a']);
});

it('puis_l_ordre_du_cours_et_trois_au_plus', () => {
  const cours = [carte('a'), ...['b', 'c', 'd', 'e'].map((id) => carte(id, ['a']))];
  expect(proposer(cours, ['a'], { a: 4 })).toEqual(['b<a', 'c<a', 'd<a']);
  expect(proposer(cours, ['a'], { a: 4 }, { place: 2 })).toEqual(['b<a', 'c<a']);
  expect(proposer(cours, ['a'], { a: 4 }, { place: 0 })).toEqual([]);
  expect(proposer(cours, ['a'], { a: 4 }, { place: -1 })).toEqual([]);
});

it('les_notions_deja_montrees_gardent_leur_place_et_la_liste_se_complete', () => {
  // Apprendre « x » rend prêtes « d » et « e », qui passeraient devant « b » et « a ».
  const cours = [
    carte('s'),
    carte('x', ['s']),
    carte('a', ['s', 'z']),
    carte('b', ['s', 'z']),
    carte('z'),
    carte('d', ['s', 'x']),
    carte('e', ['s', 'x']),
  ];
  const vues = { s: 4, x: 1 };
  expect(proposer(cours, ['s'], vues)).toEqual(['d<s', 'e<s', 'a<s']);
  expect(proposer(cours, ['s'], vues, { montrees: ['x', 'b', 'a'] })).toEqual([
    'b<s',
    'a<s',
    'd<s',
  ]);
  expect(proposer(cours, ['s'], vues, { montrees: ['b'], exclues: ['b'] })[0]).toBe('d<s');
});

it('un_lien_mort_ou_vers_soi_ne_retient_pas_une_voisine', () => {
  const cours = [
    carte('a'),
    carte('b', ['a', 'z']),
    carte('c', ['a', 'c', 'inconnue', 3]),
    carte('z'),
  ];
  expect(proposer(cours, ['a'], { a: 4 })).toEqual(['c<a', 'b<a']);
  expect(proposer([carte('a', 'b'), carte('b', { a: 1 })], ['a'], { a: 4 })).toEqual([]);
});

it('les_cartes_dont_les_liens_sont_vus_passent_devant_chaque_groupe_dans_l_ordre_recu', () => {
  const [a, b, c, d, e, f] = [
    carte('a'),
    carte('b', ['a']),
    carte('c', ['a', 'd']),
    carte('d', ['e']),
    carte('e'),
    carte('f', ['a']),
  ];
  const unites = lesDeuxSens([a, b, c, d, e, f]);
  const ranger = (etats: Record<string, number>) =>
    lesPretesDAbord(
      [f, d, c, b, inverse(c), e].map((unite) => ({ unite })),
      unites,
      boites(etats),
    ).map(({ unite }) => unite.id);
  expect(ranger({ a: 1 })).toEqual(['f', 'b', 'e', 'd', 'c', 'c:inverse']);
  // Un seul sens vu suffit, et une carte manquée (boîte 1) est vue.
  expect(ranger({ 'a:inverse': 1, d: 1 })).toEqual(['f', 'c', 'b', 'c:inverse', 'e', 'd']);
  // Aucune n'est vue : seules celles sans lien sont prêtes.
  expect(ranger({})).toEqual(['e', 'f', 'd', 'c', 'b', 'c:inverse']);
});

it('sans_unites_ou_sans_lien_l_ordre_recu_ne_bouge_pas', () => {
  const liees = [carte('b', ['a']), carte('a')].map((unite) => ({ unite }));
  expect(lesPretesDAbord(liees, [], new Map())).toEqual(liees);
  const seules = [carte('b'), carte('a'), carte('c', ['parti'])].map((unite) => ({ unite }));
  expect(
    lesPretesDAbord(
      seules,
      seules.map(({ unite }) => unite),
      new Map(),
    ),
  ).toEqual(seules);
});
