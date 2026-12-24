import { expect, it } from 'vitest';
import { indexerPourRecherche, rechercher } from './recherche.js';
import type { UniteDeCarte } from './unites.js';

/** Une unité directe de l'invention du test ; `inverse` en fait l'autre sens. */
function unite(
  id: string,
  question: string,
  reponse: string,
  plus: Partial<UniteDeCarte> = {},
): UniteDeCarte {
  return {
    id,
    carte: id,
    module: 'aaaaaaaa',
    numero: 1,
    type: 'w',
    sens: 'direct',
    question,
    reponse,
    ...plus,
  };
}

function ids(unites: UniteDeCarte[], saisie: string, limite = 30): string[] {
  return rechercher(indexerPourRecherche(unites), saisie, limite).unites.map(({ id }) => id);
}

it('cherche_dans_le_terme_ses_autres_ecritures_et_la_definition', () => {
  const unites = [
    unite('terme', 'Kelle', 'zum Schöpfen'),
    unite('autre', 'Sieb', 'zum Trennen', { autresTermes: ['Seiher', 'Durchschlag'] }),
    unite('definition', 'Topf', 'zum Kochen'),
  ];

  expect(ids(unites, 'kell')).toEqual(['terme']);
  expect(ids(unites, 'durchs')).toEqual(['autre']);
  expect(ids(unites, 'koch')).toEqual(['definition']);
  expect(ids(unites, 'gabel')).toEqual([]);
});

it('une_carte_ne_sort_qu_une_fois_et_jamais_par_son_inverse', () => {
  const unites = [
    unite('a', 'Kelle', 'eine Kelle', { autresTermes: ['Schöpfkelle'] }),
    unite('a:inverse', 'eine Kelle', 'Kelle', { sens: 'inverse' }),
  ];

  expect(ids(unites, 'kelle')).toEqual(['a']);
});

it('ni_les_majuscules_ni_les_accents_ni_les_tremas_ne_comptent', () => {
  const unites = [
    unite('nfc', 'KÜCHE'.normalize('NFC'), 'x'),
    unite('nfd', 'Küchenmesser'.normalize('NFD'), 'x'),
    unite('accent', 'Purée', 'x'),
    unite('eszett', 'Gefäß', 'x'),
  ];

  for (const saisie of ['küche', 'Kuche', 'kueche', 'KÜCHE'.normalize('NFD')]) {
    expect(ids(unites, saisie), saisie).toEqual(['nfc', 'nfd']);
  }
  expect(ids(unites, 'puree')).toEqual(['accent']);
  for (const saisie of ['gefäß', 'GEFÄẞ', 'gefass', 'gefaess', 'Gefäss']) {
    expect(ids(unites, saisie), saisie).toEqual(['eszett']);
  }
});

it('un_terme_ecrit_ae_oe_ou_ue_se_trouve_avec_son_trema', () => {
  const unites = [
    unite('ae', 'Kaese', 'x'),
    unite('oe', 'Oel', 'x'),
    unite('ue', 'Ruebe', 'x'),
    unite('a', 'Kasten', 'x'),
  ];

  expect(ids(unites, 'käse')).toEqual(['ae']);
  expect(ids(unites, 'öl')).toEqual(['oe']);
  expect(ids([unite('dedans', 'Rohkaese', 'x')], 'käse')).toEqual(['dedans']);
  expect(ids(unites, 'rübe')).toEqual(['ue']);
  // « ae » n'est pas « a » : la saisie ne répond pas pour tout ce qui commence par « ka ».
  expect(ids(unites, 'kae')).toEqual(['ae']);
});

it('la_ponctuation_et_les_espaces_ne_comptent_pas', () => {
  const unites = [unite('a', '-brett (Holz),  klein', 'x'), unite('b', 'Schneide-Unterlage', 'x')];

  expect(ids(unites, '-brett')).toEqual(['a']);
  expect(ids(unites, '  brett   holz klein ')).toEqual(['a']);
  expect(ids(unites, 'schneide unter')).toEqual(['b']);
  // Deux mots ne se collent pas.
  expect(ids(unites, 'holzklein')).toEqual([]);
});

