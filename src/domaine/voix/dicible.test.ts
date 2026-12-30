import { expect, it } from 'vitest';
import type { UniteDeCarte } from '../cartes/unites.js';
import { carte, coursServiDeTest } from '../cours/cours.fixture.js';
import { preparerCours } from '../cours/prepare.js';
import { pairesDeLettres } from '../seances/proximite.js';
import { cartesADire, reponsesDicibles, voisinesDe } from './dicible.js';

const dicibles = (reponse: string, reponses?: string[]) =>
  reponsesDicibles({ reponse, ...(reponses && { reponses }) });

const voisines = (attendues: string[], toutes: string[]) =>
  voisinesDe(attendues, new Map(toutes.map((t) => [t, pairesDeLettres(t)])));

it('un_a_trois_mots_se_disent', () => {
  expect(dicibles('Gabel')).toEqual(['Gabel']);
  expect(dicibles('kalte Suppe')).toEqual(['kalte Suppe']);
  expect(dicibles('Salz-Butter')).toEqual(['Salz-Butter']);
  expect(dicibles('Salz und Pfeffer')).toEqual(['Salz und Pfeffer']);
  expect(dicibles('Salz und viel Pfeffer')).toEqual([]);
});

it('ce_qui_ne_se_compare_pas_a_un_son_est_ecarte', () => {
  for (const reponse of [
    '',
    'Ei',
    '-lich',
    'ver-',
    'TK',
    'TK-Gemüse',
    'Gemüse-TK',
    '3 Eier',
    'Salz, Pfeffer',
  ]) {
    expect(dicibles(reponse), reponse).toEqual([]);
  }
});

it('chaque_ecriture_acceptee_compte_une_fois', () => {
  expect(dicibles('Möhre (die) / Karotte')).toEqual(['Möhre', 'Karotte']);
  expect(dicibles('Möhre', ['Möhre', 'gelbe Rübe', '3 Rüben'])).toEqual(['Möhre', 'gelbe Rübe']);
  expect(dicibles('Guten Appetit!')).toEqual(['Guten Appetit']);
});

it('les_voisines_sont_les_plus_proches_a_l_ecrit', () => {
  expect(voisines(['Kanne'], ['Pfanne', 'Kanne', 'Zitrone', 'Kante'])).toEqual([
    'Kante',
    'Pfanne',
    'Zitrone',
  ]);
  // La plus proche de l'une des attendues suffit.
  expect(voisines(['Zitrone', 'Kabeljau'], ['Zibela', 'Zitronen'])[0]).toBe('Zitronen');
});

it('une_autre_graphie_de_la_reponse_n_est_pas_une_voisine', () => {
  expect(voisines(['Cacao'], ['Kakao', 'cacao', 'Kabeljau'])).toEqual(['Kabeljau']);
  // Une seule des écritures attendues suffit.
  expect(voisines(['Rahm', 'Cacao'], ['Kakao', 'Kabeljau'])).toEqual(['Kabeljau']);
});

it('vingt_voisines_au_plus', () => {
  const toutes = Array.from({ length: 30 }, (_, i) => `Sorte ${String.fromCharCode(97 + i)}`);
  expect(voisines(['Gabel'], toutes)).toHaveLength(20);
});

/** Ce que fait dire une carte du cours de test, d'après l'identifiant de son unité. */
function aDire(unite: string, cours: Partial<ReturnType<typeof coursServiDeTest>> = {}) {
  const prepare = preparerCours({ ...coursServiDeTest(), ...cours });
  return cartesADire(prepare)(prepare.unites.find(({ id }) => id === unite) as UniteDeCarte);
}

it('une_carte_fait_dire_sa_reponse_et_craint_celles_du_cours', () => {
  const dite = aDire('c1000001:inverse');
  expect(dite?.attendues).toEqual(['Herz']);
  expect(dite?.voisines).toContain('Leber');
  expect(dite?.voisines).not.toContain('Herz');
  expect(aDire('c1000002')).toBeUndefined();
});

it('une_graphie_suisse_se_dit_aussi_avec_ses_eszett', () => {
  const cours = coursServiDeTest();
  const cartes = [
    carte('c1000001', 'b', 'Gefäss', 'dient zum Kochen oder Braten'),
    carte('c1000002', 'b', 'grosse Gabel', 'dient zum Wenden von Fleisch'),
  ];
  const modules = [{ type: 'cartes' as const, id: 'mc000001', numero: 1, titre: 'A', cartes }];
  const dite = aDire('c1000001:inverse', { ...cours, modules });
  expect(dite).toEqual({
    attendues: ['Gefäss', 'Gefäß'],
    voisines: ['grosse Gabel', 'große Gabel'],
  });
});

it('une_autre_reponse_a_la_meme_question_n_est_pas_une_voisine', () => {
  const cartes = [
    carte('c1000001', 'b', 'Rahm', 'das Fette der Milch im Kaffee'),
    carte('c1000002', 'b', 'Sahne', 'das Fette der Milch im Kaffee'),
    carte('c1000003', 'b', 'Quark', 'ein weicher Käse aus Milch'),
  ];
  const modules = [{ type: 'cartes' as const, id: 'mc000001', numero: 1, titre: 'A', cartes }];
  expect(aDire('c1000001:inverse', { modules })).toEqual({
    attendues: ['Rahm'],
    voisines: ['Quark'],
  });
});

it('seule_une_reponse_en_allemand_se_juge', () => {
  expect(aDire('c1000001:inverse', { langue: 'fr' })).toBeUndefined();
  const cartes = [carte('c1000001', 'b', 'Guten Tag', 'Bonjour')];
  const modules = [{ type: 'cartes' as const, id: 'mc000001', numero: 1, titre: 'A', cartes }];
  // Le cours apprend l'allemand : l'inverse le fait dire, la directe fait dire du français.
  const allemand = { langue: 'fr', langueApprise: 'de' as const, modules };
  expect(aDire('c1000001:inverse', allemand)?.attendues).toEqual(['Guten Tag']);
  expect(aDire('c1000001', allemand)).toBeUndefined();
  const francais = { langue: 'de', langueApprise: 'fr' as const, modules };
  expect(aDire('c1000001', francais)?.attendues).toEqual(['Bonjour']);
  expect(aDire('c1000001:inverse', francais)).toBeUndefined();
  // Un cours d'anglais en français ne fait rien dire en allemand (LG2-D2).
  const anglais = { langue: 'fr', langueApprise: 'en' as const, modules };
  expect(aDire('c1000001', anglais)).toBeUndefined();
  expect(aDire('c1000001:inverse', anglais)).toBeUndefined();
  expect(aDire('c1000001', { ...anglais, langue: 'de' })?.attendues).toEqual(['Bonjour']);
});
