import { expect, it } from 'vitest';
import type { EtapeDePlanning, Planning } from '../contenu/modele.js';
import { reponseDeTest } from '../evenements.fixture.js';
import { joursEntre } from '../journal/temps.js';
import type { EtatUnite } from '../progression/etat.js';
import { type CoursDeLangue, coursDeLangueDeTest } from './cours-de-langue.fixture.js';
import {
  lirePourPrevoir,
  memoireEstimee,
  menerLesPas,
  type PourMener,
  type PourPrevoirLesEtapes,
  prevoirLesEtapes,
  SECONDES_D_UNE_REPONSE,
  TENUE_PRUDENTE,
  type Travail,
} from './prevision-des-etapes.js';

/*
 * Où mène le temps prévu (lot LG7). Données factices, écrites à la main (invariant 7). Une réponse prend
 * dix secondes, et une carte neuve treize : trois sur dix se manquent et se reprennent.
 */

const RIEN: Travail = {
  cartes: 0,
  regle: 0,
  dialogues: [],
  dire: 0,
  fiches: 0,
  aRevoir: 0,
  examen: 0,
};
/** Une mémoire où rien ne revient pendant le test. */
const SANS_RETOUR = { sue: [5000], reprise: [5000], manquees: 0 };

const mener = (travaux: Partial<Travail>[], essai: Partial<PourMener> = {}) =>
  menerLesPas({
    travaux: travaux.map((travail) => ({ ...RIEN, ...travail })),
    depuis: 0,
    retours: [],
    memoire: SANS_RETOUR,
    secondes: 1300,
    rythme: 10,
    libre: () => false,
    ...essai,
  });

it('les_cartes_neuves_prennent_le_temps_du_jour', () => {
  expect(mener([{ cartes: 100 }]).finis).toEqual([0]);
  expect(mener([{ cartes: 101 }]).finis).toEqual([1]);
  expect(mener([{ cartes: 100 }], { secondes: 130 }).finis).toEqual([9]);
});

it('un_arrondi_ne_retient_pas_une_etape', () => {
  // Cent jours d'un tiers de carte, plus ou moins.
  expect(mener([{ cartes: 10 }], { secondes: 1.3 }).finis).toEqual([99]);
  expect(mener([{ cartes: 1.02 }], { secondes: 13 }).finis).toEqual([1]);
});

it('un_jour_libre_ne_fait_rien', () => {
  expect(mener([{ cartes: 200 }], { libre: (n) => n === 0 || n === 2 }).finis).toEqual([3]);
});

it('le_dernier_pas_fait_plus_aucun_jour_ne_se_mene', () => {
  const menes: number[] = [];
  const libre = (n: number) => {
    menes.push(n);
    return false;
  };
  expect(mener([{ cartes: 200 }], { libre }).finis).toEqual([1]);
  expect(menes).toEqual([0, 1]);
});

it('un_pas_dure_trois_jours_au_moins_depuis_son_ouverture', () => {
  const deux = [{ cartes: 1 }, { cartes: 1 }];
  expect(mener(deux)).toEqual({ finis: [0, 3], ouvertures: [3] });
  expect(mener(deux, { depuis: 2 })).toEqual({ finis: [0, 1], ouvertures: [1] });
  expect(mener(deux, { depuis: 9 })).toEqual({ finis: [0, 0], ouvertures: [0] });
  // Le troisième attend à son tour trois jours après le deuxième.
  expect(mener([...deux, { cartes: 1 }], { depuis: 9 })).toEqual({
    finis: [0, 0, 3],
    ouvertures: [0, 3],
  });
});

it('le_temps_qui_reste_va_au_pas_suivant_le_jour_meme', () => {
  const deux = [{ cartes: 50 }, { cartes: 60 }];
  expect(mener(deux, { depuis: 3 }).finis).toEqual([0, 1]);
  expect(mener([{ cartes: 50 }, { cartes: 50 }], { depuis: 3 }).finis).toEqual([0, 0]);
  // Plus de temps : le suivant s'ouvre, et commence le lendemain.
  expect(mener([{ cartes: 100 }, { cartes: 1 }], { depuis: 3 })).toEqual({
    finis: [0, 1],
    ouvertures: [0],
  });
});

