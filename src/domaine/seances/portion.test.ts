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
import { NIVEAUX_HAUTS } from '../niveaux.js';
import { type EtatUnite, etatsDesUnites } from '../progression/etat.js';
import type { CransDe } from '../progression/niveaux.js';
import { type Memoires, memoiresDe, ordonnanceurDe } from '../progression/ordonnanceur.js';
import { type Posable, posablesDuCours } from './heute.js';
import { journeeDuMatin } from './journee.js';
import { neuvesDuJour } from './neuves.js';
import {
  capaciteDuJour,
  capaciteHabituelle,
  effortDuJour,
  type JourActif,
  joursActifs,
  matinDuJour,
  type PourPrevoir,
  petitePortion,
  plafondDuJour,
  portionDuJour,
  prevision,
  secondesParElement,
  tailleDuJour,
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

/** Dans combien de jours le retard est rattrapé, dans un cours sans planning. */
const joursDeRattrapage = (pour: PourPrevoir) =>
  prevision(pour, leCours(), TOUS, SANS_LIMITE).rattrapage;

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
  const rendue = portionDuJour(matinDuJour(poses(...ids), journal, rejeu), journal, plafond);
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

/** Un cours tout en FSRS (M25-D6) : la portion, les états du journal, et les mémoires, espionnées. */
function portionFsrs(
  ids: string[],
  evenements: Evenement[],
  plafond: number,
  options: { examen?: string; cransDe?: CransDe } = {},
) {
  const { examen, cransDe } = options;
  const reglages = {
    leitner: LEITNER,
    memoire: { algorithme: 'fsrs', retention: 0.9, examen } as const,
    cransDe,
  };
  const rejeu = ordonnanceurDe(reglages);
  const memoires = vi.fn(memoiresDe(reglages) as Memoires);
  const journal = { etats: rejeu(evenements), evenements, aujourdhui: AUJOURDHUI };
  const matin = matinDuJour(poses(...ids), journal, rejeu);
  const rendue = portionDuJour(matin, journal, plafond, memoires);
  const parEcheance = portionDuJour(matin, journal, plafond);
  const echeances = ids.map((id) => journal.etats.get(id)?.echeance);
  return {
    portion: rendue && [...rendue],
    parEcheance: parEcheance && [...parEcheance],
    echeances,
    memoires,
  };
}

/**
 * Une carte sue trois fois à l'échéance, la dernière le `jour` : FSRS lui laisse 46 jours de
 * stabilité, et la ferait revenir 46 jours après.
 */
const solide = (unite: string, jour: string) => [
  reponse(unite, ajouterJours(jour, -13)),
  reponse(unite, ajouterJours(jour, -11)),
  reponse(unite, jour),
];

/** Sue trois fois, la dernière le 14 août, due depuis le 29 septembre : 64 jours pour 46 (1,4). */
const SOLIDE = () => solide('solide', '2026-08-14');
/** Sue une fois le 9 octobre, due depuis le 11 : 8 jours pour 2,3 de stabilité (3,5). */
const FRAGILE = () => [reponse('fragile', '2026-10-09')];
/** Sue trois fois puis manquée hier : la faute lui laisse près de trois jours de stabilité (0,4). */
const MURE_MANQUEE = () => [...solide('mure', '2026-08-14'), reponse('mure', '2026-10-16', false)];

it('petite_portion_les_plus_anciennes_de_la_portion_puis_celles_des_autres', () => {
  const matin = {
    dues: poses('a', 'b', 'c', 'd', 'e'),
    etats: new Map([
      ['a', etat('2026-10-14')],
      ['b', etat('2026-10-16')],
      ['c', etat('2026-10-13')],
      ['d', etat('2026-10-15')],
      ['e', etat('2026-10-12')],
    ]),
  };
  const petite = (places: number, portion?: ReadonlySet<string>) => {
    const ids = petitePortion(matin, places, portion);
    return ids && [...ids];
  };
  // La portion a trois révisions : deux places prennent ses plus anciennes échéances.
  const portion = new Set(['a', 'b', 'd']);
  expect(petite(2, portion)).toEqual(['a', 'd']);
  // Quatre places : ses trois, puis la plus ancienne des autres.
  expect(petite(4, portion)).toEqual(['a', 'd', 'b', 'e']);
  // Sans portion, les plus anciennes de toutes ; et rien à choisir quand tout tient.
  expect(petite(2)).toEqual(['e', 'c']);
  expect(petite(5, portion)).toBeUndefined();
  expect(petite(6)).toBeUndefined();
});

it('portion_fsrs_les_plus_fragiles_d_abord', () => {
  const journal = [...SOLIDE(), ...FRAGILE()];
  const { portion, parEcheance, echeances } = portionFsrs(['solide', 'fragile'], journal, 1);
  expect(echeances).toEqual(['2026-09-29', '2026-10-11']);
  expect(portion).toEqual(['fragile']);
  // Sans mémoires, l'ordre d'avant : la plus ancienne échéance.
  expect(parEcheance).toEqual(['solide']);
});

it('portion_fsrs_une_faute_de_la_veille_se_classe_par_la_stabilite_qu_elle_laisse', () => {
  const journal = [
    ...MURE_MANQUEE(),
    ...SOLIDE(),
    ...FRAGILE(),
    // Découverte et manquée hier : un jour pour 0,2 de stabilité (4,7), la plus fragile de toutes.
    reponse('manquee', '2026-10-16', false),
  ];
  const ids = ['mure', 'solide', 'fragile', 'manquee'];
  const trois = portionFsrs(ids, journal, 3);
  expect(trois.echeances).toEqual(['2026-10-16', '2026-09-29', '2026-10-11', '2026-10-16']);
  expect(trois.portion).toEqual(['manquee', 'fragile', 'solide']);
  expect(trois.parEcheance).toEqual(['solide', 'fragile', 'mure']);
  expect(portionFsrs(ids, journal, 1).portion).toEqual(['manquee']);
  // Deux appareils reçoivent le même journal dans un autre ordre : la même portion.
  expect(portionFsrs(ids, [...journal].reverse(), 3).portion).toEqual(trois.portion);
});

it('portion_fsrs_une_faute_de_la_veille_passe_entre_deux_notions_bornees', () => {
  // Deux notions, bornées à trois semaines par leurs niveaux, encadrent la carte manquée hier, à un
  // jour pour près de trois (0,3) : 23 jours pour 46 (0,5), et 23 pour 155 (0,1). Sans la faute, la
  // carte passerait devant les deux (1,4) ; avec la stabilité d'avant la faute, derrière (0,02).
  const cransDe: CransDe = (unite) => (unite === 'mure' ? [] : NIVEAUX_HAUTS);
  const tresSolide = [reponse('tenue', '2026-08-11'), ...solide('tenue', '2026-08-24')];
  const journal = [
    ...solide('moyenne', '2026-09-24'),
    ...MURE_MANQUEE(),
    ...tresSolide,
    reponse('tenue', '2026-09-24'),
  ];
  const { portion, echeances } = portionFsrs(['tenue', 'mure', 'moyenne'], journal, 2, { cransDe });
  expect(echeances).toEqual(['2026-10-15', '2026-10-16', '2026-10-15']);
  expect(portion).toEqual(['moyenne', 'mure']);
});

it('portion_fsrs_une_faute_haute_de_la_veille_se_classe_par_la_memoire_d_avant', () => {
  // La faute à un niveau haut n'arrive pas à la mémoire (N3-D6) : la notion revient le lendemain,
  // avec ses 64 jours pour 46 de stabilité (1,4), et non un jour pour 46.
  const journal = [
    ...solide('notion', '2026-08-14'),
    reponseHauteDeTest(++rang, 'notion', 'discerner', false, a('2026-10-16')),
    ...MURE_MANQUEE(),
  ];
  const { portion, parEcheance, echeances } = portionFsrs(['mure', 'notion'], journal, 1);
  expect(echeances).toEqual(['2026-10-16', '2026-10-17']);
  expect(portion).toEqual(['notion']);
  expect(parEcheance).toEqual(['mure']);
});

it('portion_fsrs_une_notion_bornee_se_classe_par_sa_memoire', () => {
  // Sue trois fois, la notion reviendrait 46 jours après le 24 septembre : ses niveaux la ramènent
  // à trois semaines, le 15 octobre (N3-D5). 23 jours pour 46 de stabilité (0,5) : elle passe après
  // la carte sue une fois le 14 octobre, due le 16, à 3 jours pour 2,3 (1,3).
  const cransDe: CransDe = (unite) => (unite === 'notion' ? NIVEAUX_HAUTS : []);
  const journal = [...solide('notion', '2026-09-24'), reponse('recente', '2026-10-14')];
  const options = { cransDe };
  const { portion, parEcheance, echeances } = portionFsrs(
    ['notion', 'recente'],
    journal,
    1,
    options,
  );
  expect(echeances).toEqual(['2026-10-15', '2026-10-16']);
  expect(portion).toEqual(['recente']);
  expect(parEcheance).toEqual(['notion']);
});

it('portion_fsrs_une_derniere_revision_avancee_passe_apres_les_fragiles', () => {
  // L'examen du 25 octobre ramène la carte solide dans ses trois dernières semaines, le 8 (M19-D1) :
  // 33 jours pour 46 de stabilité (0,7), derrière la carte fragile, due le 11.
  const journal = [...solide('vieille', '2026-09-14'), ...FRAGILE()];
  const options = { examen: '2026-10-25' };
  const { portion, parEcheance, echeances } = portionFsrs(
    ['vieille', 'fragile'],
    journal,
    1,
    options,
  );
  expect(echeances).toEqual(['2026-10-08', '2026-10-11']);
  expect(portion).toEqual(['fragile']);
  expect(parEcheance).toEqual(['vieille']);
});

it('portion_fsrs_a_rapport_egal_la_plus_ancienne_echeance_puis_l_ordre_du_cours', () => {
  // Le même passé, donc le même rapport ; la dernière révision tire un jour par carte : le 11
  // octobre pour l'une, le 8 pour l'autre.
  const tirees = [...solide('robuste', '2026-09-14'), ...solide('vieille', '2026-09-14')];
  const options = { examen: '2026-10-25' };
  const parJour = portionFsrs(['robuste', 'vieille'], tirees, 1, options);
  expect(parJour.echeances).toEqual(['2026-10-11', '2026-10-08']);
  expect(parJour.portion).toEqual(['vieille']);
  // Le même passé et la même échéance : l'ordre du cours.
  const jumelles = [...solide('b', '2026-08-14'), ...solide('a', '2026-08-14')];
  expect(portionFsrs(['b', 'a'], jumelles, 1).portion).toEqual(['b']);
  expect(portionFsrs(['a', 'b'], jumelles, 1).portion).toEqual(['a']);
});

it('portion_fsrs_une_reponse_datee_du_lendemain_ne_compte_pas', () => {
  // Un autre appareil, dont l'horloge avance : sa réponse n'est pas du matin.
  const journal = [...SOLIDE(), ...FRAGILE(), reponse('fragile', '2026-10-18')];
  expect(portionFsrs(['solide', 'fragile'], journal, 1).portion).toEqual(['fragile']);
});

it('portion_fsrs_ne_rejoue_que_les_dues_du_matin_et_seulement_si_la_journee_deborde', () => {
  const duMatin = [...SOLIDE(), ...FRAGILE()];
  const journal = [
    ...duMatin,
    // Sue hier : pas due ce matin.
    reponse('pas_due', '2026-10-16'),
    reponse('fragile', AUJOURDHUI),
    reponse('neuve', AUJOURDHUI, false),
  ];
  const ids = ['solide', 'fragile', 'pas_due', 'neuve'];
  const deborde = portionFsrs(ids, journal, 1);
  expect(deborde.portion).toEqual(['fragile']);
  // Les mémoires ne reçoivent que les réponses d'avant aujourd'hui des unités dues ce matin.
  expect(deborde.memoires.mock.calls).toEqual([[duMatin]]);
  // Tout tient : rien ne se rejoue.
  const tient = portionFsrs(ids, journal, 2);
  expect(tient.portion).toBeUndefined();
  expect(tient.memoires).not.toHaveBeenCalled();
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
  // Pas davantage dans une étape de six semaines, que la prévision mène pourtant jusqu'au bout.
  const [ouverte, suivante] = PLANNING.etapes;
  const planning = { etapes: [ouverte, { ...suivante, seance: '2026-11-28' }] };
  const longue = prevision({ ...pour, reste: 601 }, leCours(), TOUS, SANS_LIMITE, {
    ...LU,
    planning,
  });
  expect(longue.rattrapage).toBeUndefined();
});

it('la_prevision_ne_va_pas_plus_loin_que_les_jours_montres_et_le_rattrapage', () => {
  // Sans planning, chaque jour prévu demande une fois s'il est libre.
  const demandes = (reste: number) => {
    const libre = vi.fn(() => false);
    joursDeRattrapage({ ...prevus({}), jours: [actif(40, 10)], reste, libre });
    return libre.mock.calls.length;
  };
  expect(demandes(0)).toBe(7);
  expect(demandes(181)).toBe(10);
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

/** Le même planning, avec une date d'examen : une part de la journée se garde à l'étape (M25-D2). */
const AVEC_EXAMEN: PlanningDuJour = { ...LU, examen: '2026-12-01' };
const choisie = (n: number) => ({ ordinaire: n, chargee: n, garde: true });

it('sept_jours_un_jour_qui_deborde_garde_la_part_de_l_etape', () => {
  // Demain vingt-huit révisions pour trente places, dont cinq gardées aux quinze cartes de l'étape,
  // sur trois jours : vingt-cinq révisions, et trois attendent le lendemain.
  const pour = { ...prevus({ '2026-10-18': 28 }), jours: [], reste: 0 };
  const vient = (places: number, plus: Partial<PourPrevoir> = {}, lu = AVEC_EXAMEN) =>
    prevision(
      { ...pour, taille: choisie(places), ...plus },
      leCours(),
      TOUS,
      { ...SANS_LIMITE, capacite: places, but: 'rattrapage' },
      lu,
    );
  const trente = vient(30);
  // Les vingt-cinq faites demain reviendront, et la barre du surlendemain n'en sait rien : au-delà de
  // demain, une estimation (M25-D11).
  expect(trente.jours.map(({ dues }) => dues)).toEqual([25, 3, 0, 0, 0, 0, 0]);
  // Le 21, l'étape suivante : dix cartes sur sept jours.
  expect(trente.jours.map(({ neuves }) => neuves)).toEqual([5, 5, 5, 2, 2, 2, 1]);
  expect(trente.manquent).toBe(0);
  // Tout tient à trente-trois : rien n'attend.
  expect(vient(33).jours[0]).toMatchObject({ dues: 28, neuves: 5 });
  // Douze places : quatre gardées, le tiers, et non les cinq du rythme. Le lendemain, il reste
  // vingt révisions et onze cartes sur deux jours.
  const douze = vient(12);
  expect(douze.jours.slice(0, 4).map(({ dues }) => dues)).toEqual([8, 8, 8, 4]);
  expect(douze.jours.slice(0, 3).map(({ neuves }) => neuves)).toEqual([4, 4, 4]);
  expect(douze.manquent).toBe(3);
  // Sans la taille d'une journée qui garde une part, la portion de vingt, et aucune carte neuve.
  const sans = vient(30, { taille: undefined });
  expect(sans.jours[0]).toMatchObject({ dues: 20, neuves: 0 });
  expect(sans.rattrapage).toBe(2);
});

it('sept_jours_un_temps_plus_court_que_l_habitude_n_invente_pas_de_retard', () => {
  // Trente révisions un jour habituel, douze places choisies, cinq révisions connues demain et trois
  // après-demain : tout tient, avant la journée comme après elle.
  const pour = {
    ...prevus({ '2026-10-18': 5, '2026-10-19': 3 }),
    jours: [actif(40, 10)],
    taille: choisie(12),
  };
  const vient = (reste: number) =>
    prevision({ ...pour, reste }, leCours(), TOUS, { ...SANS_LIMITE, capacite: 12 }, AVEC_EXAMEN);
  expect(vient(0).jours.map(({ dues }) => dues)).toEqual([5, 3, 0, 0, 0, 0, 0]);
  expect(vient(0).rattrapage).toBe(0);
  // Une seule attend ce soir : c'est un retard, qu'un jour habituel ne rattrape pas en douze places.
  // Quatre places gardées par jour, puis deux, et une seule le dernier.
  expect(vient(1).jours.map(({ dues }) => dues)).toEqual([8, 8, 8, 10, 10, 10, 11]);
  expect(vient(1).rattrapage).toBeUndefined();
});

it('sept_jours_qui_remplit_son_temps_choisi_n_a_pas_de_duree_promise', () => {
  // Quarante-cinq révisions un jour habituel, le temps choisi entier : rien ne dit que le retard baisse
  // d'un jour à l'autre, et aucune durée ne se dit (M20-D5). À quarante, il baisse de cinq par jour.
  const dans = (elements: number) =>
    prevision(
      { ...prevus({}), jours: [actif(elements)], reste: 9, taille: choisie(45) },
      leCours(),
      TOUS,
      { ...SANS_LIMITE, capacite: 45 },
      SANS_CARTE,
    ).rattrapage;
  expect(dans(45)).toBeUndefined();
  expect(dans(40)).toBe(2);
});

it('sept_jours_un_retard_se_rattrape_a_cote_de_la_part_gardee', () => {
  // Trente révisions par jour, quarante places, dont cinq gardées : cinq de moins chaque jour.
  const pour = { ...prevus({}), jours: [actif(40, 10)], reste: 8, taille: choisie(40) };
  const limites = { ...SANS_LIMITE, capacite: 40 };
  const vient = prevision(pour, leCours(), TOUS, limites, AVEC_EXAMEN);
  expect(vient.rattrapage).toBe(2);
  expect(vient.jours.slice(0, 3).map(({ dues }) => dues)).toEqual([35, 3, 0]);
});

it('sept_jours_a_une_etape_sans_carte_un_jour_qui_deborde_ne_garde_rien', () => {
  // Seize cartes à rattraper, et trente-et-une révisions demain pour trente places.
  const pour = { ...prevus({ '2026-10-18': 31 }), jours: [], reste: 0, taille: choisie(30) };
  const limites = { ...SANS_LIMITE, capacite: 30 };
  const [demain] = prevision(pour, leCours(), TOUS, limites, SANS_CARTE).jours;
  expect(demain).toMatchObject({ dues: 30, neuves: 0 });
});

it('sept_jours_la_journee_finie_les_revisions_de_demain_sont_connues', () => {
  // Trente révisions un jour habituel. Dix attendent, et cinq sont prévues demain, pour trente places.
  const pour = {
    ...prevus({ [AUJOURDHUI]: 10, '2026-10-18': 5 }),
    jours: [actif(40, 10)],
    reste: 10,
    taille: choisie(30),
  };
  const direct = { chapitre: 'tous', sens: 'direct' } as const;
  const demain = (plus: Partial<PourPrevoir> = {}, prevues: string[] = [], lu = AVEC_EXAMEN) => {
    const limites = { ...SANS_LIMITE, capacite: 30, prevues: new Set(prevues) };
    const vient = prevision({ ...pour, ...plus }, leCours(), direct, limites, lu);
    return [vient.jours[0].dues, vient.rattrapage];
  };
  // Rien n'est plus prévu aujourd'hui : quinze demain, qui tiennent.
  expect(demain()).toEqual([15, 1]);
  // Une révision ou une carte neuve encore à faire : ses retours ne sont pas connus, et la journée
  // de demain compte au moins les trente d'un jour habituel. Trois places y restent à l'étape.
  expect(demain({ reste: 9 })).toEqual([27, undefined]);
  expect(demain({}, ['c1000001'])).toEqual([27, undefined]);
  // Seule celle de demain est sûre : après, un jour habituel ne tient jamais dans douze places.
  expect(demain({ taille: choisie(12) })).toEqual([9, undefined]);
  // Là où aucune part ne se garde, le compte d'avant.
  expect(demain({ taille: undefined })).toEqual([15, 1]);
  expect(demain({ taille: { ...choisie(30), garde: false } })).toEqual([30, undefined]);
});

it('la_barre_de_demain_s_ecarte_quand_l_habitude_change', () => {
  // Sans temps choisi, la journée vient de l'habitude (M25-D11). Vingt-quatre éléments un jour actif :
  // trente places, dont cinq gardées, et quarante révisions attendent demain.
  const habitude = [actif(24)];
  const taille = (jours: JourActif[]) => tailleDuJour(jours, null, AVEC_EXAMEN);
  const pour = { ...prevus({ '2026-10-18': 40 }), jours: habitude, reste: 0 };
  const limites = { ...SANS_LIMITE, capacite: 30 };
  const [demain] = prevision(
    { ...pour, taille: taille(habitude) },
    leCours(),
    TOUS,
    limites,
    AVEC_EXAMEN,
  ).jours;
  expect(demain).toMatchObject({ dues: 25, neuves: 5 });
  // Demain matin, aujourd'hui est un jour actif de plus. Pareil au premier, la barre disait juste ;
  // plus rempli, la journée est plus grande qu'elle ne le disait.
  const revisions = (duJour: number) => journeeDuMatin(40, 5, taille([...habitude, actif(duJour)]));
  expect(revisions(24)).toEqual({ revisions: 25, gardees: 5 });
  expect(revisions(28)).toEqual({ revisions: 30, gardees: 5 });
});

it('taille_du_jour_le_temps_choisi_ou_la_journee_habituelle', () => {
  // Quarante éléments un jour bien rempli : une portion de cinquante.
  const jours = [actif(40)];
  expect(tailleDuJour(jours, null, AVEC_EXAMEN)).toEqual({
    ordinaire: 225,
    chargee: 50,
    garde: true,
  });
  // Quinze minutes, à huit secondes : la même taille, que le jour soit chargé ou non.
  expect(tailleDuJour(jours, 15, AVEC_EXAMEN)).toEqual(choisie(112));
  // Deux heures, bien plus que l'habitude : la place est là dès le jour même.
  expect(tailleDuJour(jours, 120, AVEC_EXAMEN)).toEqual(choisie(900));
  // Au rythme de la personne : un élément toutes les vingt secondes.
  const lent = { reponses: journee('2026-10-01', 50, 20), decouverts: 0 };
  expect(tailleDuJour([lent], 15, AVEC_EXAMEN)).toEqual(choisie(45));
  // Sans date d'examen, ou sans planning : la portion, quel que soit le temps choisi.
  const portion = { ordinaire: 50, chargee: 50, garde: false };
  expect(tailleDuJour(jours, 15, LU)).toEqual(portion);
  expect(tailleDuJour(jours, null, undefined)).toEqual(portion);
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
    rattrapage: false,
  });
  expect(effort([], 'mix')).toMatchObject({ restantes: 15, parJour: 4 });
  // Une date d'examen, après l'ouverture suivante, n'en fait pas un rattrapage : l'étape a ses cartes.
  expect(effort([], 'mix', { ...LU, examen: '2026-12-01' })).toMatchObject({
    restantes: 15,
    rattrapage: false,
  });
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
  // Une dernière étape sans carte, même avec une date d'examen : rien ne la suit (M25-D2).
  expect(effort([], 'direct', { ...vide, examen: '2026-12-01' })).toBeUndefined();
});

it('effort_une_etape_dont_toutes_les_cartes_sont_vues_le_dit', () => {
  const vues = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => reponse(`c100000${n}`, '2026-10-15'));
  expect(effort(vues, 'direct')).toMatchObject({ restantes: 0, rattrapage: false });
});

