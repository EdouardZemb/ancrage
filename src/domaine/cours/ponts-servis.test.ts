import { expect, it } from 'vitest';
import { pontsServisDeTest } from './ponts-servis.fixture.js';
import { lirePonts } from './ponts-servis.js';

it('lire_les_ponts_rend_ceux_du_serveur_tels_quels', () => {
  const ponts = pontsServisDeTest();
  expect(lirePonts(JSON.parse(JSON.stringify(ponts)))).toEqual(ponts);
});

it('lire_les_ponts_ignore_ce_qui_n_a_pas_la_forme', () => {
  const [pont, autre] = pontsServisDeTest();
  const casses = [
    { ...pont, points: [] },
    { ...pont, notions: [pont.notions[0]] },
    { ...pont, notions: [pont.notions[0], { cours: pont.notions[1].cours }] },
    null,
  ];
  expect(lirePonts([...casses, autre])).toEqual([autre]);
  for (const lu of [undefined, null, 'x', { 0: pont }]) expect(lirePonts(lu)).toEqual([]);
});
