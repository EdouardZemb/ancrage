/*
 * Le tirage d'une carte (lot MU2) : l'étendue écrite et ses refus, le nom à toucher et celui que dit
 * l'armure, la note suivante avec un hasard fixé, et le bilan d'une série.
 */
import { expect, test } from 'vitest';
import type { NoteEcrite } from './notation.js';
import {
  alterationDite,
  bilanDeSerie,
  cleDeNote,
  extraitDeLaNote,
  lireTirage,
  noteEnTexte,
  noteSuivante,
  type Tirage,
  VITESSE_MAXIMUM,
  vitessesRetenues,
} from './tirage.js';

const ECRIT: Tirage = { portee: 'sol', de: 'C', a: 'g', secondes: 60, seuil: 30 };

function lu(tirage: Tirage) {
  const lecture = lireTirage(tirage);
  if (!lecture.ok) throw new Error(lecture.fautes.join(' ; '));
  return lecture.tirage;
}

const fautes = (tirage: unknown): string[] => {
  const lecture = lireTirage(tirage as Tirage);
  return lecture.ok ? [] : lecture.fautes;
};

test('l’étendue est la suite des degrés, de la note basse à la note haute', () => {
  const tirage = lu(ECRIT);
  expect(tirage.degres.map(cleDeNote)).toEqual([
    'c4',
    'd4',
    'e4',
    'f4',
    'g4',
    'a4',
    'b4',
    'c5',
    'd5',
    'e5',
    'f5',
    'g5',
  ]);
  expect(tirage).toMatchObject({ cle: 'sol', armure: 0, secondes: 60, seuil: 30 });
});

test('l’armure se lit comme celle d’un extrait', () => {
  expect(lu({ ...ECRIT, armure: '2#' }).armure).toBe(2);
  expect(lu({ ...ECRIT, armure: '3b' }).armure).toBe(-3);
  expect(fautes({ ...ECRIT, armure: '8#' })).toEqual([
    '« armure » : attendu de « 1# » à « 7# » ou de « 1b » à « 7b »',
  ]);
});

test('une étendue de cinq degrés passe, de quatre est refusée', () => {
  expect(lu({ ...ECRIT, de: 'C', a: 'G' }).degres).toHaveLength(5);
  expect(fautes({ ...ECRIT, de: 'C', a: 'F' })).toEqual(['l’étendue a moins de cinq degrés']);
});

test('la note basse est plus basse que la note haute', () => {
  expect(fautes({ ...ECRIT, de: 'g', a: 'C' })).toEqual(['« de » n’est pas plus basse que « a »']);
  expect(fautes({ ...ECRIT, de: 'C', a: 'C' })).toEqual(['« de » n’est pas plus basse que « a »']);
});

test.each([
  ['une altération', '^C'],
  ['une durée', 'C2'],
  ['deux notes', 'CD'],
  ['un accord', '[CE]'],
  ['un silence', 'z'],
  ['une barre', 'C|D'],
  ['une seconde voix', 'C&D'],
  ['rien', ''],
  ['un signe inconnu', '?'],
  ['une octave hors de la notation', 'C,,,,'],
  ['un blanc', 'C '],
])('« de » refuse %s', (_, ecrit) => {
  expect(fautes({ ...ECRIT, de: ecrit })).toEqual([
    '« de » : une seule note, sans altération ni durée',
  ]);
});

test('« a » se contrôle comme « de », et les deux fautes se disent', () => {
  expect(fautes({ ...ECRIT, de: '^C', a: 'g2' })).toEqual([
    '« de » : une seule note, sans altération ni durée',
    '« a » : une seule note, sans altération ni durée',
  ]);
});