/**
 * Une étape sans carte, le 16/10, entre deux ouvertures (M25-D1) : les chapitres 1 et 2 sont ouverts,
 * le schéma s'ouvre le 21/10, et le cours a une date d'examen.
 */
const SANS_CARTE: PlanningDuJour = {
  planning: {
    etapes: [
      { titre: 'Woche 1', seance: '2026-10-07', genre: 'cours', modules: [CHAPITRE_1] },
      { titre: 'Woche 2', seance: '2026-10-14', genre: 'cours', modules: [CHAPITRE_2] },
      { titre: 'Woche 3', seance: '2026-10-16', genre: 'revision', modules: ['ex000001'] },
      { titre: 'Woche 4', seance: '2026-10-21', genre: 'cours', modules: ['sc000001'] },
    ],
  },
  depart: '2026-10-07',
  examen: '2026-12-01',
};

/** Les treize cartes directes des deux chapitres ouverts. */
const DIRECTES = [
  ...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => `c100000${n}`),
  ...[1, 2, 3, 4, 5].map((n) => `c200000${n}`),
];

it('effort_une_etape_sans_carte_qu_une_autre_suit_compte_tout_ce_qui_est_ouvert', () => {
  // Treize directes des deux chapitres, sur les quatre jours d'avant le 21/10 (M25-D3).
  expect(effort([], 'direct', SANS_CARTE)).toEqual({
    etape: 'Woche 3',
    restantes: 13,
    parJour: 4,
    avant: '2026-10-21',
    rattrapage: true,
  });
  expect(effort([], 'mix', SANS_CARTE)).toMatchObject({ restantes: 25, parJour: 7 });
  // Une carte vue hier n'est plus à rattraper : douze en quatre jours.
  const hier = [reponse('c1000001', '2026-10-16')];
  expect(effort(hier, 'direct', SANS_CARTE)).toMatchObject({ restantes: 12, parJour: 3 });
  // Vue aujourd'hui, elle compte encore dans le rythme du matin.
  const ceMatin = [reponse('c2000001', AUJOURDHUI)];
  expect(effort(ceMatin, 'direct', SANS_CARTE)).toMatchObject({ restantes: 12, parJour: 4 });
});

