import { expect, it } from 'vitest';
import type { PhraseATrous, QuestionAChoix } from '../contenu/modele.js';
import { hasardScripte } from '../hasard.fixture.js';
import {
  egalOrthographe,
  FAUX,
  optionsDeQcm,
  phraseJuste,
  reponsesDuTrou,
  trouJuste,
  VRAI,
} from './correction.js';

/*
 * NE PAS METTRE DE `describe` DANS CE FICHIER : voir le commentaire de `../acces.test.ts` (Stryker
 * ne retrouve pas un test placé dans une suite).
 *
 * Données factices, écrites à la main (invariant 7).
 */

it('codes_du_vrai_faux', () => {
  expect(VRAI).toBe('vrai');
  expect(FAUX).toBe('faux');
});

it('orthographe_identique_juste', () => {
  expect(egalOrthographe('Olla magna rotunda', 'Olla magna rotunda')).toBe(true);
});

it('orthographe_casse_differente_fausse', () => {
  expect(egalOrthographe('olla magna rotunda', 'Olla magna rotunda')).toBe(false);
});

it('orthographe_accent_different_faux', () => {
  expect(egalOrthographe('Ödem', 'Odem')).toBe(false);
  expect(egalOrthographe('Ödem', 'Oedem')).toBe(false);
});

it('orthographe_lettre_differente_fausse', () => {
  expect(egalOrthographe('Cervix', 'Zervix')).toBe(false);
});

it('orthographe_espace_final_juste', () => {
  expect(egalOrthographe('  Olla magna \t', 'Olla magna')).toBe(true);
  expect(egalOrthographe('Olla magna', ' Olla magna ')).toBe(true);
});

it('orthographe_espaces_internes_reduits', () => {
  expect(egalOrthographe('Olla   magna \n rotunda', 'Olla magna rotunda')).toBe(true);
  expect(egalOrthographe('Ollamagna', 'Olla magna')).toBe(false);
});

it('orthographe_nfd_juste', () => {
  expect(egalOrthographe('Überfunktion', 'Überfunktion')).toBe(true);
  expect(egalOrthographe('Überfunktion', 'Überfunktion')).toBe(true);
});

it('trou_sans_liste_canonique', () => {
  expect(trouJuste('Zervix', 'Cervix', false)).toBe(true);
  expect(trouJuste('Servix', 'Cervix', false)).toBe(false);
});

it('trou_intervalle_de_nombres_ecrit_autrement_juste', () => {
  for (const saisie of ['4-6', '4 - 6', '4–6', '4 – 6', '4 bis 6', '4 Bis 6', '4bis6']) {
    expect(trouJuste(saisie, '4-6', false), saisie).toBe(true);
    expect(trouJuste('4-6', saisie, false), saisie).toBe(true);
  }
  expect(trouJuste('10 bis 12 Tassen', '10–12 Tassen', false)).toBe(true);
  expect(trouJuste('1-2 oder 4-6', '1 bis 2 oder 4 bis 6', false)).toBe(true);
});

it('trou_intervalle_d_autres_nombres_faux', () => {
  expect(trouJuste('4 bis 5', '4-6', false)).toBe(false);
  expect(trouJuste('3 bis 6', '4-6', false)).toBe(false);
  expect(trouJuste('4 6', '4-6', false)).toBe(false);
  expect(trouJuste('46', '4-6', false)).toBe(false);
  expect(trouJuste('4 und 6', '4-6', false)).toBe(false);
});

it('trou_tiret_ou_bis_entre_des_mots_compte', () => {
  expect(trouJuste('Topf bis Deckel', 'Topf-Deckel', false)).toBe(false);
  expect(trouJuste('Topf bis 6', 'Topf-6', false)).toBe(false);
  expect(trouJuste('4 bis Topf', '4-Topf', false)).toBe(false);
});

it('trou_eszett_vaut_deux_s', () => {
  expect(trouJuste('süße Soße', 'süsse Sosse', false)).toBe(true);
  expect(trouJuste('süsse Sosse', 'süße Soße', false)).toBe(true);
  expect(trouJuste('süse Sosse', 'süsse Sosse', false)).toBe(false);
});

