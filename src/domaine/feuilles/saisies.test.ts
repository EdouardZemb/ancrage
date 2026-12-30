import { expect, it } from 'vitest';
import { analyserContenus } from '../contenu/analyse.js';
import { exempleAvecFicheAVenir } from '../contenu/exemple.fixture.js';
import type { ModuleFeuille, ModuleFeuilleAVenir, Tache } from '../contenu/modele.js';
import {
  estUneValeurSaisie,
  idsDeTacheAVenir,
  jugerLesSaisies,
  lireSaisies,
  NE_SAIT_PAS,
  type Saisie,
  type SaisiesDeFiche,
} from './saisies.js';

/*
 * Les saisies d'une fiche remplie avant sa correction, et leur jugement à l'arrivée des réponses
 * (lot F4, F4-E1, F4-E2). Les feuilles sont celles du cours d'essai, inventé.
 */

const A = '2026-12-05T10:00:00.000+01:00';
const B = '2026-12-05T10:05:00.000+01:00';

function modules() {
  const { cours, erreurs } = analyserContenus(exempleAvecFicheAVenir());
  expect(erreurs).toEqual([]);
  return cours[0].modules;
}

/** La feuille corrigée du cours d'essai. */
function feuille(): ModuleFeuille {
  const module = modules().find((m) => m.type === 'feuille');
  if (module?.type !== 'feuille') throw new Error('pas de feuille');
  return module;
}

function ficheAVenir(): ModuleFeuilleAVenir {
  const module = modules().find((m) => m.type === 'feuille-a-venir');
  if (module?.type !== 'feuille-a-venir') throw new Error('pas de fiche à venir');
  return module;
}

function saisies(elements: Record<string, Saisie['valeur']>, saisiA = A): SaisiesDeFiche {
  return {
    rendue: false,
    elements: Object.fromEntries(
      Object.entries(elements).map(([id, valeur]) => [id, { valeur, saisiA }]),
    ),
  };
}

/** La feuille d'essai dont la tâche à trous n'a plus de liste : chaque trou se tape. */
function feuilleSansListe(): ModuleFeuille {
  const corrigee = feuille();
  return {
    ...corrigee,
    parties: corrigee.parties.map((partie) => ({
      ...partie,
      taches: partie.taches.map((tache): Tache => {
        if (tache.genre !== 'trous') return tache;
        const { liste: _liste, ...sansListe } = tache;
        return sansListe;
      }),
    })),
  };
}

const RIEN = new Set<string>();

// --- Les valeurs et la relecture sans rigueur ---

it('une_valeur_saisie_est_un_texte_non_vide_un_booleen_ou_des_trous_dont_un_rempli', () => {
  for (const valeur of ['x', ' x ', true, false, ['a'], ['', 'b'], NE_SAIT_PAS]) {
    expect(estUneValeurSaisie(valeur), JSON.stringify(valeur)).toBe(true);
  }
  for (const valeur of ['', '   ', [], ['', ' '], [1], ['a', 2], 3, undefined, {}]) {
    expect(estUneValeurSaisie(valeur), JSON.stringify(valeur)).toBe(false);
  }
});

it('lire_saisies_garde_chaque_forme_et_ignore_le_reste', () => {
  const lu = lireSaisies({
    rendue: true,
    plus: 'une clé d’une version suivante',
    elements: {
      texte: { valeur: 'Musterwort', saisiA: A },
      vrai: { valeur: false, saisiA: A },
      trous: { valeur: ['a', ''], saisiA: B },
      vide: { valeur: '  ', saisiA: A },
      sansHeure: { valeur: 'x' },
      heureFausse: { valeur: 'x', saisiA: '2026-02-30T10:00:00.000+01:00' },
      nombre: { valeur: 3, saisiA: A },
      pasUnObjet: 'x',
      nul: null,
      tableau: [{ valeur: 'x', saisiA: A }],
    },
  });
  expect(lu).toStrictEqual({
    rendue: true,
    elements: {
      texte: { valeur: 'Musterwort', saisiA: A },
      vrai: { valeur: false, saisiA: A },
      trous: { valeur: ['a', ''], saisiA: B },
    },
  });
});

