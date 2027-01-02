import { expect, test } from 'vitest';
import type { Evenement, ModeDeReponse } from '../../domaine/journal/evenement.js';
import { coursDExemple } from './cours-exemple.fixture.js';
import { reponseInventee } from './ecrire-journal.fixture.js';
import {
  CLES_DE_MODE,
  caseAdmise,
  estActive,
  MINIMUM_D_UNE_CASE,
  mesures,
  reponsesDansLaFenetre,
  reussiteObservee,
  sommerMesures,
} from './mesures.js';

const cours = coursDExemple();
const A = 'xyv4pn7g';
const B = 'xyv4pn7g:inverse';
const ID_DU_COURS = cours.cours.id;

let rang = 0;
function reponse(
  jour: number,
  heure: number,
  minute: number,
  seconde: number,
  unite: string,
  juste: boolean,
  mode?: ModeDeReponse,
): Evenement {
  rang += 1;
  const instant = Date.UTC(2026, 0, jour, heure, minute, seconde);
  return reponseInventee(instant, rang, unite, juste, ID_DU_COURS, mode);
}

/** Un petit journal dont les comptes se vérifient à la main (Leitner, intervalles 0, 1, 2, 4, 8, 16). */
function petitJournal(): Evenement[] {
  return [
    reponse(5, 10, 0, 0, A, true, 'retournee'),
    reponse(5, 10, 0, 30, A, false, 'retournee'),
    reponse(5, 10, 1, 0, B, true),
    reponse(6, 9, 0, 0, A, true, 'saisie'),
    reponse(6, 9, 0, 40, B, true, 'saisie'),
    reponse(7, 10, 0, 0, A, true, 'choix'),
  ];
}

test('les_reponses_et_les_decouvertes_se_comptent_par_jour', () => {
  const m = mesures(petitJournal(), cours, '2026-01-07');
  expect(m.reponses).toBe(6);
  expect(m.premierJour).toBe('2026-01-05');
  expect(m.dernierJour).toBe('2026-01-07');
  expect(m.parJour).toEqual({
    '2026-01-05': { reponses: 3, decouvertes: 2 },
    '2026-01-06': { reponses: 2, decouvertes: 0 },
    '2026-01-07': { reponses: 1, decouvertes: 0 },
  });
});

test('la_reussite_se_mesure_selon_le_delai_depuis_la_reponse_d_avant', () => {
  const { delais } = mesures(petitJournal(), cours, '2026-01-07');
  expect(delais.premiere).toEqual({ reponses: 2, justes: 2 });
  expect(delais['meme-jour']).toEqual({ reponses: 1, justes: 0 });
  // Le 06, A (boîte 1, échue le 05) et B (boîte 1, échue le 06) reviennent à l'échéance.
  expect(delais['boite-1']).toEqual({ reponses: 2, justes: 2 });
  // Le 07, A (boîte 2, échue le 08) revient avant son échéance.
  expect(delais['avant-echeance']).toEqual({ reponses: 1, justes: 1 });
  expect(delais['boite-2']).toEqual({ reponses: 0, justes: 0 });
});

test('la_reussite_se_mesure_selon_le_mode_et_les_reponses_sans_mode_sont_a_part', () => {
  const { modes } = mesures(petitJournal(), cours, '2026-01-07');
  expect(modes.retournee).toEqual({ reponses: 2, justes: 1 });
  expect(modes.saisie).toEqual({ reponses: 2, justes: 2 });
  expect(modes.choix).toEqual({ reponses: 1, justes: 1 });
  expect(modes['sans-mode']).toEqual({ reponses: 1, justes: 1 });
  expect(modes.pointage).toEqual({ reponses: 0, justes: 0 });
});

test('la_part_vue_et_les_boites_viennent_de_l_etat_du_jour', () => {
  const m = mesures(petitJournal(), cours, '2026-01-07');
  expect(m.elements).toBe(80);
  // A est en boîte 3 (échue le 11), B en boîte 2 (échue le 08).
  expect(m.boites).toEqual([78, 0, 1, 1, 0, 0]);
  expect(m.dues).toBe(0);
  expect(mesures(petitJournal(), cours, '2026-01-08').dues).toBe(1);
});