it('trou_tiret_entre_deux_mots_vaut_une_espace', () => {
  for (const saisie of ['Back-Ofen', 'Back Ofen', 'back - ofen', 'Back–Ofen']) {
    expect(trouJuste(saisie, 'Back-Ofen', false), saisie).toBe(true);
    expect(trouJuste('Back-Ofen', saisie, false), saisie).toBe(true);
  }
  expect(trouJuste('Stufe 6', 'Stufe-6', false)).toBe(true);
  expect(trouJuste('6 Stufen', '6-Stufen', false)).toBe(true);
  // Un signe moins compte.
  expect(trouJuste('auf 18 Grad', 'auf -18 Grad', false)).toBe(false);
  // Rien ne se colle, et un intervalle reste un intervalle.
  expect(trouJuste('Backofen', 'Back-Ofen', false)).toBe(false);
  expect(trouJuste('Ei x Milch', 'Ei Milch', false)).toBe(false);
  expect(trouJuste('Back Ofen 4 6', 'Back-Ofen 4-6', false)).toBe(false);
});

it('trou_avec_liste_eszett_et_tiret_exacts', () => {
  expect(trouJuste('süße', 'süsse', true)).toBe(false);
  expect(trouJuste('Back Ofen', 'Back-Ofen', true)).toBe(false);
});

it('trou_avec_liste_intervalle_exact', () => {
  expect(trouJuste('4 bis 6', '4-6', true)).toBe(false);
});

it('trou_avec_liste_exact', () => {
  expect(trouJuste('Cervix', 'Cervix', true)).toBe(true);
  expect(trouJuste('Zervix', 'Cervix', true)).toBe(false);
  expect(trouJuste('cervix', 'Cervix', true)).toBe(false);
});

const PHRASE: PhraseATrous = {
  id: 'phr00001',
  texte: '___ liegt über dem ___.',
  reponses: ['Zervix', 'Uterus'],
  statut: 'source',
};

it('phrase_juste_si_tous_ses_trous_le_sont', () => {
  expect(phraseJuste(['Cervix', 'Uterus'], PHRASE, false)).toBe(true);
  expect(phraseJuste(['Cervix', 'Uterus'], PHRASE, true)).toBe(false);
  expect(phraseJuste(['Zervix', 'Uterus'], PHRASE, true)).toBe(true);
});

it('phrase_fausse_si_un_trou_l_est', () => {
  expect(phraseJuste(['Zervix', 'Ovar'], PHRASE, false)).toBe(false);
  expect(phraseJuste(['Ovar', 'Uterus'], PHRASE, false)).toBe(false);
});

it('phrase_fausse_si_le_nombre_de_saisies_differe', () => {
  expect(phraseJuste(['Zervix'], PHRASE, false)).toBe(false);
  expect(phraseJuste(['Zervix', 'Uterus', 'Uterus'], PHRASE, false)).toBe(false);
});

const AVEC_VARIANTES: PhraseATrous = {
  ...PHRASE,
  texte: 'Das ___ kommt in den ___.',
  reponses: ['Blech', 'Ofen'],
  variantes: [[], ['Back-Ofen', 'Herd']],
};

it('phrase_juste_par_une_variante_de_son_trou', () => {
  expect(phraseJuste(['Blech', 'Ofen'], AVEC_VARIANTES, false)).toBe(true);
  expect(phraseJuste(['Blech', 'back ofen'], AVEC_VARIANTES, false)).toBe(true);
  expect(phraseJuste(['Blech', 'Herd'], AVEC_VARIANTES, false)).toBe(true);
  // Une variante ne vaut que pour son trou.
  expect(phraseJuste(['Herd', 'Ofen'], AVEC_VARIANTES, false)).toBe(false);
  // Un trou à liste veut l'option exacte.
  expect(phraseJuste(['Blech', 'Herd'], AVEC_VARIANTES, true)).toBe(false);
});

it('variantes_illisibles_ignorees', () => {
  for (const variantes of ['Herd', [null, 'Herd'], [[], [7]], null]) {
    const phrase = { ...AVEC_VARIANTES, variantes } as unknown as PhraseATrous;
    expect(phraseJuste(['Blech', 'Ofen'], phrase, false)).toBe(true);
    expect(phraseJuste(['Blech', 'Herd'], phrase, false)).toBe(false);
    expect(reponsesDuTrou(phrase, 1)).toEqual(['Ofen']);
  }
});