it('effort_aucun_a_une_etape_sans_carte_quand_rien_ne_reste_a_rattraper', () => {
  const toutes = DIRECTES.map((id) => reponse(id, '2026-10-15'));
  expect(effort(toutes, 'direct', SANS_CARTE)).toBeUndefined();
  // La dernière vue aujourd'hui : rien ne reste, l'écran ne dit rien.
  const laDerniere = [...toutes.slice(1), reponse(DIRECTES[0], AUJOURDHUI)];
  expect(effort(laDerniere, 'direct', SANS_CARTE)).toBeUndefined();
});

it('effort_aucun_a_une_etape_sans_carte_sans_date_d_examen_ou_l_examen_d_abord', () => {
  expect(effort([], 'direct', { ...SANS_CARTE, examen: undefined })).toBeUndefined();
  expect(effort([], 'direct', { ...SANS_CARTE, examen: '2026-10-19' })).toBeUndefined();
  // Le jour de l'ouverture suivante non plus : l'examen ne vient pas après elle.
  expect(effort([], 'direct', { ...SANS_CARTE, examen: '2026-10-21' })).toBeUndefined();
  expect(effort([], 'direct', { ...SANS_CARTE, examen: '2026-10-22' })).toMatchObject({
    rattrapage: true,
  });
});

