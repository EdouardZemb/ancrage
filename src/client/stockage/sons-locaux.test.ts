import { afterEach, expect, it } from 'vitest';
import { fermerLesBasesDeTest, ouvrirBaseDeTest } from './base-locale.fixture.js';
import { type BaseLocale, cleDUnSon, reserverA, viderSaufLesFiles } from './base-locale.js';
import { oublierCours } from './cours-local.js';
import { ALICE, AUTRE_COURS_DE_TEST, BERTHE, COURS_DE_TEST } from './evenements.fixture.js';
import { sonsGardes } from './sons-locaux.js';

/* Les sons d'un cours de langue gardés sur l'appareil (LG3-D7). Données inventées. */

afterEach(fermerLesBasesDeTest);

const SON = Uint8Array.of(1, 2, 3);
const de = (base: BaseLocale, personne = ALICE, cours = COURS_DE_TEST) =>
  sonsGardes(async () => base, personne, cours);

it('une_table_neuve_oublie_les_paquets_qu_elle_ne_nomme_plus', async () => {
  const gardes = de(await ouvrirBaseDeTest());
  await gardes.garderUnPaquet('a', SON);
  await gardes.garderUnPaquet('b', SON);
  await gardes.garderUneCarte('c1', 'der Topf', SON);
  await gardes.garderLaTable({ paquets: [] }, ['b']);

  expect(await gardes.lireLaTable()).toEqual({ paquets: [] });
  expect(await gardes.lireUnPaquet('a')).toBeUndefined();
  expect(await gardes.lireUnPaquet('b')).toEqual(SON);
  expect(await gardes.lireUneCarte('c1', 'der Topf')).toEqual(SON);
});

it('un_texte_corrige_ne_rejoue_pas_l_ancien_son', async () => {
  const gardes = de(await ouvrirBaseDeTest());
  await gardes.garderUneCarte('c1', 'der Topf', SON);
  expect(await gardes.lireUneCarte('c1', 'der Kochtopf')).toBeUndefined();
  expect(await gardes.lireUneCarte('c2', 'der Topf')).toBeUndefined();
});

it('seuls_les_sons_des_cartes_du_jour_restent', async () => {
  const gardes = de(await ouvrirBaseDeTest());
  await gardes.garderUneCarte('c1', 'eins', SON);
  await gardes.garderUneCarte('c2', 'zwei', SON);
  await gardes.garderUnPaquet('a', SON);
  await gardes.neGarderQueLesCartes(new Set(['c2']));
  expect(await gardes.lireUneCarte('c1', 'eins')).toBeUndefined();
  expect(await gardes.lireUneCarte('c2', 'zwei')).toEqual(SON);
  expect(await gardes.lireUnPaquet('a')).toEqual(SON);
});

it('les_sons_partent_avec_le_cours_la_deconnexion_et_la_personne', async () => {
  const base = await ouvrirBaseDeTest();
  await de(base).garderUnPaquet('a', SON);
  await de(base, ALICE, AUTRE_COURS_DE_TEST).garderUnPaquet('a', SON);
  await de(base, BERTHE).garderUnPaquet('a', SON);

  await oublierCours(base, ALICE, COURS_DE_TEST);
  expect(await base.getAllKeys('etat')).toEqual(
    [
      cleDUnSon(ALICE, AUTRE_COURS_DE_TEST, 'paquet/a'),
      cleDUnSon(BERTHE, COURS_DE_TEST, 'paquet/a'),
    ].toSorted(),
  );
  await reserverA(base, BERTHE);
  expect(await base.getAllKeys('etat')).toEqual([cleDUnSon(BERTHE, COURS_DE_TEST, 'paquet/a')]);
  await viderSaufLesFiles(base);
  expect(await base.getAllKeys('etat')).toEqual([]);
});
