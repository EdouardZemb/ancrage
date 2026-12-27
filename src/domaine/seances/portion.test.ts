import { expect, it, vi } from 'vitest';
import type { Planning } from '../contenu/modele.js';
import { CHAPITRE_1, CHAPITRE_2, coursServiDeTest } from '../cours/cours.fixture.js';
import { preparerCours } from '../cours/prepare.js';
import {
  examenRemisDeTest,
  pretestDeTest,
  reponseDeTest,
  reponseHauteDeTest,
} from '../evenements.fixture.js';
import type { Evenement } from '../journal/evenement.js';
import { ajouterJours } from '../journal/temps.js';
import { type EtatUnite, etatsDesUnites } from '../progression/etat.js';
import { type Posable, posablesDuCours } from './heute.js';
import {
  capaciteDuJour,
  capaciteHabituelle,
  effortDuJour,
  type JourActif,
  joursActifs,
  joursDeRattrapage,
  type PourPrevoir,
  plafondDuJour,
  portionDuJour,
  prevision,
  secondesParElement,
} from './portion.js';
import type { PlanningDuJour } from './semestre.js';

/* Données factices, écrites à la main (invariant 7). Les attendus sont calculés à la main. */

const AUJOURDHUI = '2026-10-17';
const LEITNER = { intervalles: [0, 1, 2, 4, 8, 16], nouvellesParSeance: 4 };
const TOUS = { chapitre: 'tous', sens: 'mix' } as const;

/** L'instant `secondes` après 8 h, `jour`. */
const a = (jour: string, secondes = 0) =>
  new Date(Date.parse(`${jour}T08:00:00.000Z`) + secondes * 1000)
    .toISOString()
    .replace('Z', '+02:00');

let rang = 0;
const reponse = (unite: string, jour: string, juste = true, secondes = 0): Evenement =>
  reponseDeTest(++rang, unite, juste, a(jour, secondes));

/** `n` unités inventées, répondues le même jour, à `pas` secondes l'une de l'autre. */
const journee = (jour: string, n: number, pas = 1, nom = 'x'): Evenement[] =>
  Array.from({ length: n }, (_, i) => reponse(`${nom}${i}`, jour, true, i * pas));

/** Un jour actif de `n` éléments, dont `decouverts` nouveaux. */
const actif = (n: number, decouverts = 0): JourActif => ({
  reponses: journee('2026-10-01', n),
  decouverts,
});

const leCours = () => preparerCours({ ...coursServiDeTest(), leitner: LEITNER });

/** Des posables inventés : seul leur identifiant compte ici. */
const poses = (...ids: string[]) => ids.map((id) => ({ genre: 'mot', id }) as Posable);

const etat = (echeance: string): EtatUnite => ({ boite: 2, echeance, justes: 1, fausses: 0 });

const SANS_LIMITE = { but: 'cours', capacite: 1000, prevues: new Set<string>() } as const;

/** Les sept jours, au but et à la capacité qui ne bornent rien. */
const joursAVenir = (
  pour: PourPrevoir,
  cours: ReturnType<typeof leCours>,
  choix: Parameters<typeof prevision>[2],
  lu?: PlanningDuJour,
) => prevision(pour, cours, choix, SANS_LIMITE, lu).jours;

/** Les posables et leur état, `n` par échéance. */
function prevus(parJour: Record<string, number>) {
  const etats = new Map<string, EtatUnite>();
  for (const [jour, n] of Object.entries(parJour)) {
    for (let i = 0; i < n; i++) etats.set(`${jour}#${i}`, etat(jour));
  }
  return { posables: poses(...etats.keys()), etats, aujourdhui: AUJOURDHUI };
}

it('jours_actifs_avant_aujourd_hui_avec_leurs_decouvertes', () => {
  const jours = joursActifs(
    [
      reponse('a', '2026-10-14'),
      reponse('a', '2026-10-14', false, 5),
      reponse('b', '2026-10-14', true, 9),
      pretestDeTest(900, 'p', true, a('2026-10-14', 20)),
      examenRemisDeTest('cm5r8t23', 901, a('2026-10-15')),
      reponse('a', '2026-10-16'),
      reponse('c', '2026-10-16', true, 3),
      reponse('d', AUJOURDHUI),
      reponse('e', '2026-10-18'),
    ],
    AUJOURDHUI,
  );
  expect(
    jours.map(({ reponses, decouverts }) => [reponses.map((r) => r.unite), decouverts]),
  ).toEqual([
    [['a', 'a', 'b'], 2],
    [['a', 'c'], 1],
  ]);
});

