import { afterEach, expect, it } from 'vitest';
import { pontsServisDeTest } from '../../domaine/cours/ponts-servis.fixture.js';
import { fermerLesBasesDeTest, ouvrirBaseDeTest } from './base-locale.fixture.js';
import { cleDesPonts } from './base-locale.js';
import { oublierCours } from './cours-local.js';
import { ALICE, BERTHE } from './evenements.fixture.js';
import { garderLesPonts, pontsLocaux, reporterLePont, reportsDesPonts } from './ponts-locaux.js';

/* Les ponts sur l'appareil (P2-D10). Données inventées. */

afterEach(fermerLesBasesDeTest);

it('les_ponts_sont_a_leur_personne_et_la_derniere_liste_remplace', async () => {
  const base = await ouvrirBaseDeTest();
  const ponts = pontsServisDeTest();
  expect(await pontsLocaux(base, ALICE)).toEqual([]);

  await garderLesPonts(base, ALICE, ponts);
  expect(await pontsLocaux(base, ALICE)).toEqual(ponts);
  expect(await pontsLocaux(base, BERTHE)).toEqual([]);

  await garderLesPonts(base, ALICE, ponts.slice(1));
  expect(await pontsLocaux(base, ALICE)).toEqual(ponts.slice(1));
});

it('oublier_un_cours_emporte_les_ponts_qui_le_touchent_et_eux_seuls', async () => {
  const base = await ouvrirBaseDeTest();
  const ponts = pontsServisDeTest();
  for (const personne of [ALICE, BERTHE]) await garderLesPonts(base, personne, ponts);

  // « B » est le second cours du premier pont, « C » le premier du second.
  await oublierCours(base, ALICE, 'B');
  expect(await pontsLocaux(base, ALICE)).toEqual(ponts.slice(1));
  await oublierCours(base, ALICE, 'C');
  expect(await pontsLocaux(base, ALICE)).toEqual([]);
  expect(await pontsLocaux(base, BERTHE)).toEqual(ponts);
});

it('chaque_report_se_compte_et_une_nouvelle_liste_ne_l_efface_pas', async () => {
  const base = await ouvrirBaseDeTest();
  expect(await reportsDesPonts(base, ALICE)).toEqual(new Map());

  await reporterLePont(base, ALICE, 'p1');
  await Promise.all([reporterLePont(base, ALICE, 'p1'), reporterLePont(base, ALICE, 'p2')]);
  await garderLesPonts(base, ALICE, []);

  expect(Object.fromEntries(await reportsDesPonts(base, ALICE))).toEqual({ p1: 2, p2: 1 });
  expect(await reportsDesPonts(base, BERTHE)).toEqual(new Map());
});

it('des_reports_illisibles_valent_zero', async () => {
  const base = await ouvrirBaseDeTest();
  const cle = cleDesPonts(ALICE, 'reports');
  for (const valeur of [null, 'x', { p1: 'deux' }]) {
    await base.put('etat', { cle, valeur });
    expect(await reportsDesPonts(base, ALICE)).toEqual(new Map());
  }
});
