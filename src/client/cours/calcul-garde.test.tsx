// @vitest-environment happy-dom
import { cleanup } from '@testing-library/preact';
import { afterEach, expect, it, vi } from 'vitest';
import { matinDuJour } from '../../domaine/seances/portion.js';
import { useCalculGarde } from './calcul-garde.js';
import { contexteDeTest, rendreDansLeCours, reponseDeTest } from './contexte-cours.fixture.js';
import { Apercu } from './onglets/Apercu.js';
import { Heute } from './onglets/Heute.js';
import { Progression } from './onglets/Progression.js';

/*
 * Ce qui se garde pour le cours ouvert (H2-D6) : un onglet quitté puis rouvert ne refait pas le calcul du
 * matin. Un espion compte le travail. Données factices, écrites à la main (invariant 7).
 */

vi.mock('../../domaine/seances/portion.js', async (importer) => {
  const reel = await importer<typeof import('../../domaine/seances/portion.js')>();
  return { ...reel, matinDuJour: vi.fn(reel.matinDuJour) };
});

afterEach(() => {
  cleanup();
  vi.mocked(matinDuJour).mockClear();
});

it('passer_de_heute_a_fortschritt_et_revenir_ne_refait_pas_le_matin', () => {
  const contexte = contexteDeTest({
    evenements: [reponseDeTest(1, 'c1000001', true, '2026-10-10')],
  });
  for (const onglet of [<Heute />, <Progression />, <Apercu />, <Heute />, <Progression />]) {
    rendreDansLeCours(onglet, contexte);
    cleanup();
  }
  expect(matinDuJour).toHaveBeenCalledTimes(1);
});

it('le_matin_se_refait_quand_le_journal_le_jour_ou_le_contenu_change', () => {
  const contexte = contexteDeTest();
  rendreDansLeCours(<Heute />, contexte);
  const { calculsGardes } = contexte;
  const autres = [
    { ...contexte, evenements: [...contexte.evenements] },
    { ...contexte, etats: new Map(contexte.etats) },
    { ...contexte, aujourdhui: '2026-12-01' },
    { ...contexteDuMemeCours(), calculsGardes },
  ];
  autres.forEach((autre, rang) => {
    cleanup();
    rendreDansLeCours(<Heute />, autre);
    expect(matinDuJour).toHaveBeenCalledTimes(rang + 2);
  });
});

/** Le même cours, préparé une autre fois : un contenu neuf. */
function contexteDuMemeCours() {
  return { ...contexteDeTest(), aujourdhui: '2026-12-01' };
}

it('un_calcul_garde_ne_se_refait_que_si_une_de_ses_valeurs_change', () => {
  const contexte = contexteDeTest();
  const calcul = vi.fn((a: number, b: number) => ({ somme: a + b }));
  const rendus: unknown[] = [];
  function Sonde({ a, b }: { a: number; b: number }) {
    rendus.push(useCalculGarde('somme', () => calcul(a, b), [a, b]));
    return null;
  }
  for (const [a, b] of [
    [1, 2],
    [1, 2],
    [1, 3],
    [4, 3],
  ]) {
    rendreDansLeCours(<Sonde a={a} b={b} />, contexte);
    cleanup();
  }
  expect(rendus).toEqual([{ somme: 3 }, { somme: 3 }, { somme: 4 }, { somme: 7 }]);
  expect(rendus[1]).toBe(rendus[0]);
  expect(calcul).toHaveBeenCalledTimes(3);
  // Un autre cours ouvert ne reçoit rien du premier.
  rendreDansLeCours(<Sonde a={4} b={3} />, contexteDeTest());
  expect(calcul).toHaveBeenCalledTimes(4);
});