it('jours_actifs_une_faute_a_un_niveau_haut_compte_comme_effort_et_non_comme_decouverte', () => {
  const haute = reponseHauteDeTest(900, 'a', 'discerner', false, a('2026-10-14', 20));
  const jours = joursActifs([haute, reponse('a', '2026-10-15')], AUJOURDHUI);
  expect(jours.map(({ reponses, decouverts }) => [reponses.length, decouverts])).toEqual([
    [1, 0],
    [1, 1],
  ]);
});

it('jours_actifs_les_vingt_et_un_derniers', () => {
  const journal = Array.from({ length: 23 }, (_, i) =>
    reponse(`u${i}`, ajouterJours('2026-09-01', i)),
  );
  const jours = joursActifs(journal, AUJOURDHUI);
  expect(jours.map(({ reponses }) => reponses[0].unite)).toEqual(
    Array.from({ length: 21 }, (_, i) => `u${i + 2}`),
  );
});

it('plafond_vingt_au_moins_pour_qui_debute', () => {
  expect(plafondDuJour([])).toBe(20);
  expect(plafondDuJour([actif(16)])).toBe(20);
  expect(plafondDuJour([actif(17)])).toBe(22);
});

it('plafond_un_jour_bien_rempli_plus_un_quart_sans_compter_deux_fois_un_element', () => {
  // Dix jours : le neuvième, 40, plus un quart ; le jour exceptionnel de 200 ne compte pas.
  const jours = [200, 4, 40, 8, 12, 16, 100, 20, 24, 28].map((n) => actif(n));
  expect(plafondDuJour(jours)).toBe(125);
  expect(plafondDuJour(jours.filter((_, i) => i !== 6))).toBe(250);
  const deuxFois = { reponses: [...journee('2026-10-01', 40), ...journee('2026-10-01', 40)] };
  expect(plafondDuJour([{ ...deuxFois, decouverts: 0 }])).toBe(50);
});

/** L'ordonnanceur de Leitner, espionné. */
const leitner = () =>
  vi.fn((evenements: readonly Evenement[]) => etatsDesUnites(evenements, LEITNER));

function portion(ids: string[], evenements: Evenement[], plafond: number, rejeu = leitner()) {
  const etats = etatsDesUnites(evenements, LEITNER);
  const journal = { etats, evenements, aujourdhui: AUJOURDHUI };
  const rendue = portionDuJour(poses(...ids), journal, rejeu, plafond);
  return rendue && [...rendue];
}

it('portion_aucune_si_tout_tient', () => {
  const journal = ['a', 'b', 'c'].map((id) => reponse(id, '2026-10-10'));
  expect(portion(['a', 'b', 'c'], journal, 3)).toBeUndefined();
  expect(portion(['a', 'b', 'c'], journal, 2)).toEqual(['a', 'b']);
});

it('portion_les_plus_anciennes_echeances_puis_l_ordre_du_cours', () => {
  const journal = [
    reponse('a', '2026-10-12'),
    reponse('b', '2026-10-10'),
    reponse('c', '2026-10-12'),
    reponse('d', '2026-10-08'),
    reponse('pas_due', '2026-10-17'),
  ];
  expect(portion(['c', 'a', 'pas_due', 'neuve', 'b', 'd'], journal, 3)).toEqual(['d', 'b', 'c']);
});

it('portion_ne_change_pas_avec_les_reponses_du_jour', () => {
  const matin = ['a', 'b', 'c'].map((id) => reponse(id, '2026-10-10'));
  const ids = ['a', 'b', 'c', 'neuve', 'z'];
  const rejeu = leitner();
  const apres = [
    ...matin,
    reponse('a', AUJOURDHUI),
    // Découverte et manquée aujourd'hui : due, mais pas ce matin.
    reponse('neuve', AUJOURDHUI, false),
    reponse('z', AUJOURDHUI, false),
  ];
  expect(portion(ids, apres, 2, rejeu)).toEqual(portion(ids, matin, 2));
  // Seules les unités du jour se rejouent, sans leurs réponses du jour.
  expect(rejeu.mock.calls).toEqual([[[matin[0]]]]);
  // Une révision d'avance (pas due ce matin) n'ouvre pas de rattrapage.
  expect(portion(['a', 'b', 'd'], [...matin.slice(0, 2), reponse('d', AUJOURDHUI, false)], 2)).toBe(
    undefined,
  );
});