test('ce qui n’est pas un texte est refusé sans lever', () => {
  // Une liste d'une note s'écrirait comme elle : le motif seul la laisserait passer.
  expect(fautes({ ...ECRIT, de: ['C'] })).toEqual([
    '« de » : une seule note, sans altération ni durée',
  ]);
  expect(fautes({ ...ECRIT, de: 4 })).toEqual([
    '« de » : une seule note, sans altération ni durée',
  ]);
  expect(fautes({ ...ECRIT, a: undefined })).toEqual([
    '« a » : une seule note, sans altération ni durée',
  ]);
  expect(fautes({ ...ECRIT, armure: ['1#'] })).toEqual([
    '« armure » : attendu de « 1# » à « 7# » ou de « 1b » à « 7b »',
  ]);
  expect(fautes({ ...ECRIT, armure: 2 })).toEqual([
    '« armure » : attendu de « 1# » à « 7# » ou de « 1b » à « 7b »',
  ]);
});

test.each([
  ['sol', 'D,', "g'", true],
  ['sol', 'C,', "g'", false],
  ['sol', 'D,', "a'", false],
  ['sol-8', 'D,', "g'", true],
  ['sol-8', 'C,', "g'", false],
  ['sol-8', 'D,', "a'", false],
  ['fa', 'F,,,', 'B', true],
  ['fa', 'E,,,', 'B', false],
  ['fa', 'F,,,', 'c', false],
] as const)(
  'portée %s, de %s à %s : quatre lignes supplémentaires au plus',
  (portee, de, a, admis) => {
    expect(fautes({ ...ECRIT, portee, de, a })).toEqual(
      admis ? [] : ['l’étendue dépasse quatre lignes supplémentaires'],
    );
  },
);

test('une portée inconnue ne dit que sa faute, même avec une étendue lointaine', () => {
  expect(fautes({ ...ECRIT, portee: 'ut', de: 'C,,,', a: 'c' })).toEqual([
    '« portee » : attendu « sol », « sol-8 » ou « fa »',
  ]);
});

test('la portée du piano et une portée inconnue sont refusées', () => {
  expect(fautes({ ...ECRIT, portee: 'piano' })).toEqual([
    '« portee » : attendu « sol », « sol-8 » ou « fa »',
  ]);
  expect(fautes({ ...ECRIT, portee: 'ut' })).toEqual([
    '« portee » : attendu « sol », « sol-8 » ou « fa »',
  ]);
});

test.each([
  [30, true],
  [29, false],
  [120, true],
  [121, false],
  [45.5, false],
  ['60', false],
])('une durée de %s secondes', (secondes, admis) => {
  expect(fautes({ ...ECRIT, secondes })).toEqual(
    admis ? [] : ['« secondes » : un entier de 30 à 120'],
  );
});

test.each([
  [5, true],
  [4, false],
  [120, true],
  [121, false],
  [30.5, false],
  [undefined, false],
])('un seuil de %s notes par minute', (seuil, admis) => {
  expect(fautes({ ...ECRIT, seuil })).toEqual(admis ? [] : ['« seuil » : un entier de 5 à 120']);
});

test('l’armure dit l’altération d’un nom, dans l’ordre des dièses et des bémols', () => {
  expect(alterationDite('f', 0)).toBe(0);
  expect(alterationDite('f', 1)).toBe(1);
  expect(alterationDite('c', 1)).toBe(0);
  expect(alterationDite('c', 2)).toBe(1);
  expect((['f', 'c', 'g', 'd', 'a', 'e', 'b'] as const).map((x) => alterationDite(x, 7))).toEqual([
    1, 1, 1, 1, 1, 1, 1,
  ]);
  expect((['f', 'c', 'g', 'd', 'a', 'e', 'b'] as const).map((x) => alterationDite(x, 3))).toEqual([
    1, 1, 1, 0, 0, 0, 0,
  ]);
  expect(alterationDite('b', -1)).toBe(-1);
  expect(alterationDite('e', -1)).toBe(0);
  expect((['b', 'e', 'a', 'd', 'g', 'c', 'f'] as const).map((x) => alterationDite(x, -3))).toEqual([
    -1, -1, -1, 0, 0, 0, 0,
  ]);
  expect((['b', 'e', 'a', 'd', 'g', 'c', 'f'] as const).map((x) => alterationDite(x, -7))).toEqual([
    -1, -1, -1, -1, -1, -1, -1,
  ]);
});