test('l_ecart_median_ne_compte_que_les_reponses_qui_se_suivent_a_moins_de_deux_minutes', () => {
  const m = mesures(petitJournal(), cours, '2026-01-07');
  // 30 s, 30 s et 40 s ; les autres écarts dépassent deux minutes.
  expect(m.ecarts).toEqual([30, 30, 40]);
  expect(m.ecartMedian).toBe(30);
});

test('sans_ecart_court_l_ecart_median_est_inconnu', () => {
  const m = mesures([reponse(5, 10, 0, 0, A, true)], cours, '2026-01-05');
  expect(m.ecartMedian).toBeNull();
});

test('un_journal_vide_donne_des_mesures_vides', () => {
  const m = mesures([], cours, '2026-01-05');
  expect(m.reponses).toBe(0);
  expect(m.premierJour).toBeNull();
  expect(m.parJour).toEqual({});
  expect(m.boites[0]).toBe(80);
});

test('un_evenement_present_deux_fois_ne_compte_qu_une_fois', () => {
  const journal = petitJournal();
  const m = mesures([...journal, ...journal], cours, '2026-01-07');
  expect(m.reponses).toBe(6);
});

test('les_mesures_de_deux_journaux_s_additionnent', () => {
  const un = mesures(petitJournal(), cours, '2026-01-07');
  const deux = sommerMesures([un, un]);
  expect(deux.reponses).toBe(12);
  expect(deux.parJour['2026-01-05']).toEqual({ reponses: 6, decouvertes: 4 });
  expect(deux.delais['boite-1']).toEqual({ reponses: 4, justes: 4 });
  expect(deux.boites).toEqual([156, 0, 2, 2, 0, 0]);
  expect(deux.elements).toBe(160);
  expect(deux.ecartMedian).toBe(30);
});

test('la_reussite_observee_a_un_defaut_la_ou_la_mesure_manque', () => {
  const observee = reussiteObservee(mesures(petitJournal(), cours, '2026-01-07'));
  expect(observee.premiere).toBe(1);
  expect(observee.memeJour).toBe(0);
  expect(observee.parBoite[1]).toBe(1);
  expect(observee.parBoite[5]).toBe(0.5);
});

test('une_personne_est_active_a_vingt_reponses_dans_les_vingt_huit_jours_qui_finissent_au_jour_du_rapport', () => {
  const AUJOURDHUI = '2026-01-30';
  const duJour = (jour: number, n: number) =>
    Array.from({ length: n }, (_, i) => reponse(jour, 10, i, 0, A, true));
  // 19 réponses dans la fenêtre, 3 avant : pas encore active.
  expect(estActive([...duJour(2, 3), ...duJour(30, 19)], AUJOURDHUI)).toBe(false);
  // 20 réponses : active.
  expect(estActive(duJour(30, 20), AUJOURDHUI)).toBe(true);
  // 20 réponses, dont 5 il y a 28 jours (hors fenêtre) : inactive ; il y a 27 jours : active.
  const ancien = Array.from({ length: 5 }, (_, i) => reponse(2, 10, i, 0, A, true));
  const recent = Array.from({ length: 15 }, (_, i) => reponse(30, 10, i, 0, A, true));
  expect(estActive([...ancien, ...recent], AUJOURDHUI)).toBe(false);
  const limite = Array.from({ length: 5 }, (_, i) => reponse(3, 10, i, 0, A, true));
  expect(estActive([...limite, ...recent], AUJOURDHUI)).toBe(true);
});

test('un_compte_ancien_n_est_plus_actif_au_jour_du_rapport', () => {
  const ancien = Array.from({ length: 50 }, (_, i) => reponse(5, 10, i, 0, A, true));
  expect(estActive(ancien, '2026-02-20')).toBe(false);
  expect(estActive(ancien, '2026-01-05')).toBe(true);
  // Les réponses d'après le jour du rapport ne comptent pas.
  expect(estActive(ancien, '2026-01-04')).toBe(false);
});