it('la_journee_de_langue_a_ses_limites', () => {
  expect(mener([{ regle: 8 }]).finis).toEqual([0]);
  expect(mener([{ regle: 17 }]).finis).toEqual([2]);
  expect(mener([{ dialogues: [60, 60, 60] }]).finis).toEqual([2]);
  expect(mener([{ dire: 2 }]).finis).toEqual([1]);
  // D'un pas au suivant, dans la même journée, les limites restent celles du jour.
  const suite = { depuis: 3 };
  expect(mener([{ regle: 5 }, { regle: 5 }], suite).finis).toEqual([0, 1]);
  expect(mener([{ dialogues: [60] }, { dialogues: [60] }], suite).finis).toEqual([0, 1]);
  expect(mener([{ dire: 1 }, { dire: 1 }], suite).finis).toEqual([0, 1]);
});

it('la_regle_et_le_dialogue_prennent_du_temps_aux_cartes', () => {
  // 1 300 secondes : huit questions en prennent 104, et laissent 92 cartes.
  expect(mener([{ regle: 8, cartes: 92 }]).finis).toEqual([0]);
  expect(mener([{ regle: 8, cartes: 93 }]).finis).toEqual([1]);
  expect(mener([{ dialogues: [130], cartes: 90 }]).finis).toEqual([0]);
  expect(mener([{ dialogues: [130], cartes: 91 }]).finis).toEqual([1]);
  expect(mener([{ dire: 1, cartes: 90 }]).finis).toEqual([0]);
  expect(mener([{ dire: 1, cartes: 91 }]).finis).toEqual([1]);
});

it('un_dialogue_se_fait_si_sa_moitie_tient', () => {
  // Il tient à moitié : il passe d'abord, et le dépassement se paie sur les jours suivants.
  expect(mener([{ dialogues: [290], cartes: 10 }], { secondes: 145 }).finis).toEqual([2]);
  // Il ne tient pas : les cartes d'abord, puis lui, le jour où il est seul.
  expect(mener([{ dialogues: [290], cartes: 10 }], { secondes: 144 }).finis).toEqual([1]);
});

it('une_chose_a_dire_se_fait_si_sa_moitie_tient', () => {
  expect(mener([{ dire: 1, cartes: 4 }], { secondes: 60 }).finis).toEqual([2]);
  expect(mener([{ dire: 1, cartes: 4 }], { secondes: 59 }).finis).toEqual([1]);
});

it('ce_qui_depasse_le_jour_se_paie_les_jours_suivants', () => {
  // 290 secondes sur des jours de 100 : il en manque 190, puis 90, et le troisième jour en a 10.
  expect(mener([{ dialogues: [290, 290] }], { secondes: 100 }).finis).toEqual([2]);
  expect(mener([{ dialogues: [300, 300] }], { secondes: 100 }).finis).toEqual([3]);
  expect(mener([{ dire: 2 }], { secondes: 30 }).finis).toEqual([4]);
});

it('une_fiche_prend_son_temps_et_ses_questions_reviennent', () => {
  expect(mener([{ fiches: 1300 }]).finis).toEqual([0]);
  expect(mener([{ fiches: 1301 }]).finis).toEqual([1]);
  // Ses cent questions reviennent le lendemain, et prennent les deux tiers de la journée.
  const memoire = { sue: [1, 5000], reprise: [1, 5000], manquees: 0 };
  const deux = [{ fiches: 1000, aRevoir: 100 }, { cartes: 34 }];
  expect(mener(deux, { memoire, depuis: 2 }).finis).toEqual([0, 2]);
  expect(
    mener(
      deux.map((un) => ({ ...un, aRevoir: 0 })),
      { memoire, depuis: 2 },
    ).finis,
  ).toEqual([0, 1]);
  // Rendue en deux jours, elle en fait revenir la moitié chaque fois.
  const longue = [{ fiches: 2600, aRevoir: 100 }, { cartes: 62 }];
  expect(mener(longue, { memoire, depuis: 2 }).finis[0]).toBe(2);
});

