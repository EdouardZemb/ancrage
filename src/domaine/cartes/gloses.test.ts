import { expect, it } from 'vitest';
import { ditLaMemeChose, formesDuTerme, glosesDe, ontUneGloseCommune, teteDe } from './gloses.js';

/* Données factices, écrites à la main (invariant 7). Ce fichier est muté : pas de `describe`. */

it('la_tete_s_arrete_au_tiret_entoure_d_espaces', () => {
  expect(teteDe('Löffel – z. B. aus Holz – gross')).toBe('Löffel');
  expect(teteDe('Ess–Löffel')).toBe('Ess–Löffel');
});

it('les_gloses_sont_les_parties_de_la_tete_hors_parentheses', () => {
  expect([...glosesDe('Sahne (süss), fett; dick/Obers (kalt) – z. B. Rahm')]).toEqual([
    'sahne',
    'fett',
    'dikk',
    'obers',
  ]);
  expect(glosesDe('…, (nichts)').size).toBe(0);
  // Une parenthèse collée ne soude pas les mots qui l'entourent.
  expect([...glosesDe('Topf(rund)gross')]).toEqual(['topf gross']);
});

it('les_formes_d_un_terme_gardent_les_parentheses', () => {
  expect([...formesDuTerme('Topf (gross), Pfanne – rund')]).toEqual(['topf (gross)', 'pfanne']);
});

it('une_virgule_entre_parentheses_ou_dans_un_nombre_ne_separe_rien', () => {
  expect([...formesDuTerme('Topf (gross, rund), Pfanne (klein/rot; neu)')]).toEqual([
    'topf (gross, rund)',
    'pfanne (klein/rot; neu)',
  ]);
  expect([...glosesDe('3,5 g, 4 dl')]).toEqual(['3,5 g', '4 dl']);
});

it('dire_la_meme_chose_c_est_n_avoir_que_des_gloses_vraies', () => {
  expect(ditLaMemeChose('fett, Sahne', 'Sahne, fett', false)).toBe(true);
  expect(ditLaMemeChose('Sahne', 'Sahne (süss), fett', false)).toBe(true);
  expect(ditLaMemeChose('Sahne (süss)', 'Sahne (süss), fett', false)).toBe(true);
  expect(ditLaMemeChose('Sahne, mager', 'Sahne, fett', false)).toBe(false);
  expect(ditLaMemeChose('Sahne, fett', 'Sahne', false)).toBe(false);
});

it('une_parenthese_peut_faire_toute_la_faute', () => {
  expect(ditLaMemeChose('Topf (Plural)', 'Topf (Singular)', false)).toBe(false);
  expect(ditLaMemeChose('(Plural)', 'Topf (Singular)', false)).toBe(false);
});

it('un_tiret_entre_parentheses_ne_coupe_rien', () => {
  expect(teteDe('Topf (rund – gross), Pfanne – z. B. (neu)')).toBe('Topf (rund – gross), Pfanne');
  expect(ditLaMemeChose('Topf (rund – gross)', 'Topf (rund – klein)', false)).toBe(false);
  expect([...glosesDe('Topf (rund – gross), Pfanne – z. B. aus Eisen')]).toEqual([
    'topf',
    'pfanne',
  ]);
});

it('a_une_question_une_liste_incomplete_ne_dit_pas_la_meme_chose', () => {
  expect(ditLaMemeChose('Mehl, Ei', 'Mehl, Ei, Milch', true)).toBe(false);
  expect(ditLaMemeChose('Milch, Mehl, Ei', 'Mehl, Ei, Milch', true)).toBe(true);
  expect(ditLaMemeChose('Mehl, Ei, Salz', 'Mehl, Ei, Milch', true)).toBe(false);
  expect(ditLaMemeChose('Ei, Mehl', 'Mehl (weiss), Ei', true)).toBe(true);
});

it('deux_definitions_ont_une_glose_commune', () => {
  expect(ontUneGloseCommune('Topf, Kessel', 'Kessel (gross), Pfanne')).toBe(true);
  expect(ontUneGloseCommune('Topf, Kessel', 'Pfanne, Kelle')).toBe(false);
  // Une parenthèse n'est pas une glose.
  expect(ontUneGloseCommune('Topf (rund)', 'Pfanne (rund)')).toBe(false);
});

it('dans_un_cours_de_langue_une_phrase_ne_se_coupe_pas', () => {
  expect([...glosesDe('Ja, gern (sofort) – sagt der Frosch', 'de')]).toEqual([
    'ja gern sofort',
    'ja gern',
  ]);
  expect([...formesDuTerme('Ja, gern – sagt der Frosch', 'de')]).toEqual(['ja gern']);
  // Un morceau commun ne fait pas la même phrase.
  expect(ditLaMemeChose('Ja, bitte', 'Ja, gern', false, 'de')).toBe(false);
  expect(ditLaMemeChose('Ja', 'Ja, gern', false, 'de')).toBe(false);
  expect(ditLaMemeChose('Ja, gern', 'Ja gern!', false, 'de')).toBe(true);
  expect(ditLaMemeChose('Ja, gern', 'Ja, gern (sofort)', false, 'de')).toBe(true);
});