it('lire_saisies_d_une_valeur_mal_formee_rend_des_saisies_vides', () => {
  for (const inconnu of [
    undefined,
    null,
    'x',
    3,
    [],
    { rendue: 'oui', elements: [] },
    { elements: null },
    { elements: 'x' },
  ]) {
    expect(lireSaisies(inconnu), JSON.stringify(inconnu)).toStrictEqual({
      rendue: false,
      elements: {},
    });
  }
  // `rendue` n'est vraie que si elle est écrite `true`.
  expect(lireSaisies({ rendue: 1, elements: {} }).rendue).toBe(false);
});

it('lire_saisies_ignore_sans_lever_un_horodatage_qui_ne_se_convertit_pas_en_texte', () => {
  // Une valeur que JSON admet, et que `String()` refuse par une exception.
  const saisiA = { toString: 1, valueOf: 1 };
  const lues = lireSaisies({
    elements: { a: { valeur: 'x', saisiA }, b: { valeur: 'y', saisiA: A } },
  });
  expect(lues.elements).toEqual({ b: { valeur: 'y', saisiA: A } });
});

it('ids_de_tache_a_venir_dans_l_ordre_du_papier', () => {
  const taches = ficheAVenir().parties.flatMap((partie) => partie.taches);
  expect(taches.map(idsDeTacheAVenir)).toEqual([
    ['q2ave001', 'q2ave002'],
    ['q2ave003', 'q2ave004'],
    ['q2ave005'],
    ['q2ave006'],
    ['q2ave007'],
    ['q2ave008'],
    ['q2ave009'],
  ]);
  // Une tâche d'un genre inconnu, servie par une version suivante, n'en a aucun.
  expect(idsDeTacheAVenir({ id: 't', consigne: 'c', genre: 'futur' } as never)).toEqual([]);
});

// --- Le jugement ---

it('juger_chaque_genre_juste', () => {
  const resultat = jugerLesSaisies(
    feuille(),
    saisies({
      '4bc2tbhe': 'Erfundenes Übungsorgan',
      dxqavhcg: 'Lagebezeichnung',
      x9wzygy4: 'erfunden, zur Übung',
      npcgzqe2: true,
      '88jvr1wz': false,
      ymn0s16n: ['oberes Ende', 'unteres Ende'],
      '3kxvpj39': ' Probelappenentzündung ',
    }),
    RIEN,
  );
  expect(resultat).toStrictEqual({
    jugees: [
      { unite: '4bc2tbhe', juste: true, reponduA: A },
      { unite: 'dxqavhcg', juste: true, reponduA: A },
      { unite: 'x9wzygy4', juste: true, reponduA: A },
      { unite: 'npcgzqe2', juste: true, reponduA: A },
      { unite: '88jvr1wz', juste: true, reponduA: A },
      { unite: 'ymn0s16n', juste: true, reponduA: A },
      { unite: '3kxvpj39', juste: true, reponduA: A },
    ],
    gardees: {},
    ecartees: [],
  });
});

it('juger_chaque_genre_faux', () => {
  const resultat = jugerLesSaisies(
    feuille(),
    saisies(
      {
        '4bc2tbhe': 'Teil des Musterorgans',
        '4rzj4cvb': 'Lagebezeichnung',
        x9wzygy4: 'halb so gross',
        npcgzqe2: false,
        '88jvr1wz': true,
        ymn0s16n: ['unteres Ende', 'oberes Ende'],
        '3kxvpj39': 'Probelapenentzündung',
      },
      B,
    ),
    RIEN,
  );
  expect(resultat.jugees).toStrictEqual([
    { unite: '4bc2tbhe', juste: false, reponduA: B },
    { unite: '4rzj4cvb', juste: false, reponduA: B },
    { unite: 'x9wzygy4', juste: false, reponduA: B },
    { unite: 'npcgzqe2', juste: false, reponduA: B },
    { unite: '88jvr1wz', juste: false, reponduA: B },
    { unite: 'ymn0s16n', juste: false, reponduA: B },
    { unite: '3kxvpj39', juste: false, reponduA: B },
  ]);
  expect(resultat.ecartees).toEqual([]);
});