it('le_terme_qui_commence_puis_celui_qui_contient_puis_la_definition', () => {
  const unites = [
    unite('definition', 'Kelle', 'Topf'),
    unite('contient', 'ein Topf', 'x'),
    unite('commence', 'Topflappen für heisse Griffe', 'x'),
    unite('autre', 'Kasserolle', 'x', { autresTermes: ['Pfanne', 'Topf, flach'] }),
  ];

  expect(ids(unites, 'topf')).toEqual(['autre', 'commence', 'contient', 'definition']);
});

it('une_carte_vaut_par_son_meilleur_terme', () => {
  const unites = [
    unite('commence', 'Topfdeckel', 'x'),
    unite('meilleur', 'ein Topf', 'x', { autresTermes: ['Topf'] }),
  ];

  expect(ids(unites, 'topf')).toEqual(['meilleur', 'commence']);
});

it('un_tiret_en_tete_n_empeche_pas_de_commencer', () => {
  const unites = [
    unite('contient', 'Abbrett', 'x'),
    unite('commence', '-brett zum Schneiden', 'x'),
  ];

  expect(ids(unites, 'brett')).toEqual(['commence', 'contient']);
});

it('au_meme_rang_le_texte_le_plus_court_puis_l_ordre_du_cours', () => {
  const unites = [
    unite('long', 'Messerblock', 'x'),
    unite('second', 'Messer', 'x', { module: 'bbbbbbbb' }),
    unite('premier', 'Messer', 'x'),
    unite('definition-longue', 'A', 'ein sehr scharfes Messer'),
    unite('definition-courte', 'Ein recht langer Name', 'ein Messer'),
  ];

  expect(ids(unites, 'messer')).toEqual([
    'second',
    'premier',
    'long',
    'definition-courte',
    'definition-longue',
  ]);
});

it('des_deux_lettres_pas_avant', () => {
  const unites = [unite('a', 'Ei', 'x')];

  expect(ids(unites, 'ei')).toEqual(['a']);
  for (const saisie of ['', ' ', 'e', ' e ', '-e', '--']) {
    expect(rechercher(indexerPourRecherche(unites), saisie, 30)).toEqual({
      assezLongue: false,
      unites: [],
      reste: 0,
    });
  }
  // Un trema seul est une lettre, même lu « ue ».
  expect(rechercher(indexerPourRecherche([unite('a', 'Übung', 'x')]), 'ü', 30).assezLongue).toBe(
    false,
  );
  expect(rechercher(indexerPourRecherche(unites), 'zz', 30)).toEqual({
    assezLongue: true,
    unites: [],
    reste: 0,
  });
});

it('au_dela_de_la_limite_dit_combien_il_en_reste', () => {
  const unites = ['a', 'b', 'c'].map((id) => unite(id, 'Topf', 'x'));
  const index = indexerPourRecherche(unites);

  expect(rechercher(index, 'topf', 2)).toMatchObject({
    reste: 1,
    unites: [{ id: 'a' }, { id: 'b' }],
  });
  expect(rechercher(index, 'topf', 3)).toMatchObject({ reste: 0 });
  expect(rechercher(index, 'topf', 4)).toMatchObject({ reste: 0 });
});

it('les_cartes_ne_se_relisent_pas_a_chaque_saisie', () => {
  let lectures = 0;
  const espionnee = unite('a', '', 'x');
  Object.defineProperty(espionnee, 'question', {
    get: () => {
      lectures += 1;
      return 'Topf';
    },
  });
  const index = indexerPourRecherche([espionnee]);
  const apresLIndex = lectures;

  rechercher(index, 'to', 30);
  rechercher(index, 'topf', 30);

  expect(lectures).toBe(apresLIndex);
});