it('rattrapage_compte_les_jours_avec_les_revisions_habituelles', () => {
  // Un jour actif de 40, dont 10 découverts : portion de 50, 30 révisions habituelles.
  const pour = { ...prevus({}), jours: [actif(40, 10)] };
  // Demain : 20 + 30 = 50, tout tient.
  expect(joursDeRattrapage({ ...pour, reste: 20 })).toBe(1);
  // Demain 51, il en reste 1 ; après-demain 31.
  expect(joursDeRattrapage({ ...pour, reste: 21 })).toBe(2);
  // Vingt de moins chaque jour : 20 × 29 + 20 au dernier jour admis.
  expect(joursDeRattrapage({ ...pour, reste: 600 })).toBe(30);
  expect(joursDeRattrapage({ ...pour, reste: 601 })).toBeUndefined();
});

it('rattrapage_un_jour_charge_compte_pour_ce_qui_y_est_prevu', () => {
  const jours = [actif(40, 10)];
  // Demain, 45 prévues au lieu de 30 : 10 + 45 = 55, il en reste 5.
  expect(joursDeRattrapage({ ...prevus({ '2026-10-18': 45 }), jours, reste: 10 })).toBe(2);
  // Le jour médian de trois, 20 révisions, et non le plus chargé.
  const trois = [actif(20), actif(8), actif(40)];
  expect(joursDeRattrapage({ ...prevus({}), jours: trois, reste: 31 })).toBe(2);
  expect(joursDeRattrapage({ ...prevus({}), jours: trois, reste: 30 })).toBe(1);
});

it('sept_jours_les_echeances_connues_et_le_reste_de_la_veille', () => {
  const pour = prevus({ '2026-10-17': 9, '2026-10-18': 15, '2026-10-19': 3, '2026-10-25': 5 });
  const cours = leCours();
  const vient = joursAVenir({ ...pour, jours: [], reste: 27 }, cours, TOUS);
  expect(vient.map(({ jour, dues }) => [jour, dues])).toEqual([
    ['2026-10-18', 20],
    ['2026-10-19', 20],
    ['2026-10-20', 5],
    ['2026-10-21', 0],
    ['2026-10-22', 0],
    ['2026-10-23', 0],
    ['2026-10-24', 0],
  ]);
  // 42 puis 25 : aucune carte neuve tant que tout ne tient pas ; ensuite, le plafond du cours.
  expect(vient.map(({ neuves }) => neuves)).toEqual([0, 0, 4, 4, 4, 4, 4]);
});

it('sept_jours_un_long_rattrapage_dure_autant_que_la_phrase', () => {
  // Portion de 50, 30 révisions habituelles : 61 de retard se rattrapent le quatrième jour.
  const pour = { ...prevus({ '2026-10-20': 4 }), jours: [actif(40, 10)], reste: 61 };
  expect(joursDeRattrapage(pour)).toBe(4);
  const vient = joursAVenir(pour, leCours(), TOUS);
  // 91, 71, 51, puis 1 et ce qui est connu ce jour-là ; les cartes neuves reviennent alors.
  expect(vient.map(({ dues }) => dues)).toEqual([50, 50, 50, 1, 0, 0, 0]);
  expect(vient.map(({ neuves }) => neuves)).toEqual([0, 0, 0, 4, 4, 4, 4]);
  // Un reste qui tient dans la journée de demain n'y ajoute rien d'inventé.
  expect(joursAVenir({ ...pour, reste: 5 }, leCours(), TOUS)[0].dues).toBe(5);
  // Plus long que ce qui se dit : la portion entière, chaque jour.
  const long = joursAVenir({ ...pour, reste: 5000 }, leCours(), TOUS);
  expect(long.map(({ dues }) => dues)).toEqual([50, 50, 50, 50, 50, 50, 50]);
});

