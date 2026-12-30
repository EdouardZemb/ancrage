import { expect, it } from 'vitest';
import type { SegmentDeTexte } from '../contenu/modele.js';
import { silence } from './montage.js';
import { ENTRE_REPLIQUES_S, estUnDialogue, repliquesDuTexte, sonDuTexte } from './repliques.js';

const jeton = (forme: string): SegmentDeTexte => ({
  jeton: { id: 'j1', forme, sens: 'la casserole' },
});

it('un dialogue se dit réplique par réplique, sans ses tirets ni les sens', () => {
  const segments = [
    { texte: '— Wo ist der ' },
    jeton('Topf'),
    { texte: '? — Hier! — Danke, ' },
    jeton('Koch'),
  ];
  expect(estUnDialogue(segments)).toBe(true);
  expect(repliquesDuTexte({ segments })).toEqual(['Wo ist der Topf?', 'Hier!', 'Danke, Koch']);
});

it('un tiret au milieu d’une phrase n’ouvre pas de réplique hors d’un dialogue', () => {
  const segments = [{ texte: 'Der Topf — er ist gross — steht hier.' }];
  expect(estUnDialogue(segments)).toBe(false);
  expect(repliquesDuTexte({ segments })).toEqual(['Der Topf — er ist gross — steht hier.']);
});

it('un texte vide ou qui commence par un terme n’est pas un dialogue', () => {
  expect(estUnDialogue([])).toBe(false);
  expect(estUnDialogue([jeton('— Topf')])).toBe(false);
  expect(estUnDialogue([{ texte: '—Topf' }])).toBe(false);
});

it('le son d’un texte met un silence devant chaque réplique', () => {
  const pause = [...silence(ENTRE_REPLIQUES_S)];
  expect(pause.length / 4000).toBeCloseTo(0.6);
  const son = sonDuTexte([new Uint8Array([1, 2]), new Uint8Array([3])]);
  expect([...son]).toEqual([...pause, 1, 2, ...pause, 3]);
});
