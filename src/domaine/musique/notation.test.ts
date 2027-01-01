import { expect, it } from 'vitest';
import { type Evenement, lireLesVoix } from './notation.js';

/* Extraits inventés, écrits à la main. Ce fichier est muté : pas de `describe`. */

function voix(texte: string): Evenement[][][] {
  const lu = lireLesVoix(texte);
  if (!lu.ok) throw new Error(`${lu.raison} (${lu.position})`);
  return lu.voix;
}

function refus(texte: string): [number, string] {
  const lu = lireLesVoix(texte);
  if (lu.ok) throw new Error(`« ${texte} » est accepté`);
  return [lu.position, lu.raison];
}

const noire = (lettre: string, octave: number) => ({
  notes: [{ lettre, octave }],
  duree: 4,
  liee: false,
});

it('une_lettre_majuscule_est_dans_l_octave_du_do_du_milieu', () => {
  expect(voix('C D E F G A B')).toStrictEqual([
    [['c', 'd', 'e', 'f', 'g', 'a', 'b'].map((lettre) => noire(lettre, 4))],
  ]);
});

it('une_lettre_minuscule_est_une_octave_plus_haut', () => {
  expect(voix('c b')).toEqual([[[noire('c', 5), noire('b', 5)]]]);
});

it('une_virgule_descend_d_une_octave_et_une_apostrophe_monte', () => {
  expect(voix("C, C,, c' c'' E,")).toEqual([
    [[noire('c', 3), noire('c', 2), noire('c', 6), noire('c', 7), noire('e', 3)]],
  ]);
});

it('une_alteration_precede_sa_note', () => {
  expect(voix('^F _B =c')).toEqual([
    [
      [
        { notes: [{ lettre: 'f', octave: 4, alteration: 1 }], duree: 4, liee: false },
        { notes: [{ lettre: 'b', octave: 4, alteration: -1 }], duree: 4, liee: false },
        { notes: [{ lettre: 'c', octave: 5, alteration: 0 }], duree: 4, liee: false },
      ],
    ],
  ]);
});

it('la_duree_suit_la_note_en_noires', () => {
  const durees = (texte: string) => voix(texte)[0][0].map((x) => x.duree);
  expect(durees('C/4 C/2 C/ C3/4 C C3/2 C2 C3 C4')).toEqual([1, 2, 2, 3, 4, 6, 8, 12, 16]);
});

it('une_duree_hors_de_la_liste_est_refusee_a_sa_place', () => {
  expect(refus('C D5')).toEqual([2, 'durée inconnue « 5 »']);
  expect(refus('C/8')).toEqual([0, 'durée inconnue « /8 »']);
  expect(refus('C5/4')).toEqual([0, 'durée inconnue « 5/4 »']);
  expect(refus('C6')).toEqual([0, 'durée inconnue « 6 »']);
  expect(refus('C0')).toEqual([0, 'durée inconnue « 0 »']);
  expect(refus('C3/0')).toEqual([0, 'durée inconnue « 3/0 »']);
  // Une durée de la liste écrite autrement est refusée aussi.
  for (const ecrite of ['1', '04', '4/1', '8/2', '6/4', '/1', '1/', '2/2', '1/2', '12/16']) {
    expect(refus(`C${ecrite}`), ecrite).toEqual([0, `durée inconnue « ${ecrite} »`]);
  }
  expect(refus('Ctostring')).toEqual([1, 'caractère inattendu « t »']);
});

it('un_silence_s_ecrit_z_et_porte_une_duree', () => {
  expect(voix('z z2')).toEqual([
    [
      [
        { notes: [], duree: 4, liee: false },
        { notes: [], duree: 8, liee: false },
      ],
    ],
  ]);
});

it('un_accord_s_ecrit_entre_crochets_et_sa_duree_le_suit', () => {
  expect(voix('[CE^G]2')).toEqual([
    [
      [
        {
          notes: [
            { lettre: 'c', octave: 4 },
            { lettre: 'e', octave: 4 },
            { lettre: 'g', octave: 4, alteration: 1 },
          ],
          duree: 8,
          liee: false,
        },
      ],
    ],
  ]);
});