it('un_examen_de_palier_se_paie_une_fois_son_pas_fait', () => {
  const deux = [{ cartes: 1, examen: 2600 }, { cartes: 1 }];
  expect(mener(deux, { depuis: 3 }).finis).toEqual([0, 2]);
  // Passé pendant que le pas attend son troisième jour, il ne compte qu'une fois.
  expect(mener(deux, { depuis: 1 }).finis).toEqual([0, 2]);
});

it('ce_qui_revient_passe_avant_sans_prendre_plus_des_deux_tiers', () => {
  const retours = [{ dans: 0, rang: 0, nombre: 100 }];
  // 1 300 secondes : 866 de révisions, 434 de cartes neuves, 33 cartes.
  expect(mener([{ cartes: 33 }], { retours }).finis).toEqual([0]);
  expect(mener([{ cartes: 34 }], { retours }).finis).toEqual([1]);
  // Peu de révisions laissent le reste aux cartes neuves.
  const peu = [{ dans: 0, rang: 0, nombre: 13 }];
  expect(mener([{ cartes: 90 }], { retours: peu }).finis).toEqual([0]);
  expect(mener([{ cartes: 91 }], { retours: peu }).finis).toEqual([1]);
  // Ce qui ne tient pas ce jour attend le lendemain.
  const trop = [{ dans: 0, rang: 0, nombre: 130 }];
  expect(mener([{ cartes: 99 }], { retours: trop }).finis).toEqual([1]);
  expect(mener([{ cartes: 101 }], { retours: trop }).finis).toEqual([2]);
});

it('des_rangs_differents_se_partagent_la_meme_place', () => {
  const memoire = { sue: [5000, 5000], reprise: [5000], manquees: 0 };
  const retours = [60, 120].map((nombre, rang) => ({ dans: 0, rang, nombre }));
  // 86 révisions sur 180 ce jour, autant le lendemain : deux fois 433 secondes pour les cartes.
  expect(mener([{ cartes: 64 }], { retours, memoire }).finis).toEqual([1]);
  expect(mener([{ cartes: 67 }], { retours, memoire }).finis).toEqual([2]);
});

it('une_carte_sue_passe_au_rang_suivant_et_le_dernier_se_repete', () => {
  const retours = [{ dans: 0, rang: 0, nombre: 60 }];
  // Soixante révisions par jour, tant qu'elles reviennent, laissent 700 secondes : 53 cartes.
  const jours = (sue: number[], rang = 0, cartes = 120) =>
    mener([{ cartes }], {
      retours: [{ ...retours[0], rang }],
      memoire: { sue, reprise: [5000], manquees: 0 },
    }).finis;
  // Une seule fois : 53 cartes, puis 100.
  expect(jours([1, 5000, 5000])).toEqual([1]);
  // Au deuxième rang après un jour, puis au troisième bien plus tard.
  expect(jours([5000, 1, 5000])).toEqual([2]);
  expect(jours([5000, 1, 5000], 0, 207)).toEqual([2]);
  expect(jours([5000, 1, 5000], 0, 208)).toEqual([3]);
  // Le dernier rang revient chaque jour : 53 cartes, et encore 53.
  expect(jours([5000, 1], 0, 207)).toEqual([3]);
  expect(jours([5000, 5000, 1], 1, 207)).toEqual([3]);
});

it('une_carte_reprise_repete_son_dernier_rang_sans_passer_aux_cartes_sues', () => {
  const suite = (reprise: number[], cartes: number) =>
    mener([{ regle: 8 }, { cartes }], {
      memoire: { sue: [5000], reprise, manquees: 0 },
      secondes: 104,
      depuis: 2,
    }).finis[1];
  // Huit questions remplissent le premier jour ; 2,4 d'entre elles reviennent chaque jour, 24 secondes.
  expect(suite([5000], 8)).toBe(1);
  expect(suite([1, 1], 8)).toBe(2);
  expect(suite([1, 5000], 12)).toBe(2);
  expect(suite([1, 1], 12)).toBe(3);
  // Plus longtemps, le dernier rang pèse chaque jour davantage.
  expect(suite([1, 1, 5000], 30)).toBe(6);
  expect(suite([1, 1], 30)).toBe(9);
});