it('ce_qui_manquera_a_l_ouverture_qui_suit_une_etape_sans_carte', () => {
  const pour = { ...prevus({}), jours: [], reste: 0 };
  const vient = (capacite: number, lu = SANS_CARTE) =>
    prevision(pour, leCours(), TOUS, { ...SANS_LIMITE, capacite }, lu);
  // Vingt-cinq cartes ouvertes et trois jours avant le 21/10, sans le plafond du cours, qui est de
  // quatre (M25-D1) : 9, 8 et 8. Rien ne manque à l'ouverture.
  const large = vient(1000);
  expect(large.jours.map(({ neuves }) => neuves)).toEqual([9, 8, 8, 0, 0, 0, 0]);
  expect(large.manquent).toBe(0);
  // Trois places par jour : neuf cartes vues, seize manquent le matin du 21/10 (M25-D3).
  expect(vient(3).manquent).toBe(16);
  // Sans date d'examen, l'étape ne sert pas à rattraper : le plafond reste, et rien ne se dit.
  const sansExamen = vient(1000, { ...SANS_CARTE, examen: undefined });
  expect(sansExamen.jours.slice(0, 3).map(({ neuves }) => neuves)).toEqual([4, 4, 4]);
  expect(sansExamen.manquent).toBe(0);
});