test('une_case_demande_trois_personnes_vingt_reponses_et_aucune_au_dela_de_70_pour_cent', () => {
  expect(caseAdmise([10, 5, 5])).toBe(true);
  // Deux personnes, cent réponses : trop peu de personnes.
  expect(caseAdmise([50, 50])).toBe(false);
  // Trois personnes, mais une seule répond vraiment : un zéro n'est pas une personne.
  expect(caseAdmise([30, 0, 0, 0])).toBe(false);
  expect(caseAdmise([30, 1, 0])).toBe(false);
  // Dix-neuf réponses : trop peu.
  expect(caseAdmise([7, 6, 6])).toBe(false);
  // Une personne à 98 % de la case : écartée. À 70 % pile : admise ; au-delà : écartée.
  expect(caseAdmise([98, 1, 1])).toBe(false);
  expect(caseAdmise([70, 15, 15])).toBe(true);
  expect(caseAdmise([71, 15, 14])).toBe(false);
});

test('le_minimum_d_une_case_est_de_vingt_reponses', () => {
  expect(MINIMUM_D_UNE_CASE).toBe(20);
});

test('un_journal_avec_des_pretests_a_les_mesures_du_meme_journal_sans_eux', () => {
  const sans = petitJournal();
  const pretests = [
    // Avant toute réponse, un jour de pré-tests seuls, une unité jamais répondue, une faute après
    // une réponse juste, une réponse juste après une faute.
    reponse(4, 9, 0, 0, A, false, 'pretest'),
    reponse(5, 10, 0, 10, B, true, 'pretest'),
    reponse(5, 10, 0, 50, A, true, 'pretest'),
    reponse(5, 11, 0, 0, 'z4n0v1t8', false, 'pretest'),
    reponse(6, 9, 0, 20, A, false, 'pretest'),
    reponse(8, 10, 0, 0, B, true, 'pretest'),
    reponse(9, 10, 0, 0, A, false, 'pretest'),
  ];
  const avec = [
    ...sans.slice(0, 3),
    pretests[0],
    ...pretests.slice(1, 4),
    ...sans.slice(3),
    ...pretests.slice(4),
  ];
  expect(avec.filter((e) => e.type === 'reponse' && e.resultat.mode === 'pretest')).toHaveLength(7);

  for (const jour of ['2026-01-07', '2026-01-09']) {
    expect(mesures(avec, cours, jour)).toEqual(mesures(sans, cours, jour));
  }
  const m = mesures(avec, cours, '2026-01-09');
  expect(m.reponses).toBe(6);
  expect(m.premierJour).toBe('2026-01-05');
  expect(m.dernierJour).toBe('2026-01-07');
  expect(Object.keys(m.parJour)).toEqual(['2026-01-05', '2026-01-06', '2026-01-07']);
  // Ni une case de mode, ni l'activité : le pré-test n'est rien de cela.
  expect(CLES_DE_MODE).not.toContain('pretest');
  expect(Object.keys(m.modes)).not.toContain('pretest');
  const dixNeufEtPretests = [
    ...Array.from({ length: 19 }, (_, i) => reponse(30, 9, 0, i, A, true, 'retournee')),
    ...Array.from({ length: 5 }, (_, i) => reponse(30, 10, 0, i, A, true, 'pretest')),
  ];
  expect(estActive(dixNeufEtPretests, '2026-01-30')).toBe(false);
  const vingtEtPretests = [reponse(30, 9, 0, 59, A, true, 'retournee'), ...dixNeufEtPretests];
  expect(estActive(vingtEtPretests, '2026-01-30')).toBe(true);
});