it('un_accord_mal_ecrit_est_refuse', () => {
  expect(refus('C [CE')).toEqual([2, 'accord sans crochet fermant']);
  expect(refus('[]')).toEqual([0, 'accord vide']);
  expect(refus('[C2E]')).toEqual([2, 'caractère inattendu « 2 »']);
  expect(refus('[Cz]')).toEqual([2, 'caractère inattendu « z »']);
  expect(refus('[C E]')).toEqual([2, 'caractère inattendu «   »']);
  expect(refus('[CC]')).toEqual([2, 'note répétée dans un accord']);
  expect(refus('[C^C]')).toEqual([2, 'note répétée dans un accord']);
  expect(refus('[CDEFGA]')).toEqual([0, 'accord de plus de cinq notes']);
  expect(voix('[CDEFG]')[0][0][0].notes).toHaveLength(5);
  expect(voix('[Cc]')[0][0][0].notes).toHaveLength(2);
});

it('deux_notes_collees_sont_liees_par_leur_barre', () => {
  const liees = (texte: string) => voix(texte)[0].map((mesure) => mesure.map((x) => x.liee));
  expect(liees('C/D/ E/ F')).toEqual([[false, true, false, false]]);
  expect(liees('C/|D/')).toEqual([[false], [false]]);
  expect(liees('C/[DF]/z/E/')).toEqual([[false, true, true, true]]);
});

it('une_barre_ouvre_une_mesure', () => {
  expect(voix('C D | E')).toEqual([[[noire('c', 4), noire('d', 4)], [noire('e', 4)]]]);
  expect(voix('C|D')).toEqual([[[noire('c', 4)], [noire('d', 4)]]]);
});

it('une_barre_sans_note_devant_ou_derriere_est_refusee', () => {
  expect(refus('| C')).toEqual([0, 'mesure vide']);
  expect(refus('C |')).toEqual([2, 'mesure vide']);
  expect(refus('C || D')).toEqual([3, 'mesure vide']);
});

it('une_esperluette_ouvre_une_seconde_voix', () => {
  expect(voix('c | d & C | D')).toEqual([
    [[noire('c', 5)], [noire('d', 5)]],
    [[noire('c', 4)], [noire('d', 4)]],
  ]);
});

it('une_voix_vide_ou_une_troisieme_voix_est_refusee', () => {
  expect(refus('')).toEqual([0, 'aucune note']);
  expect(refus('   ')).toEqual([0, 'aucune note']);
  expect(refus('C & ')).toEqual([2, 'mesure vide']);
  expect(refus(' & C')).toEqual([1, 'mesure vide']);
  expect(refus('C & D & E')).toEqual([6, 'plus de deux voix']);
});

it('un_caractere_hors_de_la_notation_est_refuse_a_sa_place', () => {
  expect(refus('C D H')).toEqual([4, 'caractère inattendu « H »']);
  expect(refus('C (D')).toEqual([2, 'caractère inattendu « ( »']);
  expect(refus('C \u{1F3B5}')).toEqual([2, 'caractère inattendu « \u{1F3B5} »']);
  expect(refus('C ^')).toEqual([2, 'altération sans note']);
  expect(refus('^z')).toEqual([0, 'altération sans note']);
  expect(refus('^^C')).toEqual([0, 'altération sans note']);
  expect(refus("C,'")).toEqual([2, "caractère inattendu « ' »"]);
  expect(refus('c,')).toEqual([1, 'caractère inattendu « , »']);
  expect(refus("C'")).toEqual([1, "caractère inattendu « ' »"]);
  expect(refus('C,,,,')).toEqual([0, 'note hors de la portée']);
  expect(refus("c''''")).toEqual([0, 'note hors de la portée']);
  expect(voix("C,,, c'''")).toEqual([[[noire('c', 1), noire('c', 8)]]]);
});

it('les_retours_a_la_ligne_et_les_tabulations_sont_des_espaces', () => {
  expect(voix('C\n\tD')).toEqual([[[noire('c', 4), noire('d', 4)]]]);
});

it('une_panne_qui_n_est_pas_un_refus_n_est_pas_rendue_comme_un_refus', () => {
  expect(() => lireLesVoix(undefined as unknown as string)).toThrow(TypeError);
});