it('sept_jours_sans_planning_les_cartes_neuves_du_choix_s_epuisent', () => {
  const cours = leCours();
  // Le chapitre 2 a cinq cartes directes ; une est vue.
  const etats = new Map([['c2000001', etat('2026-12-01')]]);
  const pour = { ...prevus({}), etats, posables: posablesDuCours(cours), jours: [], reste: 0 };
  const neuves = (choix: Parameters<typeof joursAVenir>[2]) =>
    joursAVenir(pour, cours, choix).map((jour) => jour.neuves);
  expect(neuves({ chapitre: CHAPITRE_2, sens: 'direct' })).toEqual([4, 0, 0, 0, 0, 0, 0]);
  expect(neuves({ chapitre: CHAPITRE_2, sens: 'mix' })).toEqual([4, 4, 1, 0, 0, 0, 0]);
});

/** Le chapitre 1 est ouvert depuis le 14/10 ; le chapitre 2 s'ouvre le 21/10. */
const PLANNING: Planning = {
  etapes: [
    { titre: 'Woche 1', seance: '2026-10-14', genre: 'cours', modules: [CHAPITRE_1] },
    { titre: 'Woche 2', seance: '2026-10-21', genre: 'cours', modules: [CHAPITRE_2] },
  ],
};
const LU: PlanningDuJour = { planning: PLANNING, depart: '2026-10-14', examen: undefined };

it('sept_jours_avec_planning_le_rythme_de_chaque_jour', () => {
  const cours = leCours();
  const pour = { ...prevus({}), jours: [], reste: 0 };
  // Huit directes sur trois jours : 3, 3, 2. Puis cinq sur sept jours : une par jour. Le chapitre
  // choisi ne compte pas.
  const vient = joursAVenir(pour, cours, { chapitre: CHAPITRE_2, sens: 'direct' }, LU);
  expect(vient.map(({ neuves }) => neuves)).toEqual([3, 3, 2, 1, 1, 1, 1]);
  // Les deux sens : quinze cartes en trois jours, au-delà du plafond du cours ; puis dix en sept.
  const deuxSens = joursAVenir(pour, cours, TOUS, LU);
  expect(deuxSens.map(({ neuves }) => neuves)).toEqual([5, 5, 5, 2, 2, 2, 1]);
  // L'examen, le 20/10, borne le rythme avant la prochaine ouverture.
  const presse = joursAVenir(
    pour,
    cours,
    { chapitre: 'tous', sens: 'direct' },
    { ...LU, examen: '2026-10-20' },
  );
  expect(presse[0].neuves).toBe(4);
});

it('sept_jours_les_cartes_neuves_dans_la_place_que_laissent_les_revisions', () => {
  const cours = leCours();
  // Demain, douze révisions sur quinze places : trois cartes neuves au lieu de cinq.
  const pour = { ...prevus({ '2026-10-18': 12 }), jours: [], reste: 0 };
  const etroit = { ...SANS_LIMITE, capacite: 15 };
  expect(prevision(pour, cours, TOUS, etroit, LU).jours[0]).toMatchObject({ dues: 12, neuves: 3 });
  expect(prevision(pour, cours, TOUS, { ...etroit, capacite: 14 }).jours[0].neuves).toBe(2);
  // Plus de révisions que de places : aucune carte neuve, et les révisions restent.
  const plein = { ...SANS_LIMITE, capacite: 10 };
  for (const lu of [LU, undefined]) {
    expect(prevision(pour, cours, TOUS, plein, lu).jours[0]).toMatchObject({ dues: 12, neuves: 0 });
  }
});

it('sept_jours_ce_que_la_journee_donnera_encore_n_est_plus_a_venir', () => {
  const pour = { ...prevus({}), jours: [], reste: 0 };
  const prevues = new Set(['c1000001', 'c1000002', 'c1000003']);
  // Il reste douze cartes de l'étape pour trois jours.
  const vient = prevision(pour, leCours(), TOUS, { ...SANS_LIMITE, prevues }, LU);
  expect(vient.jours.map(({ neuves }) => neuves)).toEqual([4, 4, 4, 2, 2, 2, 1]);
});