test('un_journal_avec_des_reponses_anticipees_a_les_mesures_du_meme_journal_sans_elles', () => {
  const sans = petitJournal();
  const anticipees = [
    // Avant toute réponse, une unité jamais répondue, une faute après une réponse juste.
    reponse(4, 9, 0, 0, A, false, 'anticipee'),
    reponse(5, 11, 0, 0, 'z4n0v1t8', true, 'anticipee'),
    reponse(9, 10, 0, 0, A, false, 'anticipee'),
  ];
  const avec = [anticipees[0], ...sans, ...anticipees.slice(1)];

  for (const jour of ['2026-01-07', '2026-01-09']) {
    expect(mesures(avec, cours, jour)).toEqual(mesures(sans, cours, jour));
  }
  expect(CLES_DE_MODE).not.toContain('anticipee');
  expect(Object.keys(mesures(avec, cours, '2026-01-09').modes)).not.toContain('anticipee');
  const dixNeufEtAnticipees = [
    ...Array.from({ length: 19 }, (_, i) => reponse(30, 9, 0, i, A, true, 'retournee')),
    ...Array.from({ length: 5 }, (_, i) => reponse(30, 10, 0, i, A, true, 'anticipee')),
  ];
  expect(estActive(dixNeufEtAnticipees, '2026-01-30')).toBe(false);
});

const sommeDe = (comptes: readonly number[] | undefined): number =>
  (comptes ?? []).reduce((s, n) => s + n, 0);

test('les_fautes_se_comptent_par_module_sur_les_seuls_posables_du_cours', () => {
  const ZUTATEN = 'hkc99h4e';
  const journal = [
    // A, du module « Küchengeräte » : un succès, puis trois fautes de trois jours.
    reponse(5, 10, 0, 0, A, true, 'retournee'),
    reponse(6, 10, 0, 0, A, false, 'retournee'),
    reponse(7, 10, 0, 0, A, false, 'saisie'),
    reponse(8, 10, 0, 0, A, false),
    // Une faute d'un mode inconnu et une de pré-test ne comptent pas.
    reponse(9, 10, 0, 0, A, false, 'inconnu' as ModeDeReponse),
    reponse(10, 10, 0, 0, A, false, 'pretest'),
    // Une unité du module « Zutaten », sans faute.
    reponse(5, 11, 0, 0, ZUTATEN, true),
    // Une unité qui n'est pas un posable du cours : ne compte nulle part.
    reponse(5, 12, 0, 0, 'zzzzzzzz', true),
    reponse(6, 12, 0, 0, 'zzzzzzzz', false),
  ];
  const m = mesures(journal, cours, '2026-01-12');
  const geraete = m.fautesParModule.n0sq3hfm ?? [];
  expect(geraete[3]).toBe(1);
  expect(geraete[0]).toBe(sommeDe(geraete) - 1);
  expect(m.fautesParModule['7dty0tg7']?.[0]).toBe(sommeDe(m.fautesParModule['7dty0tg7']));
  expect(m.fautesParModule['7dty0tg7']?.length).toBe(1);
  // Chaque posable est dans son module, une fois : leur somme est celle des éléments.
  const total = Object.values(m.fautesParModule).reduce((s, comptes) => s + sommeDe(comptes), 0);
  expect(total).toBe(m.elements);
  expect(Object.keys(m.fautesParModule)).not.toContain('zzzzzzzz');
});

test('sans_reponse_aucun_posable_n_a_de_faute', () => {
  const m = mesures([], cours, '2026-01-05');
  for (const comptes of Object.values(m.fautesParModule)) {
    expect(comptes).toEqual([sommeDe(comptes)]);
  }
  expect(Object.keys(m.fautesParModule).length).toBeGreaterThan(1);
});

test('les_fautes_par_module_s_additionnent_indice_par_indice_meme_de_longueurs_differentes', () => {
  const vide = mesures([], cours, '2026-01-05');
  const somme = sommerMesures([
    { ...vide, fautesParModule: { a: [1, 2], b: [4] } },
    { ...vide, fautesParModule: { a: [0, 0, 3], c: [5, 1] } },
    { ...vide, fautesParModule: { a: [10] } },
  ]);
  expect(somme.fautesParModule).toEqual({ a: [11, 2, 3], b: [4], c: [5, 1] });
});

/** Le petit journal, puis deux réponses hautes à A et une définition. */
function journalMonte(): Evenement[] {
  const haute = (jour: number, juste: boolean): Evenement => ({
    ...reponse(jour, 10, 0, 0, A, juste),
    type: 'reponse',
    resultat: { juste, mode: 'montree', niveau: 'expliquer' },
  });
  return [
    ...petitJournal(),
    haute(8, true),
    haute(9, false),
    reponse(9, 11, 0, 0, A, true, 'saisie'),
  ];
}