it('la_barre_de_demain_est_ce_que_heute_donne_le_lendemain_a_une_etape_sans_carte', () => {
  const cours = leCours();
  const posables = posablesDuCours(cours);
  const choisi = { but: 'cours', capacite: 1000 } as const;
  const heute = (evenements: Evenement[], aujourdhui: string) => {
    const etats = etatsDesUnites(evenements, LEITNER);
    return neuvesDuJour(
      cours,
      posables,
      { etats, evenements, aujourdhui },
      TOUS,
      choisi,
      SANS_CARTE,
    );
  };
  // Aujourd'hui : vingt-cinq cartes sur quatre jours, sept, l'étape la plus récente d'abord.
  const duJour = heute([], AUJOURDHUI);
  const ids = duJour.candidates.slice(0, duJour.quota).map(({ id }) => id);
  expect(ids).toEqual([
    ...[1, 2, 3, 4, 5].map((n) => `c200000${n}`),
    'c2000001:inverse',
    'c2000002:inverse',
  ]);
  // La barre de demain, la journée supposée faite : dix-huit cartes sur trois jours.
  const pour = { posables, etats: new Map(), aujourdhui: AUJOURDHUI, jours: [], reste: 0 };
  const prevues = new Set(ids);
  const [demain] = prevision(pour, cours, TOUS, { ...choisi, prevues }, SANS_CARTE).jours;
  expect(demain.neuves).toBe(6);
  // Le lendemain, ces sept cartes réussies la veille.
  const faites = ids.map((id) => reponse(id, AUJOURDHUI));
  expect(heute(faites, '2026-10-18').quota).toBe(demain.neuves);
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