// Écrits ici, pas lus au chargement : un appel hors d'un test rendrait statiques les mutants du tirage.
const DEGRES: NoteEcrite[] = (['c', 'd', 'e', 'f', 'g'] as const).map((lettre) => ({
  lettre,
  octave: 4,
}));

test('sans note d’avant, le hasard parcourt toute l’étendue, à parts égales', () => {
  const tirees = [0, 0.19, 0.2, 0.39, 0.4, 0.6, 0.8, 0.999].map((x) =>
    cleDeNote(noteSuivante(DEGRES, undefined, new Set(), () => x)),
  );
  expect(tirees).toEqual(['c4', 'c4', 'd4', 'd4', 'e4', 'f4', 'g4', 'g4']);
});

test('la note d’avant ne revient pas', () => {
  const tirees = [0, 0.24, 0.25, 0.5, 0.75, 0.999].map((x) =>
    cleDeNote(noteSuivante(DEGRES, DEGRES[1], new Set(), () => x)),
  );
  expect(tirees).toEqual(['c4', 'c4', 'e4', 'f4', 'g4', 'g4']);
});

test('une note manquée pèse trois fois', () => {
  // Sans ré : do 1, mi 3, fa 1, sol 1, soit six parts.
  const tirees = [0, 0.16, 0.17, 0.66, 0.67, 0.83, 0.84, 0.999].map((x) =>
    cleDeNote(noteSuivante(DEGRES, DEGRES[1], new Set(['e4']), () => x)),
  );
  expect(tirees).toEqual(['c4', 'c4', 'e4', 'e4', 'f4', 'f4', 'g4', 'g4']);
});

test('une note manquée qui vient de sortir ne revient pas non plus', () => {
  const tirees = [0, 0.5, 0.999].map((x) =>
    cleDeNote(noteSuivante(DEGRES, DEGRES[2], new Set(['e4']), () => x)),
  );
  expect(tirees).toEqual(['c4', 'f4', 'g4']);
});

test('un hasard qui rend un, par défaut de l’outil, tire encore la dernière note', () => {
  expect(cleDeNote(noteSuivante(DEGRES, undefined, new Set(), () => 1))).toBe('g4');
});

test('mille notes tirées, jamais deux fois la même de suite, et toute l’étendue sort', () => {
  let graine = 7;
  const hasard = () => {
    graine = (graine * 16807) % 2147483647;
    return graine / 2147483647;
  };
  let avant: NoteEcrite | undefined;
  const vues = new Set<string>();
  for (let i = 0; i < 1000; i++) {
    const note = noteSuivante(DEGRES, avant, new Set(['c4']), hasard);
    expect(cleDeNote(note)).not.toBe(avant === undefined ? '' : cleDeNote(avant));
    vues.add(cleDeNote(note));
    avant = note;
  }
  expect([...vues].sort()).toEqual(['c4', 'd4', 'e4', 'f4', 'g4']);
});

test('la vitesse est le nombre de justes ramené à la minute', () => {
  expect(bilanDeSerie({ justes: 30, repondues: 30, secondes: 60, seuil: 30 })).toEqual({
    vitesse: 30,
    taux: 1,
    juste: true,
  });
  expect(bilanDeSerie({ justes: 20, repondues: 20, secondes: 30, seuil: 30 })).toEqual({
    vitesse: 40,
    taux: 1,
    juste: true,
  });
  expect(bilanDeSerie({ justes: 30, repondues: 30, secondes: 120, seuil: 30 })).toEqual({
    vitesse: 15,
    taux: 1,
    juste: false,
  });
});