test('une_reponse_haute_se_compte_a_part_et_dans_la_charge_du_jour', () => {
  const avant = mesures(petitJournal(), cours, '2026-01-09');
  const m = mesures(journalMonte(), cours, '2026-01-09');
  expect(m.niveaux).toEqual({
    discerner: { reponses: 0, justes: 0 },
    expliquer: { reponses: 2, justes: 1 },
    transferer: { reponses: 0, justes: 0 },
  });
  expect(m.reponses).toBe(9);
  expect(m.parJour['2026-01-09']).toEqual({ reponses: 2, decouvertes: 0 });
  expect(m.modes.montree).toEqual({ reponses: 0, justes: 0 });
  // La définition du 9 suit une haute du même jour, qui n'en fait pas une reprise : elle vient avant
  // l'échéance, que la faute haute a mise au 10.
  expect(m.delais['meme-jour']).toEqual(avant.delais['meme-jour']);
  expect(m.delais['avant-echeance'].reponses).toBe(avant.delais['avant-echeance'].reponses + 1);
  expect(m.reprises).toEqual(
    mesures([...petitJournal(), reponse(9, 11, 0, 0, A, true, 'saisie')], cours, '2026-01-09')
      .reprises,
  );
  expect(reponsesDansLaFenetre(m)).toBe(9);
});

test('la_fenetre_et_la_somme_comptent_les_niveaux', () => {
  const journal = journalMonte();
  const m = mesures(journal, cours, '2026-01-09', '2026-01-09');
  expect(m.niveaux.expliquer).toEqual({ reponses: 1, justes: 0 });
  expect(reponsesDansLaFenetre(m)).toBe(2);
  const deux = sommerMesures([mesures(journal, cours, '2026-01-09'), m]);
  expect(deux.niveaux.expliquer).toEqual({ reponses: 3, justes: 1 });
});

test('une_faute_haute_n_est_pas_la_decouverte_d_une_notion_jamais_repondue', () => {
  const haute: Evenement = {
    ...reponse(8, 10, 0, 0, A, false),
    type: 'reponse',
    resultat: { juste: false, niveau: 'discerner' },
  };
  const m = mesures([haute, reponse(9, 10, 0, 0, A, true)], cours, '2026-01-09');
  expect(m.parJour['2026-01-08']).toEqual({ reponses: 1, decouvertes: 0 });
  expect(m.parJour['2026-01-09']).toEqual({ reponses: 1, decouvertes: 1 });
  expect(m.delais.premiere).toEqual({ reponses: 1, justes: 1 });
});

test('une_serie_de_notes_tirees_ne_compte_ni_dans_les_modes_ni_dans_les_moments', () => {
  // Une série n'est pas un choix parmi des propositions, et sa faute n'est pas un oubli (ADR-0026).
  const serie = (jour: number, juste: boolean): Evenement => ({
    ...reponse(jour, 12, 0, 0, A, juste),
    type: 'reponse',
    resultat: { juste, mode: 'choix', vitesse: juste ? 40 : 0 },
  });
  const avec = mesures([...petitJournal(), serie(8, true), serie(9, false)], cours, '2026-01-09');
  expect(avec).toEqual(mesures(petitJournal(), cours, '2026-01-09'));
});

test('les_phrases_d_une_regle_composee_ne_comptent_dans_aucune_mesure', () => {
  // Elles disent une règle appliquée, pas un rappel (ADR-0027).
  const phrase: Evenement = {
    ...reponse(8, 12, 0, 0, A, false),
    unite: 'gr000001',
    type: 'reponse',
    resultat: { juste: false, mode: 'saisie', faute: 'cas' },
  };
  const familles = [
    ...(cours.exercices?.familles ?? []),
    { exercices: [], compose: { id: 'gr000001' } },
  ];
  const exercices = { ...cours.exercices, familles };
  const avecRegle = { ...cours, exercices } as unknown as typeof cours;
  expect(mesures([...petitJournal(), phrase], avecRegle, '2026-01-09')).toEqual(
    mesures(petitJournal(), cours, '2026-01-09'),
  );
});
