import { expect, it } from 'vitest';
import type { Sens, UniteDeCarte } from '../cartes/unites.js';
import { proximite, seRecouvrent } from './proximite.js';

/* Données factices, écrites à la main (invariant 7). Ce fichier est muté : pas de `describe`. */

function unite(sens: Sens, question: string, reponse: string): UniteDeCarte {
  return {
    id: 'a',
    carte: 'a',
    module: 'mc000001',
    numero: 1,
    type: 'k',
    sens,
    question,
    reponse,
  };
}
const directe = (question: string, reponse: string) => unite('direct', question, reponse);
const inverse = (question: string, reponse: string) => unite('inverse', question, reponse);

it('proximite_est_le_dice_des_paires_de_lettres_bords_compris', () => {
  // ^s si ib b$ et ^s sa ab b$ : deux paires communes sur quatre et quatre.
  expect(proximite(directe('q', 'Sib'), directe('x', 'Sab'))).toBe(0.5);
  // ^s si ib b$ et ^s si ib bo o$ : trois communes sur quatre et cinq.
  expect(proximite(directe('q', 'Sib'), directe('x', 'Sibo'))).toBeCloseTo(6 / 9);
});

it('proximite_vaut_un_pour_le_meme_texte_et_zero_sans_rien_de_commun', () => {
  expect(proximite(directe('q', 'Kelle'), directe('x', 'kelle!'))).toBe(1);
  expect(proximite(directe('q', 'Sieb'), directe('x', 'Topf'))).toBe(0);
  expect(proximite(directe('–', '…'), directe('?', '!'))).toBe(0);
});

it('proximite_garde_la_plus_grande_des_questions_et_des_reponses', () => {
  const a = directe('Bratpfanne', 'flach');
  expect(proximite(a, directe('Bratpfanne', 'rund'))).toBe(1);
  expect(proximite(a, directe('Sieb', 'flach'))).toBe(1);
});

it('proximite_compare_chaque_mot_d_un_texte', () => {
  // Les mots sont bordés un à un : l'ordre des mots ne compte pas.
  expect(proximite(directe('q', 'roter Topf'), directe('x', 'Topf, roter'))).toBe(1);
  expect(proximite(directe('q', 'Topf 1'), directe('x', 'Topf 2'))).toBeCloseTo(10 / 14);
});

it('proximite_ne_lit_pas_ce_qui_suit_le_tiret', () => {
  expect(proximite(directe('q', 'Löffel – z. B. aus Holz'), directe('x', 'Löffel'))).toBe(1);
  // Un tiret sans espaces ne coupe rien.
  expect(proximite(directe('q', 'Ess–Löffel'), directe('x', 'Ess'))).toBeLessThan(1);
});

it('se_recouvrent_par_la_definition_dans_les_deux_sens', () => {
  expect(seRecouvrent(directe('Rahm', 'Sahne, fett'), directe('Obers', 'sahne'))).toBe(true);
  expect(seRecouvrent(inverse('Sahne', 'Rahm'), inverse('Sahne (süss)', 'Obers'))).toBe(true);
  expect(seRecouvrent(directe('Rahm', 'Sahne'), directe('Anke', 'Butter'))).toBe(false);
});

it('se_recouvrent_par_le_terme_dans_les_deux_sens', () => {
  // Deux chapitres définissent le même terme autrement : la seconde définition serait juste.
  expect(seRecouvrent(directe('Rahm', 'Sahne'), directe('rahm', 'fetter Teil der Milch'))).toBe(
    true,
  );
  expect(seRecouvrent(inverse('Sahne', 'Rahm, Obers'), inverse('fetter Teil', 'Obers'))).toBe(true);
});

it('une_parenthese_distingue_deux_termes_mais_pas_deux_definitions', () => {
  expect(seRecouvrent(directe('Topf (rund)', 'eins'), directe('Topf (eckig)', 'zwei'))).toBe(false);
  expect(seRecouvrent(inverse('eins', 'Topf (rund)'), inverse('zwei', 'Topf (eckig)'))).toBe(false);
  expect(seRecouvrent(directe('a', 'Topf (rund)'), directe('b', 'Topf (eckig)'))).toBe(true);
});

it('un_terme_avec_une_parenthese_recouvre_le_meme_sans_parenthese', () => {
  const nu = directe('Topf', 'eins');
  const precise = directe('Topf (rund)', 'zwei');
  expect(seRecouvrent(nu, precise)).toBe(true);
  expect(seRecouvrent(precise, nu)).toBe(true);
  expect(seRecouvrent(precise, directe('Topf (rund)', 'drei'))).toBe(true);
});

it('les_autres_reponses_d_une_carte_comptent_parmi_ses_termes', () => {
  const obers = directe('Obers', 'österreichisches Wort');
  expect(seRecouvrent({ ...directe('Rahm', 'Sahne'), autresTermes: ['Obers'] }, obers)).toBe(true);
  expect(
    seRecouvrent(
      { ...inverse('Sahne', 'Rahm'), reponses: ['Obers'] },
      inverse('österreichisches Wort', 'Obers'),
    ),
  ).toBe(true);
});

it('deux_unites_a_extrait_se_comparent_par_leur_extrait_et_non_par_leur_terme', () => {
  const portee = (notes: string, reponse: string, mode?: 'oreille'): UniteDeCarte => ({
    ...directe('Welcher Ton?', reponse),
    musique: { question: { portee: 'sol', notes, ...(mode === undefined ? {} : { mode }) } },
  });
  // Le même recto sur deux portées : deux questions, dont chacune sert de mauvaise réponse à l'autre.
  expect(seRecouvrent(portee('C', 'Anton'), portee('D', 'Berta'))).toBe(false);
  expect(seRecouvrent(portee('C', 'Anton'), portee(' C ', 'Berta'))).toBe(true);
  // Vue ou entendue, la même portée a la même réponse.
  expect(seRecouvrent(portee('C', 'Anton'), portee('C', 'Berta', 'oreille'))).toBe(true);
  // La même réponse sous deux portées serait juste.
  expect(seRecouvrent(portee('C', 'Anton'), portee('c', 'Anton'))).toBe(true);
  // Une seule des deux a un extrait : le terme compte.
  expect(seRecouvrent(portee('C', 'Anton'), directe('Welcher Ton?', 'Berta'))).toBe(true);
  expect(seRecouvrent(directe('Welcher Ton?', 'Berta'), portee('C', 'Anton'))).toBe(true);
  const reponseSeule: UniteDeCarte = {
    ...directe('Welcher Ton?', 'Berta'),
    musique: { reponse: { portee: 'sol', notes: 'D' } },
  };
  expect(seRecouvrent(portee('C', 'Anton'), reponseSeule)).toBe(true);
  expect(seRecouvrent(reponseSeule, portee('C', 'Anton'))).toBe(true);
});