it('juger_faux_chaque_genre_marque_weiss_ich_nicht', () => {
  const inconnus = [
    '4bc2tbhe',
    'dxqavhcg',
    'x9wzygy4',
    'npcgzqe2',
    '88jvr1wz',
    'ymn0s16n',
    '3kxvpj39',
    'x4jzxbsn',
  ];
  const resultat = jugerLesSaisies(
    feuille(),
    saisies(Object.fromEntries(inconnus.map((id) => [id, NE_SAIT_PAS]))),
    RIEN,
  );
  // La question ouverte aussi : il n'y a pas de réponse à relire.
  expect(resultat.jugees.map(({ unite, juste }) => [unite, juste]).sort()).toEqual(
    inconnus.map((id) => [id, false]).sort(),
  );
  expect(resultat.gardees).toEqual({});
  expect(resultat.ecartees).toEqual([]);
});

it('juger_garde_la_question_ouverte_sans_la_juger', () => {
  const saisie = { valeur: 'Zum Üben.', saisiA: A };
  const resultat = jugerLesSaisies(
    feuille(),
    { rendue: true, elements: { x4jzxbsn: saisie } },
    RIEN,
  );
  expect(resultat).toStrictEqual({ jugees: [], gardees: { x4jzxbsn: saisie }, ecartees: [] });
});

it('juger_ecarte_une_saisie_qui_n_a_plus_la_forme_de_l_element', () => {
  const resultat = jugerLesSaisies(
    feuille(),
    saisies({
      '4bc2tbhe': 'Eine Cible, die es nicht gibt', // une cible absente de la tâche
      dxqavhcg: 'Zeitangabe', // une catégorie absente
      x9wzygy4: 'keine Option', // un choix qui n'est plus une option
      npcgzqe2: 'true', // un texte pour un vrai/faux
      '88jvr1wz': ['x'], // une liste pour un vrai/faux
      ymn0s16n: ['oberes Ende'], // un trou de moins
      '3kxvpj39': true, // un booléen pour un mot
      x4jzxbsn: false, // un booléen pour une question ouverte
    }),
    RIEN,
  );
  expect(resultat.jugees).toEqual([]);
  expect(resultat.gardees).toEqual({});
  expect(resultat.ecartees).toEqual([
    '4bc2tbhe',
    'dxqavhcg',
    'x9wzygy4',
    'npcgzqe2',
    '88jvr1wz',
    'ymn0s16n',
    '3kxvpj39',
    'x4jzxbsn',
  ]);
});

it('juger_trous_sans_liste_admet_une_variante', () => {
  const corrigee = feuilleSansListe();
  for (const { taches } of corrigee.parties) {
    for (const tache of taches) {
      if (tache.genre === 'trous') tache.phrases[0].variantes = [[], ['Ende unten']];
    }
  }
  expect(
    jugerLesSaisies(corrigee, saisies({ ymn0s16n: ['oberes-ende', 'Ende unten'] }), RIEN).jugees,
  ).toEqual([{ unite: 'ymn0s16n', juste: true, reponduA: A }]);
});

it('juger_trous_a_l_ordre_libre_ou_exacts', () => {
  const juste = (cle: object, saisie: string[]) => {
    const corrigee = feuilleSansListe();
    for (const tache of corrigee.parties.flatMap(({ taches }) => taches)) {
      if (tache.genre === 'trous') Object.assign(tache.phrases[0], cle);
    }
    return jugerLesSaisies(corrigee, saisies({ ymn0s16n: saisie }), RIEN).jugees[0].juste;
  };
  expect(juste({ ordreLibre: true }, ['unteres Ende', 'oberes Ende'])).toBe(true);
  expect(juste({}, ['unteres Ende', 'oberes Ende'])).toBe(false);
  expect(juste({ exacte: true }, ['oberes Ende', 'unteres ende'])).toBe(false);
});

