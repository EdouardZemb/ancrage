import { expect, it } from 'vitest';
import {
  formeDuMot,
  motADire,
  motsADire,
  motsDe,
  passageAutour,
  passagesDe,
  type TableDesMots,
} from './mots.js';

const mots = (texte: string) => motsDe(texte).map(({ mot }) => mot);

it('un mot garde son apostrophe et son trait d’union, et sa place', () => {
  expect(motsDe('I’m well-known, ok?')).toEqual([
    { mot: 'I’m', debut: 0, fin: 3 },
    { mot: 'well-known', debut: 4, fin: 14 },
    { mot: 'ok', debut: 16, fin: 18 },
  ]);
  expect(mots("Geht's")).toEqual(["Geht's"]);
  // Un accent écrit à part reste dans son mot, où qu'il soit.
  expect(mots('scho\u0308n pate\u0301 e\u0301')).toEqual(['scho\u0308n', 'pate\u0301', 'e\u0301']);
});

it('une terminaison, un mot à trou, un nombre ne sont pas des mots', () => {
  expect(mots('-st, wohn___ und ___en 30 2nd Haus- um8')).toEqual(['und']);
  expect(mots('’tis _a')).toEqual([]);
});

it('la casse, l’apostrophe et le ß ne comptent pas', () => {
  expect(formeDuMot('Größe')).toBe('grösse');
  expect(formeDuMot('DON’T’VE')).toBe("don't've");
  expect(formeDuMot('scho\u0308n')).toBe('schön');
});

it('un passage s’arrête aux signes qui le bornent', () => {
  const texte = 'On dit « der Topf » (le pot). Fin';
  expect(passagesDe(texte)).toEqual(['On dit ', ' der Topf ', ' ', 'le pot', '', ' Fin']);
  expect(passageAutour(texte, texte.indexOf('Topf'))).toBe(' der Topf ');
  expect(passageAutour(texte, 0)).toBe('On dit ');
  expect(passageAutour(texte, texte.length - 1)).toBe(' Fin');
});

const TABLE: TableDesMots = new Map([
  ['der', { ambigu: false }],
  ['topf', { ambigu: false }],
  ['lampe', { ambigu: true }],
  ['plan', { ambigu: true }],
]);
const dits = (texte: string) => motsADire(texte, TABLE).map(({ mot }) => mot);

it('un mot de la table se dit, sous ses deux bords, et un autre non', () => {
  expect(motADire('Der Topf!', 0, TABLE)).toEqual({ mot: 'Der', debut: 0, fin: 3 });
  expect(motADire('Der Topf!', 3, TABLE)?.mot).toBe('Der');
  expect(motADire('Der Topf!', 4, TABLE)?.mot).toBe('Topf');
  expect(motADire('Der Topf!', 9, TABLE)).toBeUndefined();
  expect(motADire('le pot', 1, TABLE)).toBeUndefined();
  expect(motADire('Der — Topf', 5, TABLE)).toBeUndefined();
  expect(motADire('', 0, TABLE)).toBeUndefined();
});

it('un mot des deux langues ne se dit que dans un passage de la langue apprise', () => {
  expect(dits('lampe')).toEqual([]);
  expect(dits('lampe plan')).toEqual([]);
  expect(dits('der Lampe')).toEqual(['der', 'Lampe']);
  expect(dits('la lampe du salon, der')).toEqual(['der']);
  // Trois mots sur cinq suffisent, un de moins non.
  expect(dits('der Plan Topf xa xb')).toEqual(['der', 'Plan', 'Topf']);
  expect(dits('der Plan xa xb')).toEqual(['der']);
  // Le voisin d'un autre passage ne compte pas.
  expect(dits('der Topf : lampe')).toEqual(['der', 'Topf']);
});