it('une_revision_manquee_revient_au_debut_et_ne_passe_pas_au_rang_suivant', () => {
  const retours = [{ dans: 0, rang: 0, nombre: 40 }];
  const jours = (sue: number[], reprise: number[], cartes: number) =>
    mener([{ cartes }], { retours, memoire: { sue, reprise, manquees: 0.5 } }).finis;
  // Quarante révisions dont la moitié se reprend : 600 secondes, et 700 pour 53 cartes.
  expect(jours([5000, 5000], [5000], 153)).toEqual([1]);
  // Les vingt manquées reviennent le lendemain, avec seize cartes neuves manquées : 544 secondes.
  expect(jours([5000, 5000], [1, 5000], 112)).toEqual([1]);
  expect(jours([5000, 5000], [1, 5000], 113)).toEqual([2]);
  // Les vingt sues, de même : 300 secondes.
  expect(jours([5000, 1, 5000], [5000], 130)).toEqual([1]);
  expect(jours([5000, 1, 5000], [5000], 131)).toEqual([2]);
});

it('les_questions_de_la_regle_reviennent_elles_aussi', () => {
  const memoire = { sue: [1, 5000], reprise: [1, 5000], manquees: 0 };
  const suite = { depuis: 2, secondes: 104, memoire };
  // Huit questions, puis leurs 80 secondes de révision : il reste 24 secondes, une carte.
  expect(mener([{ regle: 8 }, { cartes: 1 }], suite).finis).toEqual([0, 1]);
  expect(mener([{ regle: 8 }, { cartes: 2 }], suite).finis).toEqual([0, 2]);
});

it('sans_temps_aucune_question_ne_se_pose', () => {
  expect(mener([{ regle: 1 }], { secondes: 0 }).finis).toEqual([2190]);
  // L'examen du premier pas a pris la journée et la suivante.
  const deux = [{ cartes: 1, examen: 2600 }, { regle: 1 }];
  expect(mener(deux, { depuis: 3 }).finis).toEqual([0, 2]);
});

it('apres_une_fiche_le_jour_n_a_que_ce_qu_elle_laisse', () => {
  expect(mener([{ fiches: 1287 }, { cartes: 1 }], { depuis: 3 }).finis).toEqual([0, 0]);
  expect(mener([{ fiches: 1288 }, { cartes: 1 }], { depuis: 3 }).finis).toEqual([0, 1]);
});

it('un_dialogue_trop_long_attend_qu_il_ne_reste_que_lui', () => {
  const jour = { secondes: 104 };
  const long = { dialogues: [290] };
  // Une fiche, ou des questions de règle, passent d'abord, et le dialogue ensuite.
  expect(mener([{ ...long, fiches: 104 }], jour).finis).toEqual([1]);
  expect(mener([{ ...long, fiches: 104, cartes: 8 }], jour).finis).toEqual([2]);
  expect(mener([{ ...long, regle: 8 }], jour).finis).toEqual([1]);
  expect(mener([{ ...long, regle: 8, cartes: 8 }], jour).finis).toEqual([2]);
});

it('la_tenue_prudente_est_aux_deux_tiers', () => {
  expect(TENUE_PRUDENTE).toBeCloseTo(0.667, 3);
  expect(SECONDES_D_UNE_REPONSE).toBe(15);
});

it('le_pas_fait_les_revisions_prennent_tout_le_jour', () => {
  const retours = [{ dans: 1, rang: 0, nombre: 260 }];
  // Le premier jour finit le pas ; les deux suivants solderont les 260 révisions.
  const deux = [{ cartes: 1 }, { cartes: 100 }];
  expect(mener(deux, { retours })).toEqual({ finis: [0, 3], ouvertures: [3] });
});