it('juger_trous_avec_liste_un_mot_hors_liste_ecarte_un_trou_vide_faux', () => {
  expect(
    jugerLesSaisies(feuille(), saisies({ ymn0s16n: ['oberes Ende', 'Mitte'] }), RIEN).ecartees,
  ).toEqual(['ymn0s16n']);
  // Un trou laissé vide n'est pas un mot hors liste : la phrase est jugée, et fausse.
  expect(
    jugerLesSaisies(feuille(), saisies({ ymn0s16n: ['oberes Ende', ''] }), RIEN).jugees,
  ).toEqual([{ unite: 'ymn0s16n', juste: false, reponduA: A }]);
  // Un texte pour une phrase n'en a pas la forme.
  expect(jugerLesSaisies(feuille(), saisies({ ymn0s16n: 'oberes Ende' }), RIEN).ecartees).toEqual([
    'ymn0s16n',
  ]);
});

it('juger_trous_avec_liste_exige_l_option_exacte', () => {
  // Deux options que seule la casse distingue : avec une liste, la saisie est choisie (F1-D4).
  const corrigee = feuille();
  const phrase = { id: 'trouliste', texte: 'Der ___ ist rund.', reponses: ['Ring'] };
  const tache = { id: 'tache099', genre: 'trous', consigne: '', liste: ['Ring', 'ring'] };
  corrigee.parties[0].taches = [{ ...tache, phrases: [phrase] } as unknown as Tache];
  const juger = (mot: string) =>
    jugerLesSaisies(corrigee, saisies({ trouliste: [mot] }), RIEN).jugees.map((j) => j.juste);
  expect(juger('Ring')).toEqual([true]);
  expect(juger('ring')).toEqual([false]);
});

it('juger_les_cas_limites_de_la_casse', () => {
  // Un mot : la casse compte (`egalOrthographe`).
  expect(
    jugerLesSaisies(feuille(), saisies({ '3kxvpj39': 'probelappenentzündung' }), RIEN).jugees,
  ).toEqual([{ unite: '3kxvpj39', juste: false, reponduA: A }]);
  // Un trou tapé, sans liste : la casse ne compte pas (`canonique`).
  expect(
    jugerLesSaisies(
      feuilleSansListe(),
      saisies({ ymn0s16n: ['OBERES ENDE', 'unteres ende'] }),
      RIEN,
    ).jugees,
  ).toEqual([{ unite: 'ymn0s16n', juste: true, reponduA: A }]);
  // Sans liste, tout texte tapé est une saisie de la bonne forme.
  expect(
    jugerLesSaisies(feuilleSansListe(), saisies({ ymn0s16n: ['Mitte', 'unten'] }), RIEN).jugees,
  ).toEqual([{ unite: 'ymn0s16n', juste: false, reponduA: A }]);
  // Une option se compare à l'identique, casse comprise.
  expect(
    jugerLesSaisies(feuille(), saisies({ x9wzygy4: 'Erfunden, zur Übung' }), RIEN).ecartees,
  ).toEqual(['x9wzygy4']);
});

it('juger_ecarte_un_element_absent_ou_deja_juge', () => {
  const resultat = jugerLesSaisies(
    feuille(),
    saisies({ inconnu1: 'x', npcgzqe2: true, m68hg1re: 'Teil des Musterorgans' }),
    new Set(['npcgzqe2']),
  );
  expect(resultat.jugees).toEqual([{ unite: 'm68hg1re', juste: true, reponduA: A }]);
  expect(resultat.ecartees.sort()).toEqual(['inconnu1', 'npcgzqe2']);
  // Une question ouverte déjà répondue ne garde pas sa saisie.
  expect(
    jugerLesSaisies(feuille(), saisies({ x4jzxbsn: 'Zum Üben.' }), new Set(['x4jzxbsn'])),
  ).toStrictEqual({ jugees: [], gardees: {}, ecartees: ['x4jzxbsn'] });
});

it('juger_des_saisies_vides_ne_rend_rien', () => {
  expect(jugerLesSaisies(feuille(), { rendue: false, elements: {} }, RIEN)).toStrictEqual({
    jugees: [],
    gardees: {},
    ecartees: [],
  });
});