it('sept_jours_le_premier_retour_des_cartes_neuves_se_compte', () => {
  // Chaque carte neuve, supposée réussie le jour prévu, revient deux jours après (U1-D6) : les trois
  // d'aujourd'hui après-demain, puis celles de chaque jour à venir.
  const pour = { ...prevus({}), jours: [], reste: 0 };
  const prevues = new Set(['c1000001', 'c1000002', 'c1000003']);
  const vient = (premierRetour: PourPrevoir['premierRetour'], capacite = 1000) =>
    prevision(
      { ...pour, premierRetour },
      leCours(),
      TOUS,
      { ...SANS_LIMITE, capacite, prevues },
      LU,
    ).jours;
  expect(vient(() => 2).map(({ dues }) => dues)).toEqual([0, 3, 4, 4, 4, 2, 2]);
  expect(vient(() => 2).map(({ neuves }) => neuves)).toEqual([4, 4, 4, 2, 2, 2, 1]);
  // Sans retour connu, rien ne s'ajoute : ni sans la fonction, ni pour une carte qu'elle ignore.
  expect(vient(undefined).map(({ dues }) => dues)).toEqual([0, 0, 0, 0, 0, 0, 0]);
  expect(vient(() => undefined).map(({ dues }) => dues)).toEqual([0, 0, 0, 0, 0, 0, 0]);
  // Chaque carte a son retour : une seule des trois d'aujourd'hui revient demain.
  const uneDemain = vient((id) => (id === 'c1000002' ? 1 : undefined));
  expect(uneDemain.map(({ dues }) => dues)).toEqual([1, 0, 0, 0, 0, 0, 0]);
  // Les cartes neuves de chaque jour à venir ont le leur aussi, à leur nom.
  const aVenir = vient((id) => (typeof id === 'string' && !prevues.has(id) ? 1 : undefined));
  expect(aVenir.map(({ dues }) => dues)).toEqual([0, 4, 4, 4, 2, 2, 2]);
  // Ces retours prennent la place des cartes neuves : quatre places, trois retours, une carte.
  expect(vient(() => 1, 4).slice(0, 2)).toMatchObject([
    { dues: 3, neuves: 1 },
    { dues: 1, neuves: 3 },
  ]);
});

it('sept_jours_le_rattrapage_ajoute_le_retard', () => {
  const pour = { ...prevus({}), jours: [], reste: 0, aujourdhui: '2026-10-21' };
  const premier = (but: 'cours' | 'rattrapage') =>
    prevision(pour, leCours(), TOUS, { ...SANS_LIMITE, but }, LU).jours[0].neuves;
  // Dix cartes de l'étape 2 sur six jours, et quinze de l'étape 1.
  expect(premier('cours')).toBe(2);
  expect(premier('rattrapage')).toBe(5);
});

it('ce_qui_manquera_a_l_etape_suivante', () => {
  const pour = { ...prevus({}), jours: [], reste: 0 };
  const manquent = (capacite: number, lu?: PlanningDuJour, plus: Partial<PourPrevoir> = {}) =>
    prevision({ ...pour, ...plus }, leCours(), TOUS, { ...SANS_LIMITE, capacite }, lu).manquent;
  // Quinze cartes et trois jours avant le 21 : tout tient à cinq par jour, neuf à trois par jour.
  expect(manquent(5, LU)).toBe(0);
  expect(manquent(3, LU)).toBe(6);
  // L'examen, le 20, arrive avant : deux jours.
  expect(manquent(3, { ...LU, examen: '2026-10-20' })).toBe(9);
  // Un retard met les cartes neuves en pause demain, et prend une place après-demain.
  expect(manquent(5, LU, { reste: 21 })).toBe(6);
  // Sans planning, ou sans étape en cours, rien ne se dit.
  expect(manquent(0)).toBe(0);
  expect(manquent(0, LU, { aujourdhui: '2026-10-13' })).toBe(0);
});

it('ce_qui_manquera_a_une_etape_plus_longue_que_les_jours_montres', () => {
  const loin = {
    ...LU,
    planning: { etapes: [PLANNING.etapes[0], { ...PLANNING.etapes[1], seance: '2026-10-28' }] },
  };
  const pour = { ...prevus({}), jours: [], reste: 0 };
  // Dix jours pleins, une carte par jour.
  const vient = prevision(pour, leCours(), TOUS, { ...SANS_LIMITE, capacite: 1 }, loin);
  expect(vient.manquent).toBe(5);
  expect(vient.jours).toHaveLength(7);
});