const ORDRE_LIBRE: PhraseATrous = { ...AVEC_VARIANTES, ordreLibre: true };

it('ordre_libre_admet_les_reponses_dans_tous_les_ordres', () => {
  for (const avecListe of [false, true]) {
    expect(phraseJuste(['Blech', 'Ofen'], ORDRE_LIBRE, avecListe)).toBe(true);
    expect(phraseJuste(['Ofen', 'Blech'], ORDRE_LIBRE, avecListe)).toBe(true);
    expect(phraseJuste(['Ofen', 'Blech'], AVEC_VARIANTES, avecListe)).toBe(false);
  }
  const trois = { ...ORDRE_LIBRE, reponses: ['Blech', 'Ofen', 'Topf'], variantes: undefined };
  expect(phraseJuste(['Topf', 'Blech', 'Ofen'], trois, false)).toBe(true);
  expect(phraseJuste(['Topf', 'Blech', 'Tasse'], trois, false)).toBe(false);
});

it('ordre_libre_ne_compte_une_reponse_qu_une_fois', () => {
  expect(phraseJuste(['Ofen', 'Ofen'], ORDRE_LIBRE, false)).toBe(false);
  // Une réponse et sa variante ne font qu'une réponse.
  expect(phraseJuste(['Ofen', 'Herd'], ORDRE_LIBRE, false)).toBe(false);
  expect(phraseJuste(['Blech', 'Ofen', 'Ofen'], ORDRE_LIBRE, false)).toBe(false);
});

it('ordre_libre_une_variante_suit_sa_reponse', () => {
  expect(phraseJuste(['Herd', 'Blech'], ORDRE_LIBRE, false)).toBe(true);
  // Un trou à liste veut l'option exacte.
  expect(phraseJuste(['Herd', 'Blech'], ORDRE_LIBRE, true)).toBe(false);
});

const LETTRE: PhraseATrous = {
  id: 'lettre01',
  texte: 'Am Anfang von «…uchen» steht ein ___.',
  reponses: ['k'],
  statut: 'source',
};

it('trou_exact_ne_confond_ni_les_lettres_ni_la_casse', () => {
  const exacte: PhraseATrous = { ...LETTRE, exacte: true };
  for (const saisie of ['c', 'K', 'k.', '-k']) {
    expect(phraseJuste([saisie], LETTRE, false)).toBe(true);
    expect(phraseJuste([saisie], exacte, false)).toBe(false);
  }
  expect(phraseJuste([' k '], exacte, false)).toBe(true);
  expect(phraseJuste(['K'], { ...exacte, variantes: [['K']] }, false)).toBe(true);
  expect(phraseJuste(['C'], { ...exacte, variantes: [['K']] }, false)).toBe(false);
});

it('ordre_libre_et_graphie_exacte_illisibles_ignores', () => {
  const illisible = { ...AVEC_VARIANTES, ordreLibre: 'ja', exacte: 1 } as unknown as PhraseATrous;
  expect(phraseJuste(['Blech', 'ofen'], illisible, false)).toBe(true);
  expect(phraseJuste(['Ofen', 'Blech'], illisible, false)).toBe(false);
});

const QCM: QuestionAChoix = {
  id: 'qcm00001',
  question: 'Welcher Buchstabe?',
  reponse: 'a',
  distracteurs: ['b', 'c', 'd'],
  statut: 'source',
};

it('options_de_qcm_contiennent_reponse_et_distracteurs', () => {
  const options = optionsDeQcm(QCM, hasardScripte([], 0.3));

  expect([...options].sort()).toEqual(['a', 'b', 'c', 'd']);
  // Une question à trois choix n'en gagne pas un quatrième (ancrage#133).
  const aTroisChoix = { ...QCM, distracteurs: ['b', 'c'] };
  expect([...optionsDeQcm(aTroisChoix, hasardScripte([], 0.3))].sort()).toEqual(['a', 'b', 'c']);
});

it('options_de_qcm_sont_melangees_par_le_hasard', () => {
  expect(optionsDeQcm(QCM, hasardScripte([], 0))).toEqual(['b', 'c', 'd', 'a']);
  expect(optionsDeQcm(QCM, hasardScripte([], 0.99))).toEqual(['a', 'b', 'c', 'd']);
});