test('la vitesse s’arrondit au plus proche avant d’être comparée au seuil', () => {
  // 59 justes en 120 secondes : 29,5, arrondi à 30.
  expect(bilanDeSerie({ justes: 59, repondues: 59, secondes: 120, seuil: 30 })).toMatchObject({
    vitesse: 30,
    juste: true,
  });
  // 58 justes en 120 secondes : 29.
  expect(bilanDeSerie({ justes: 58, repondues: 58, secondes: 120, seuil: 30 })).toMatchObject({
    vitesse: 29,
    juste: false,
  });
});

test('le taux de justes porte sur les notes répondues, et 90 % suffisent', () => {
  expect(bilanDeSerie({ justes: 36, repondues: 40, secondes: 60, seuil: 30 })).toEqual({
    vitesse: 36,
    taux: 0.9,
    juste: true,
  });
  expect(bilanDeSerie({ justes: 35, repondues: 40, secondes: 60, seuil: 30 })).toEqual({
    vitesse: 35,
    taux: 0.875,
    juste: false,
  });
});

test('une série sans réponse est manquée, sans division par zéro', () => {
  expect(bilanDeSerie({ justes: 0, repondues: 0, secondes: 60, seuil: 5 })).toEqual({
    vitesse: 0,
    taux: 0,
    juste: false,
  });
});

test('la vitesse est bornée à ce que le journal admet', () => {
  expect(VITESSE_MAXIMUM).toBe(240);
  expect(bilanDeSerie({ justes: 120, repondues: 120, secondes: 30, seuil: 30 }).vitesse).toBe(240);
  expect(bilanDeSerie({ justes: 121, repondues: 121, secondes: 30, seuil: 30 }).vitesse).toBe(240);
  expect(bilanDeSerie({ justes: 119, repondues: 119, secondes: 30, seuil: 30 }).vitesse).toBe(238);
});

test('une_note_s_ecrit_dans_la_notation_courte_et_se_relit', () => {
  expect(noteEnTexte({ lettre: 'c', octave: 4 })).toBe('C');
  expect(noteEnTexte({ lettre: 'b', octave: 4 })).toBe('B');
  expect(noteEnTexte({ lettre: 'c', octave: 5 })).toBe('c');
  expect(noteEnTexte({ lettre: 'g', octave: 6 })).toBe("g'");
  expect(noteEnTexte({ lettre: 'd', octave: 7 })).toBe("d''");
  expect(noteEnTexte({ lettre: 'f', octave: 3 })).toBe('F,');
  expect(noteEnTexte({ lettre: 'f', octave: 1 })).toBe('F,,,');
  // Toute note d'une étendue admise se relit telle quelle.
  for (const ecrit of [ECRIT, { ...ECRIT, portee: 'fa', de: 'F,,,', a: 'B' } as Tirage]) {
    const lu = lireTirage(ecrit);
    if (!lu.ok) throw new Error('fixture');
    for (const note of lu.tirage.degres) {
      const relu = lireTirage({ ...ecrit, de: noteEnTexte(note), a: ecrit.a });
      expect(relu.ok ? relu.tirage.degres[0] : note).toEqual(note);
    }
  }
});

test('la_portee_d_une_note_garde_la_cle_et_l_armure_du_tirage', () => {
  const note: NoteEcrite = { lettre: 'e', octave: 4 };
  // Sans armure écrite, la clé n'y est pas.
  expect(extraitDeLaNote(ECRIT, note)).toStrictEqual({ portee: 'sol', notes: 'E' });
  expect(extraitDeLaNote({ ...ECRIT, portee: 'fa', armure: '2b' }, note)).toEqual({
    portee: 'fa',
    armure: '2b',
    notes: 'E',
  });
});

test('la_derniere_vitesse_et_la_meilleure_se_lisent_dans_l_ordre', () => {
  expect(vitessesRetenues([])).toBeUndefined();
  expect(vitessesRetenues([12])).toEqual({ derniere: 12, meilleure: 12 });
  expect(vitessesRetenues([12, 40, 31])).toEqual({ derniere: 31, meilleure: 40 });
  expect(vitessesRetenues([0, 0])).toEqual({ derniere: 0, meilleure: 0 });
});