it('une_carte_revient_a_ses_jours_et_une_manquee_repart_du_debut', () => {
  // Cent cartes : 70 sues reviennent le lendemain, 30 manquées deux jours plus tard.
  const memoire = { sue: [1, 5000], reprise: [2, 5000], manquees: 0 };
  const suite = (cartes: number, autre = memoire) =>
    mener([{ cartes: 100 }, { cartes }], { memoire: autre, depuis: 2 }).finis;
  // Le lendemain, 70 révisions prennent 700 secondes : il en reste 600, 46 cartes.
  expect(suite(46)).toEqual([0, 1]);
  expect(suite(47)).toEqual([0, 2]);
  // Puis 30 révisions et les 32 cartes de la veille : 1 300 - 300 - 322.
  expect(suite(98)).toEqual([0, 2]);
  expect(suite(99)).toEqual([0, 3]);
  // Une révision manquée coûte sa reprise, et revient au premier jour d'une carte reprise.
  const fautes = { sue: [1, 5000], reprise: [1, 1], manquees: 0.5 };
  expect(suite(1)).toEqual([0, 1]);
  expect(suite(1, fautes)).toEqual([0, 2]);
});

it('ce_que_six_ans_ne_font_pas_finit_au_dernier_jour', () => {
  expect(mener([{ cartes: 1 }, { cartes: 1 }, { cartes: 1 }], { secondes: 0 })).toEqual({
    finis: [2190, 2190, 2190],
    ouvertures: [2190, 2190],
  });
  // Le dernier jour mené est le 2 189e.
  expect(mener([{ cartes: 1 }], { libre: (n) => n < 2189 }).finis).toEqual([2189]);
});

it('la_memoire_d_un_cours_donne_ses_retours', () => {
  const boites = memoireEstimee(coursDeLangueDeTest());
  expect(boites).toEqual({
    sue: [1, 2, 4, 8, 16, 16, 16, 16],
    reprise: [1, 2, 4, 8, 16, 16, 16, 16],
    manquees: 0.1,
  });
  const cours = coursDeLangueDeTest();
  const fsrs = memoireEstimee({
    ...cours,
    cours: { ...cours.cours, memoire: { algorithme: 'fsrs', retention: 0.9 } },
  });
  expect(fsrs.manquees).toBeCloseTo(0.1);
  expect(fsrs.sue.slice(0, 4)).toEqual([2, 11, 46, 163]);
  expect(fsrs.sue).toHaveLength(8);
  expect(fsrs.reprise).toHaveLength(8);
  // Une carte manquée revient plus tôt, à chaque fois.
  expect(fsrs.reprise.every((jours, rang) => jours < fsrs.sue[rang])).toBe(true);
  expect(fsrs.reprise[0]).toBe(1);
});

/* Du cours et du journal aux dates. */

const LUNDI = '2027-01-11';
const etape = (id: string, seance: string, modules: string[], palier: string): EtapeDePlanning => ({
  id,
  titre: `Étape ${id}`,
  seance,
  genre: 'cours',
  modules,
  palier,
});
const PLANNING: Planning = {
  effort: true,
  etapes: [
    etape('e1', LUNDI, ['mc000001'], 'pa000001'),
    etape('e2', '2027-01-18', ['mc000002', 'te000001', 'ex000001'], 'pa000001'),
    etape('e3', '2027-01-25', ['fe000001'], 'pa000002'),
  ],
  paliers: [
    {
      id: 'pa000001',
      titre: 'Un',
      but: 'A1',
      examen: { date: '2027-01-24', taille: 20, barre: 0.6 },
    },
    { id: 'pa000002', titre: 'Deux', but: 'A2' },
  ],
};

const lecture = ({
  aujourdhui = LUNDI,
  pas = [LUNDI],
  examens = new Map<string, string>(),
  planning = PLANNING,
  cours,
  ...essai
}: Partial<PourPrevoirLesEtapes> & {
  pas?: string[];
  examens?: ReadonlyMap<string, string>;
  planning?: Planning;
  cours?: never;
  de?: CoursDeLangue;
} = {}) =>
  lirePourPrevoir({
    cours: coursDeLangueDeTest(essai.de),
    lu: { planning, depart: LUNDI, examen: undefined },
    ouvertes: { pas, examens },
    evenements: [],
    etats: new Map(),
    sens: 'direct',
    rythme: 10,
    aujourdhui,
    ...essai,
  });

