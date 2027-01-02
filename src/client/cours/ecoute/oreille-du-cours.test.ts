import { expect, it, vi } from 'vitest';
import type { UniteDeCarte } from '../../../domaine/cartes/unites.js';
import { gestesDeLOreille, lireLaTable, type SourcesDesSons } from './oreille-du-cours.js';

/* Ce que l'oreille garde et redemande (LG3-D6, LG3-D7). Données inventées. */

const SERVIE = {
  paquets: [
    {
      nom: 'aa',
      mots: [
        ['topf', 3, false],
        ['lampe', 2, true],
      ],
    },
    { nom: 'bb', mots: [['löffel', 4, false]] },
  ],
};
const SON = Uint8Array.of(7);
const TOPF = { id: 'c1', carte: 'c1', sens: 'direct', question: 'der Topf', reponse: 'la marmite' };
const UNITE = TOPF as UniteDeCarte;
const INVERSE = {
  ...TOPF,
  id: 'c1:inverse',
  sens: 'inverse',
  question: 'la marmite',
  reponse: 'der Topf',
} as UniteDeCarte;

/** Un appareil qui garde en mémoire, ou, plein, n'écrit rien. */
function oreilleDeTest(options: { plein?: boolean; serveur?: Partial<SourcesDesSons> } = {}) {
  const rangs = new Map<string, unknown>();
  const ranger = async (cle: string, valeur: unknown) => {
    if (options.plein) throw new Error('espace plein');
    rangs.set(cle, valeur);
  };
  const lire = async (cle: string) => rangs.get(cle) as Uint8Array | undefined;
  const serveur = {
    mots: vi.fn(async (): Promise<unknown> => SERVIE),
    paquet: vi.fn(async (): Promise<Uint8Array | undefined> => SON),
    son: vi.fn(async (): Promise<Uint8Array | undefined> => SON),
    ...options.serveur,
  };
  const neGarderQueLesCartes = vi.fn(async () => {});
  const ouvrir = () =>
    gestesDeLOreille(
      {
        lireLaTable: () => lire('table'),
        garderLaTable: (table) => ranger('table', table),
        lireUnPaquet: lire,
        garderUnPaquet: ranger,
        lireUneCarte: (nom, texte) => lire(nom + texte),
        garderUneCarte: (nom, texte, son) => ranger(nom + texte, son),
        neGarderQueLesCartes,
      },
      serveur,
    );
  return { ouvrir, serveur, rangs, neGarderQueLesCartes };
}

it('la_table_donne_la_place_de_chaque_son_dans_son_paquet', () => {
  const lue = lireLaTable(SERVIE);
  expect(lue?.paquets).toEqual(['aa', 'bb']);
  expect(lue?.table.get('lampe')).toEqual({ ambigu: true, paquet: 'aa', debut: 3, fin: 5 });
  expect(lue?.table.get('löffel')).toEqual({ ambigu: false, paquet: 'bb', debut: 0, fin: 4 });
});

it('une_table_d_une_autre_forme_laisse_le_cours_muet', () => {
  const autres = [undefined, null, {}, { paquets: [{ nom: 1, mots: [] }] }];
  for (const autre of [...autres, { paquets: [{ nom: 'a', mots: [['x', 'y']] }] }]) {
    expect(lireLaTable(autre)).toBeUndefined();
  }
});

it('un_son_se_demande_une_fois_puis_se_lit_sur_l_appareil', async () => {
  const { ouvrir, serveur } = oreilleDeTest();
  const oreille = ouvrir();
  expect(await Promise.all([oreille.paquet('aa'), oreille.paquet('aa')])).toEqual([SON, SON]);
  expect(await ouvrir().paquet('aa')).toEqual(SON);
  expect(serveur.paquet).toHaveBeenCalledOnce();
});

it('les_deux_sens_d_une_carte_disent_le_meme_son', async () => {
  const { ouvrir, serveur } = oreilleDeTest();
  await ouvrir().sonDe(INVERSE);
  expect(serveur.son).toHaveBeenCalledWith('c1:inverse', 'reponse');
  expect(await ouvrir().sonDe(UNITE)).toEqual(SON);
  expect(serveur.son).toHaveBeenCalledOnce();
});

it('sans_reseau_le_son_manque_et_se_redemande_ensuite', async () => {
  const son = vi.fn(async (): Promise<Uint8Array | undefined> => SON);
  son.mockRejectedValueOnce(new Error('réseau'));
  const oreille = oreilleDeTest({ serveur: { son } }).ouvrir();
  expect(await oreille.sonDe(UNITE)).toBeUndefined();
  expect(await oreille.sonDe(UNITE)).toEqual(SON);
});

it('un_appareil_plein_fait_entendre_quand_meme', async () => {
  const oreille = oreilleDeTest({ plein: true }).ouvrir();
  expect(await oreille.paquet('aa')).toEqual(SON);
  const tables = vi.fn();
  expect((await oreille.chargerLaTable(tables))?.paquets).toEqual(['aa', 'bb']);
});

it('la_table_gardee_sert_sans_reseau_et_une_table_neuve_la_remplace', async () => {
  const mots = vi.fn(async (): Promise<unknown> => SERVIE);
  const { ouvrir, rangs } = oreilleDeTest({ serveur: { mots } });
  const vues: number[] = [];
  const charger = () => ouvrir().chargerLaTable(({ table }) => vues.push(table.size));
  await charger();
  await charger();
  mots.mockRejectedValueOnce(new Error('réseau'));
  await charger();
  mots.mockResolvedValueOnce({ paquets: [] });
  await charger();
  expect(vues).toEqual([3, 3, 3, 3, 0]);
  expect(rangs.get('table')).toEqual({ paquets: [] });
});

it('un_serveur_sans_table_ne_donne_rien', async () => {
  const surTable = vi.fn();
  const { ouvrir } = oreilleDeTest({ serveur: { mots: async () => undefined } });
  expect(await ouvrir().chargerLaTable(surTable)).toBeUndefined();
  expect(surTable).not.toHaveBeenCalled();
});

it('les_cartes_se_chargent_d_avance_tant_qu_on_le_demande', async () => {
  const { ouvrir, serveur, neGarderQueLesCartes } = oreilleDeTest();
  const autre = { ...UNITE, id: 'c2', carte: 'c2' };
  let encore = true;
  await ouvrir().chargerDAvance([UNITE, autre], () => {
    const reponse = encore;
    encore = false;
    return reponse;
  });
  expect(neGarderQueLesCartes).toHaveBeenCalledWith(new Set(['c1', 'c2']));
  expect(serveur.son).toHaveBeenCalledOnce();
});