it('capacite_du_jour_au_rythme_de_la_personne_ou_a_huit_secondes', () => {
  expect(capaciteDuJour(30)).toBe(225);
  expect(capaciteDuJour(30, undefined)).toBe(225);
  expect(capaciteDuJour(15, 20)).toBe(45);
  // Un élément de plus ne tient pas en entier.
  expect(capaciteDuJour(15, 16.1)).toBe(55);
});

it('capacite_habituelle_la_portion_ou_trente_minutes_si_l_habitude_est_plus_courte', () => {
  // Personne d'habitude : trente minutes, à huit secondes par élément.
  expect(capaciteHabituelle([])).toBe(225);
  // Deux cents éléments par jour, un toutes les vingt secondes : trente minutes n'en tiennent que
  // quatre-vingt-dix, la journée garde sa portion de 250.
  const plein = { reponses: journee('2026-10-01', 200, 20), decouverts: 0 };
  expect(capaciteHabituelle([plein])).toBe(250);
  // Cinquante éléments, un toutes les vingt secondes : trente minutes, à ce rythme.
  const court = { reponses: journee('2026-10-01', 50, 20), decouverts: 0 };
  expect(capaciteHabituelle([court])).toBe(91);
});

it('secondes_par_element_sans_les_pauses', () => {
  // 50 éléments à 6 s l'un de l'autre : 49 écarts.
  const regulier = { reponses: journee('2026-10-01', 50, 6), decouverts: 0 };
  expect(secondesParElement([regulier])).toBeCloseTo((49 * 6) / 50);
  // Une pause de 121 s ne compte pas, une de 120 s compte. Deux jours ne se touchent pas.
  const apres = (secondes: number) => ({
    reponses: [
      ...journee('2026-10-02', 25, 2),
      reponse('fin', '2026-10-02', true, 48 + secondes),
      ...journee('2026-10-02', 0),
    ],
    decouverts: 0,
  });
  expect(secondesParElement([apres(121), apres(121)])).toBeCloseTo(96 / 52);
  expect(secondesParElement([apres(120), apres(120)])).toBeCloseTo((96 + 240) / 52);
});

it('secondes_par_element_inconnues_sous_cinquante_elements', () => {
  const jour = (n: number) => ({ reponses: journee('2026-10-01', n), decouverts: 0 });
  expect(secondesParElement([jour(49)])).toBeUndefined();
  expect(secondesParElement([jour(25), jour(25)])).toBeCloseTo(48 / 50);
  // Que des pauses entre les réponses : aucun rythme ne se lit, et surtout pas zéro.
  const espacees = { reponses: journee('2026-10-01', 50, 121), decouverts: 0 };
  expect(secondesParElement([espacees])).toBeUndefined();
});

function effort(evenements: Evenement[], sens: 'mix' | 'direct', lu = LU, aujourdhui = AUJOURDHUI) {
  const etats = etatsDesUnites(evenements, LEITNER);
  return effortDuJour(leCours(), { etats, evenements, aujourdhui }, sens, lu);
}

it('effort_les_cartes_de_l_etape_en_cours_avant_l_ouverture_suivante', () => {
  // Huit directes en quatre jours, puis quinze dans les deux sens, au-delà du plafond du cours.
  expect(effort([], 'direct')).toEqual({
    etape: 'Woche 1',
    restantes: 8,
    parJour: 2,
    avant: '2026-10-21',
  });
  expect(effort([], 'mix')).toMatchObject({ restantes: 15, parJour: 4 });
  expect(effort([], 'mix', { ...LU, examen: '2026-10-19' })).toMatchObject({
    parJour: 8,
    avant: '2026-10-19',
  });
});