it('la_lecture_compte_le_travail_de_chaque_pas', () => {
  const { travaux, depuis, premierOuvert, avant, retours, examens } = lecture();
  expect(travaux).toEqual([
    { ...RIEN, cartes: 8 },
    {
      ...RIEN,
      cartes: 5,
      regle: 3,
      dialogues: [expect.any(Number), expect.any(Number)],
      // Vingt questions, posées puis relues.
      examen: 400,
    },
    // Douze éléments à dix secondes et une question ouverte ; cinq se posent seuls.
    { ...RIEN, dire: 1, fiches: 240, aRevoir: 5 },
  ]);
  const [dialogue, second] = travaux[1].dialogues;
  expect(dialogue).toBe(second);
  expect(dialogue).toBeGreaterThan(10);
  expect({ depuis, premierOuvert, avant, retours, examens }).toEqual({
    depuis: 0,
    premierOuvert: true,
    avant: 0,
    retours: [],
    examens: [[], ['pa000001'], []],
  });
});

it('une_fiche_commencee_ne_coute_que_ce_qui_lui_manque', () => {
  const evenements = ['fb000001', 'fb000007', 'fb000013'].map((unite, n) =>
    reponseDeTest(n + 1, unite, true, '2027-01-11T12:00:00+01:00'),
  );
  const fiche = (essai: Parameters<typeof lecture>[0]) => {
    const { fiches, aRevoir } = lecture({ aujourdhui: '2027-01-12', ...essai }).travaux[2];
    return { fiches, aRevoir };
  };
  // Deux éléments sur douze et la question ouverte ont leur réponse ; l'un d'eux se posait seul.
  expect(fiche({ evenements })).toEqual({ fiches: 100, aRevoir: 4 });
  // La règle se compte avec la journée : la fiche n'a plus que ses autres parties.
  const de = { famille: null, regles: [0] };
  expect(fiche({ de })).toEqual({ fiches: 180, aRevoir: 5 });
});

it('seuls_les_pas_qui_restent_se_menent', () => {
  const tard = lecture({ pas: [LUNDI, '2027-01-15'], aujourdhui: '2027-01-20' });
  // Les huit cartes du premier pas, jamais vues, se rattrapent avec celles du deuxième.
  expect(tard.travaux.map(({ cartes }) => cartes)).toEqual([13, 0]);
  expect(tard.depuis).toBe(5);
  expect(tard.examens).toEqual([['pa000001'], []]);
});

it('un_pas_partage_entre_deux_paliers_ouvre_l_examen_du_premier', () => {
  const [e1, e2, e3] = PLANNING.etapes;
  const partage = { ...e3, id: 'e4', seance: e2.seance };
  const { examens } = lecture({ planning: { ...PLANNING, etapes: [e1, e2, partage, e3] } });
  expect(examens).toEqual([[], ['pa000001'], []]);
  const { paliers: _, ...sans } = PLANNING;
  expect(lecture({ planning: sans }).examens).toEqual([[], [], []]);
});

it('un_pas_ouvert_avant_sa_date_ecrite_n_attend_pas_cette_date', () => {
  const tot = lecture({ pas: ['2027-01-04'], aujourdhui: '2027-01-05' });
  expect(tot).toMatchObject({ avant: 0, depuis: 1, premierOuvert: true });
});

it('un_examen_deja_ouvert_ne_coute_plus', () => {
  const ouvert = lecture({
    pas: [LUNDI, '2027-01-15'],
    examens: new Map([['pa000001', '2027-01-18']]),
    aujourdhui: '2027-01-20',
  });
  expect(ouvert.travaux[0].examen).toBe(0);
});

it('le_travail_se_compte_du_matin', () => {
  const evenements = [
    reponseDeTest(1, 'c1000001', true, '2027-01-11T12:00:00+01:00'),
    reponseDeTest(2, 'c1000002', true, '2027-01-12T12:00:00+01:00'),
  ];
  const le12 = lecture({ evenements, aujourdhui: '2027-01-12' });
  expect(le12.travaux[0].cartes).toBe(7);
  expect(lecture({ evenements, aujourdhui: '2027-01-13' }).travaux[0].cartes).toBe(6);
});

