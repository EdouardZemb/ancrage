import { expect, it } from 'vitest';
import { dureeDeCarte, monter, silence } from './montage.js';

/** Un son factice de `trames` trames. */
const son = (trames: number, octet: number) => new Uint8Array(trames * 96).fill(octet);

it('un_silence_est_une_suite_de_trames_vides', () => {
  const octets = silence(0.048);
  expect(octets).toHaveLength(192);
  for (const debut of [0, 96]) {
    expect([...octets.slice(debut, debut + 4)]).toEqual([0xff, 0xf3, 0x44, 0xc4]);
    expect(octets.slice(debut + 4, debut + 96).every((octet) => octet === 0)).toBe(true);
  }
});

it('un_silence_s_arrondit_a_la_trame', () => {
  expect(silence(0.03)).toHaveLength(96);
  expect(silence(0.04)).toHaveLength(192);
});

it('les_reperes_suivent_les_octets', () => {
  const cartes = [
    { question: son(50, 1), reponse: son(100, 2) },
    { question: son(25, 3), reponse: son(75, 4) },
  ];
  const { morceaux, reperes } = monter(cartes);

  // 0,96 s, puis 1,2 s de question, 4,992 s, 2,4 s de réponse et 3,984 s.
  expect(reperes[0].debut).toBe(0);
  expect(reperes[0].reponse).toBeCloseTo(7.152);
  expect(reperes[0].fin).toBeCloseTo(13.536);
  expect(reperes[1].debut).toBe(reperes[0].fin);
  expect(reperes[1].reponse).toBeCloseTo(13.536 + 0.96 + 0.6 + 4.992);

  // Au repère d'une réponse commence bien son premier octet, et la fin est celle du son.
  const tout = new Uint8Array(morceaux.flatMap((morceau) => [...morceau]));
  expect(tout[Math.round(reperes[0].reponse * 4000)]).toBe(2);
  expect(tout[Math.round(reperes[0].reponse * 4000) - 1]).toBe(0);
  expect(tout[Math.round(reperes[1].reponse * 4000)]).toBe(4);
  expect(tout.indexOf(1)).toBe(0.96 * 4000);
  expect(tout.length / 4000).toBeCloseTo(reperes[1].fin);
});

it('la_duree_d_une_carte_est_celle_de_son_montage', () => {
  const carte = { question: son(50, 1), reponse: son(100, 2) };
  expect(dureeDeCarte(carte)).toBeCloseTo(monter([carte]).reperes[0].fin);
});

it('le_theme_s_annonce_avant_la_question', () => {
  const carte = { theme: son(20, 5), question: son(50, 1), reponse: son(100, 2) };
  const { morceaux, reperes } = monter([carte]);
  const tout = morceaux.flatMap((morceau) => [...morceau]);
  // 0,96 s, 0,48 s de thème, 0,48 s de pause : la question commence à 1,92 s.
  expect(tout.indexOf(5)).toBe(0.96 * 4000);
  expect(tout.indexOf(1)).toBe(1.92 * 4000);
  expect(reperes[0].debut).toBe(0);
  expect(reperes[0].reponse).toBeCloseTo(1.92 + 1.2 + 4.992);
  expect(dureeDeCarte(carte)).toBeCloseTo(reperes[0].fin);
});

it('une_carte_a_dire_laisse_le_temps_de_repondre_et_d_etre_juge', () => {
  const carte = { question: son(50, 1), reponse: son(100, 2), aDire: true };
  const { morceaux, reperes } = monter([carte, { ...carte, aDire: false }]);
  const tout = morceaux.flatMap((morceau) => [...morceau]);
  // 0,96 s, 1,2 s de question : on parle à 2,16 s, et la réponse vient 8,016 s plus tard.
  expect(reperes[0].parole).toBeCloseTo(2.16);
  expect(reperes[0].reponse).toBeCloseTo(2.16 + 8.016);
  expect(tout.indexOf(2)).toBe(Math.round(reperes[0].reponse * 4000));
  expect(dureeDeCarte(carte)).toBeCloseTo(reperes[0].fin);
  expect(reperes[1]).not.toHaveProperty('parole');
  expect(reperes[1].reponse - reperes[1].debut).toBeCloseTo(7.152);
});
