import { expect, it } from 'vitest';
import { defautsDeLaFormule } from './formule.js';

const lieux = (formule: string, signes: string[]) =>
  defautsDeLaFormule(formule, signes).map(({ lieu, message }) => `${lieu} ${message}`);

const sansNom = (rang: number) =>
  `formule Le caractère ${rang} de la formule n'a pas de nom dans symboles.`;
const ORDINAIRE = 'signe Un chiffre, une ponctuation ou une opération usuelle ne se nomme pas.';

it('une_formule_dont_chaque_signe_est_nomme_passe', () => {
  expect(lieux('v = h ÷ e', ['v', 'h', 'e'])).toEqual([]);
  expect(lieux('L = ½ (ŷ − y)²', ['L', '½', 'ŷ', 'y'])).toEqual([]);
  expect(lieux('pᵢ = e^zᵢ ÷ Σⱼ e^zⱼ', ['pᵢ', 'e', 'zᵢ', 'zⱼ', 'Σⱼ'])).toEqual([]);
});

it('un_signe_sans_nom_est_situe_par_son_rang', () => {
  expect(lieux('v = h ÷ e', ['v', 'h'])).toEqual([sansNom(9)]);
  expect(lieux('v = Σ h', ['v', 'h'])).toEqual([sansNom(5)]);
  expect(lieux('w ← w', ['w'])).toEqual([sansNom(3)]);
  expect(lieux('p(a | b)', ['p', 'a', 'b'])).toEqual([sansNom(5)]);
  // Un indice sans nom, même après un signe nommé.
  expect(lieux('zᵢ', ['z'])).toEqual([sansNom(2)]);
});

it('un_mot_sans_nom_ne_se_dit_qu_une_fois_et_la_lecture_reprend_apres_lui', () => {
  expect(lieux('max(a) + min', ['a'])).toEqual([sansNom(1), sansNom(10)]);
});

it('un_signe_sans_nom_n_accuse_pas_les_autres', () => {
  expect(lieux('∂L ÷ ∂w = 2', ['L', 'w'])).toEqual([sansNom(1), sansNom(6)]);
  expect(lieux('ab = 2', ['b'])).toEqual([sansNom(1)]);
});

it('un_chiffre_en_indice_colle_a_un_signe_en_fait_un_autre', () => {
  expect(lieux('T₂ − T₁', ['T'])).toEqual([sansNom(2), sansNom(7)]);
  expect(lieux('T₂ − T₁', ['T₁', 'T₂'])).toEqual([]);
  expect(lieux('x²', ['x'])).toEqual([]);
  expect(lieux('(x)₂ + x ₂', ['x'])).toEqual([]);
  expect(lieux('₂ + x', ['x'])).toEqual([]);
});

it('le_plus_long_signe_l_emporte', () => {
  expect(lieux('e + exp(e)', ['e', 'exp'])).toEqual([]);
  expect(lieux('exp(1)', ['e', 'exp'])).toEqual([
    "symboles[0].signe Ce signe ne paraît pas dans la formule de l'étape.",
  ]);
  // Un produit sans signe : deux lettres nommées qui se suivent.
  expect(lieux('ab', ['a', 'b'])).toEqual([]);
});

it('une_lettre_et_sa_marque_ou_une_lettre_mathematique_se_lisent_entieres', () => {
  // « y » nommé ne nomme pas « ŷ », écrit en un caractère ou en deux.
  expect(lieux('y\u0302 = y', ['y'])).toEqual([sansNom(1)]);
  for (const formule of ['y\u0302 = 1', '\u0177 = 1']) {
    expect(lieux(formule, ['y\u0302'])).toEqual([]);
    expect(lieux(formule, ['\u0177'])).toEqual([]);
  }
  // Une lettre qui n'a pas de forme en un caractère : sa marque n'a pas de nom.
  expect(lieux('q\u0302 = q', ['q'])).toEqual([sansNom(2)]);
  expect(lieux('𝑥 = h', ['𝑥'])).toEqual([sansNom(5)]);
});

it('chaque_caractere_ordinaire_s_ecrit_sans_nom', () => {
  const ordinaires = ' 0123456789⁰¹²³⁴⁵⁶⁷⁸⁹₀₁₂₃₄₅₆₇₈₉⁺⁻⁼⁽⁾₊₋₌₍₎()[]{}.,;:…%±+-−*×·⋅/÷^=≠≈<>≤≥';
  expect(lieux(ordinaires, [])).toEqual([]);
  for (const autre of '|←→∂√Σ∑∏∇!?_"½ⁿ') expect(lieux(autre, [])).toEqual([sansNom(1)]);
});

it('un_signe_en_double_inutile_ou_ordinaire_est_refuse', () => {
  expect(lieux('a = b', ['a', 'b', 'a'])).toEqual(['symboles[2].signe Signe nommé deux fois.']);
  expect(lieux('a = 2', ['a', 'b'])).toEqual([
    "symboles[1].signe Ce signe ne paraît pas dans la formule de l'étape.",
  ]);
  expect(lieux('a = 2', ['a', '= 2'])).toEqual([`symboles[1].${ORDINAIRE}`]);
  expect(lieux('a = 2', ['a', '= 2b'])).toEqual([
    "symboles[1].signe Ce signe ne paraît pas dans la formule de l'étape.",
  ]);
});