it('ce_qui_revient_se_compte_par_jour_et_par_rang', () => {
  const etat = (boite: number, echeance: string | null) => ({ boite, echeance }) as EtatUnite;
  const { retours, memoire } = lecture({
    aujourdhui: '2027-01-15',
    etats: new Map([
      ['c1000001', etat(1, '2027-01-10')],
      ['c1000002', etat(1, '2027-01-15')],
      ['c1000003', etat(1, '2027-01-18')],
      ['c1000004', etat(3, '2027-01-18')],
      ['c1000005', etat(0, null)],
      ['retiree1', etat(1, '2027-01-15')],
      ['c1000006', etat(99, '2027-01-20')],
    ]),
  });
  const rang = retours[0].rang;
  expect(retours).toEqual([
    { dans: 0, rang, nombre: 2 },
    { dans: 3, rang, nombre: 1 },
    { dans: 3, rang: expect.any(Number), nombre: 1 },
    { dans: 5, rang: memoire.sue.length - 1, nombre: 1 },
  ]);
  expect(rang).toBe(0);
  expect(retours[2].rang).toBeGreaterThan(0);
});

const SANS_JOUR_LIBRE = () => false;

it('les_dates_partent_d_aujourd_hui', () => {
  const prevues = prevoirLesEtapes(lecture(), { secondes: 1800, libre: SANS_JOUR_LIBRE });
  // Trois jours au moins par pas ; l'examen s'ouvre quand le dialogue a été réussi deux jours.
  expect(prevues).toEqual({
    pas: ['2027-01-14', '2027-01-17'],
    examens: new Map([['pa000001', '2027-01-15']]),
    fin: '2027-01-17',
  });
});

it('plus_de_temps_rapproche_et_moins_eloigne', () => {
  const fin = (secondes: number) =>
    prevoirLesEtapes(lecture(), { secondes, libre: SANS_JOUR_LIBRE }).fin;
  expect(fin(60) > fin(120)).toBe(true);
  expect(fin(120) > fin(1800)).toBe(true);
});

it('un_jour_libre_se_lit_a_sa_date', () => {
  const lus: string[] = [];
  const libre = (jour: string) => {
    lus.push(jour);
    return jour <= '2027-01-16';
  };
  const { pas } = prevoirLesEtapes(lecture(), { secondes: 1800, libre });
  expect(lus[0]).toBe(LUNDI);
  expect(pas[0]).toBe('2027-01-17');
});

it('ce_qui_n_est_pas_ouvert_ce_jour_ne_l_est_que_demain', () => {
  // Le pas en cours peut se finir ce jour : sa suite ne s'annonce pas pour aujourd'hui.
  const { pas, fin } = prevoirLesEtapes(lecture({ aujourdhui: '2027-01-20' }), {
    secondes: 36000,
    libre: SANS_JOUR_LIBRE,
  });
  expect(pas[0]).toBe('2027-01-21');
  expect(fin >= pas[1]).toBe(true);
  const dernier = lecture({
    pas: [LUNDI, '2027-01-14', '2027-01-17'],
    examens: new Map([['pa000001', '2027-01-17']]),
    aujourdhui: '2027-01-30',
  });
  expect(prevoirLesEtapes(dernier, { secondes: 36000, libre: SANS_JOUR_LIBRE })).toEqual({
    pas: [],
    examens: new Map(),
    fin: '2027-01-31',
  });
});

it('avant_le_premier_jour_tout_se_compte_de_lui', () => {
  const avant = lecture({ pas: [], aujourdhui: '2027-01-02' });
  expect(avant).toMatchObject({ premierOuvert: false, avant: 9, depuis: 0 });
  expect(prevoirLesEtapes(avant, { secondes: 1800, libre: SANS_JOUR_LIBRE }).pas).toEqual([
    LUNDI,
    '2027-01-14',
    '2027-01-17',
  ]);
  expect(joursEntre('2027-01-02', LUNDI)).toBe(9);
});