it('effort_ne_baisse_pas_pendant_la_journee', () => {
  const vues = [reponse('c1000001', AUJOURDHUI), reponse('c1000002', AUJOURDHUI, false)];
  expect(effort(vues, 'direct')).toMatchObject({ restantes: 6, parJour: 2 });
  // Quatre vues aujourd'hui : l'effort du matin reste, 8 en quatre jours, et non 4 en quatre.
  const moitie = [1, 2, 3, 4].map((n) => reponse(`c100000${n}`, AUJOURDHUI));
  expect(effort(moitie, 'direct')).toMatchObject({ restantes: 4, parJour: 2 });
  // Une carte d'une autre étape n'y compte pas ; une carte vue hier n'est plus à voir.
  const autres = [reponse('c2000001', AUJOURDHUI), reponse('c1000001', '2026-10-16')];
  expect(effort(autres, 'direct')).toMatchObject({ restantes: 7, parJour: 2 });
});

it('effort_aucun_sans_etape_en_cours_ou_sans_carte', () => {
  expect(effort([], 'direct', LU, '2026-10-13')).toBeUndefined();
  const [premiere] = PLANNING.etapes;
  const vide = { ...LU, planning: { etapes: [{ ...premiere, modules: ['sc000001'] }] } };
  expect(effort([], 'direct', vide)).toBeUndefined();
});

const libreLe =
  (...jours: string[]) =>
  (jour: string) =>
    jours.includes(jour);

it('sept_jours_un_jour_libre_est_vide_et_passe_ce_qui_est_du_au_suivant', () => {
  const cours = leCours();
  // Quinze cartes avant le 21 : demain libre, il reste deux jours, huit par jour puis sept.
  const pour = { ...prevus({ '2026-10-18': 6, '2026-10-19': 3 }), jours: [], reste: 2 };
  const vient = joursAVenir({ ...pour, libre: libreLe('2026-10-18') }, cours, TOUS, LU);
  expect(vient.slice(0, 4)).toEqual([
    { jour: '2026-10-18', dues: 0, neuves: 0, libre: true },
    { jour: '2026-10-19', dues: 11, neuves: 8, libre: false },
    { jour: '2026-10-20', dues: 0, neuves: 7, libre: false },
    { jour: '2026-10-21', dues: 0, neuves: 2, libre: false },
  ]);
  // Sans planning, il est vide aussi.
  const sans = joursAVenir({ ...pour, libre: libreLe('2026-10-18') }, cours, TOUS);
  expect(sans.map(({ neuves }) => neuves)).toEqual([0, 4, 4, 4, 4, 4, 4]);
});

it('ce_qui_manquera_malgre_une_pause', () => {
  const pour = { ...prevus({}), jours: [], reste: 0 };
  const manquent = (libre?: (jour: string) => boolean) =>
    prevision({ ...pour, libre }, leCours(), TOUS, { ...SANS_LIMITE, capacite: 6 }, LU).manquent;
  // Quinze cartes avant le 21, six par jour au plus : trois jours suffisent, un seul en laisse neuf.
  expect(manquent()).toBe(0);
  expect(manquent(libreLe('2026-10-18', '2026-10-19'))).toBe(9);
});

it('rattrapage_un_jour_libre_ne_rattrape_rien', () => {
  // Portion de 50, 30 révisions habituelles : le quatrième jour (plus haut), sans jour libre.
  const pour = { ...prevus({}), jours: [actif(40, 10)], reste: 61 };
  expect(joursDeRattrapage(pour)).toBe(4);
  // Demain libre : rien ne s'y fait, et aucune réponse n'y fait naître de révision.
  expect(joursDeRattrapage({ ...pour, libre: libreLe('2026-10-18') })).toBe(5);
  // Vingt révisions connues ce jour-là s'ajoutent au retard : 81, 61, 41 puis 21 et 1.
  const charge = { ...pour, ...prevus({ '2026-10-18': 20 }), libre: libreLe('2026-10-18') };
  expect(joursDeRattrapage(charge)).toBe(6);
});

it('effort_compte_sur_les_jours_de_revision', () => {
  const effort = (libre?: (jour: string) => boolean) =>
    effortDuJour(
      leCours(),
      { etats: new Map(), evenements: [], aujourdhui: AUJOURDHUI, libre },
      'mix',
      LU,
    )?.parJour;
  // Quinze cartes du 17 au 20 : quatre jours, puis deux.
  expect(effort()).toBe(4);
  expect(effort(libreLe('2026-10-18', '2026-10-19'))).toBe(8);
});
