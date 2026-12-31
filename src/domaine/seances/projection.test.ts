import { expect, it } from 'vitest';
import type { Palier } from '../contenu/modele.js';
import { CHAPITRE_1, CHAPITRE_2, coursServiDeTest } from '../cours/cours.fixture.js';
import { preparerCours } from '../cours/prepare.js';
import {
  examenRemisDeTest,
  pretestDeTest,
  reponseDeTest,
  reponseHauteDeTest,
} from '../evenements.fixture.js';
import { AUCUN_JOUR_LIBRE } from '../journal/absences.js';
import type { Evenement } from '../journal/evenement.js';
import { ajouterJours, joursEntre } from '../journal/temps.js';
import { type CarteFsrs, modeleFsrs, reviserFsrs } from '../progression/fsrs.js';
import { memoiresDe, ordonnanceurDe } from '../progression/ordonnanceur.js';
import {
  type PourProjeter,
  periodesPleines,
  pourCentAnnonce,
  projeter,
  type Semaine,
} from './projection.js';
import type { PlanningDuJour } from './semestre.js';

/*
 * Voir venir l'examen (lot M27). Données factices, écrites à la main (invariant 7). Le cours de test a
 * 25 questions de cartes, 15 au premier chapitre et 10 au second. Le hasard de l'estimation est toujours
 * le même : 0,627, puis 0,003, puis 0,527. Une réponse est juste quand il est sous la chance de se
 * rappeler. Les mémoires attendues se calculent pas à pas, par `apres`.
 */

const JOUR = '2026-10-14'; // un mercredi
const QUESTIONS = 25;
const FSRS = { algorithme: 'fsrs', retention: 0.9 } as const;

let rang = 0;
const rep = (unite: string, jour: string, juste = true): Evenement =>
  reponseDeTest(++rang, unite, juste, `${jour}T12:00:00.000+02:00`);

const cours = (nouvellesParSeance = 0) =>
  preparerCours({
    ...coursServiDeTest(),
    leitner: { intervalles: [0, 1, 2, 4, 8, 16], nouvellesParSeance },
  });

/** L'estimation, et le nombre de fois où elle rend la main. */
function mener(
  evenements: readonly Evenement[],
  examen: string,
  options: Partial<PourProjeter> & { neuves?: number; places?: number } = {},
) {
  const { neuves = 0, places = 100, ...autres } = options;
  const memoire = { ...FSRS, examen };
  const leCours = cours(neuves);
  const pas = projeter({
    cours: leCours,
    etats: ordonnanceurDe({ leitner: leCours.cours.leitner, memoire })(evenements),
    memoires: memoiresDe({ memoire }) ?? (() => new Map()),
    evenements,
    aujourdhui: JOUR,
    libre: AUCUN_JOUR_LIBRE,
    reglages: { retention: 0.9, examen },
    choix: { chapitre: 'tous', sens: 'mix' },
    rythme: { but: 'cours', capacite: places },
    taille: { ordinaire: places, chargee: places, garde: true },
    ...autres,
  });
  let mains = 0;
  let suite = pas.next();
  for (; !suite.done; suite = pas.next()) mains++;
  return { ...suite.value, mains };
}

const modele = modeleFsrs({ retention: 0.9 });

/** La mémoire d'une question après ces réponses. */
function apres(...reponses: [jour: string, juste: boolean][]): CarteFsrs {
  let carte: CarteFsrs | undefined;
  for (const [jour, juste] of reponses) {
    carte = reviserFsrs(modele, 'x', carte, jour, juste, undefined).carte;
  }
  return carte as CarteFsrs;
}

/** La somme des chances de se rappeler ces mémoires ce jour-là. */
const sues = (jour: string, ...cartes: CarteFsrs[]): number =>
  cartes.reduce(
    (somme, carte) => somme + modele.forgettingCurve(carte, joursEntre(carte.jour, jour)),
    0,
  );

it('estimation_sans_rien_de_vu_ni_rien_de_neuf_tout_est_a_zero', () => {
  const { aujourdhui, examen, pasVues, paliers, semaines } = mener([], '2026-10-16');
  expect({ aujourdhui, examen, pasVues, paliers }).toEqual({
    aujourdhui: 0,
    examen: 0,
    pasVues: QUESTIONS,
    paliers: [],
  });
  expect(semaines).toEqual([{ debut: JOUR, fin: '2026-10-15', parJour: 0 }]);
});

it('estimation_une_question_vue_compte_pour_sa_chance_de_rappel_et_les_autres_pour_zero', () => {
  // Trois justes : la question revient bien après l'examen, rien ne la touche d'ici là.
  const passe: [string, boolean][] = [
    ['2026-09-01', true],
    ['2026-09-04', true],
    ['2026-10-01', true],
  ];
  const { aujourdhui, examen, pasVues, semaines } = mener(
    passe.map(([jour, juste]) => rep('c1000001', jour, juste)),
    '2026-10-20',
  );
  expect(aujourdhui).toBeCloseTo(sues(JOUR, apres(...passe)) / QUESTIONS, 10);
  expect(examen).toBeCloseTo(sues('2026-10-20', apres(...passe)) / QUESTIONS, 10);
  expect(examen).toBeLessThan(aujourdhui);
  expect(pasVues).toBe(QUESTIONS - 1);
  expect(semaines.map(({ parJour }) => parJour)).toEqual([0, 0]);
});

it('estimation_une_revision_reussit_quand_le_hasard_est_sous_la_chance_de_rappel', () => {
  // Due aujourd'hui, avec encore neuf chances sur dix : réussie.
  const due: [string, boolean] = ['2026-10-10', true];
  const { examen, semaines } = mener([rep('c1000001', ...due)], '2026-10-15');
  expect(examen).toBeCloseTo(sues('2026-10-15', apres(due, [JOUR, true])) / QUESTIONS, 10);
  expect(semaines).toEqual([{ debut: JOUR, fin: JOUR, parJour: 1 }]);
});

it('estimation_une_revision_manquee_se_reprend_le_jour_meme_et_ne_compte_qu_une_fois', () => {
  // Vue une fois il y a longtemps : moins de 0,627.
  const due: [string, boolean] = ['2025-10-10', false];
  expect(sues(JOUR, apres(due))).toBeLessThan(0.6);
  const { examen, semaines } = mener([rep('c1000001', ...due)], '2026-10-15');
  const reprise = apres(due, [JOUR, false], [JOUR, true]);
  expect(examen).toBeCloseTo(sues('2026-10-15', reprise) / QUESTIONS, 10);
  expect(semaines[0].parJour).toBe(1);
});

it('estimation_la_reprise_compte_pour_les_revisions_suivantes', () => {
  // Manquée puis reprise le 14, elle revient le 15, et le hasard la réussit.
  const due: [string, boolean] = ['2025-10-10', false];
  const { examen } = mener([rep('c1000001', ...due)], '2026-10-16');
  const avecReprise = apres(due, [JOUR, false], [JOUR, true], ['2026-10-15', true]);
  const sansReprise = apres(due, [JOUR, false], ['2026-10-15', true]);
  expect(examen).toBeCloseTo(sues('2026-10-16', avecReprise) / QUESTIONS, 10);
  expect(avecReprise.stability).not.toBeCloseTo(sansReprise.stability, 3);
});

it('estimation_une_revision_reussie_ne_se_fait_qu_une_fois_dans_la_journee', () => {
  const due: [string, boolean] = ['2026-10-12', true];
  const { intervalle } = reviserFsrs(modele, 'c1000001', apres(due), JOUR, true, undefined);
  // Réussie le 14, puis à son retour, la veille de l'examen.
  const retour = ajouterJours(JOUR, intervalle);
  const examen = ajouterJours(retour, 1);
  const estimee = mener([rep('c1000001', ...due)], examen).examen * QUESTIONS;
  expect(estimee).toBeCloseTo(sues(examen, apres(due, [JOUR, true], [retour, true])), 10);
});

it('estimation_un_element_du_jour_meme_est_du_et_un_jour_exactement_plein_ne_deborde_pas', () => {
  const journal = [rep('c1000001', '2026-10-12')];
  const taille = { ordinaire: 1, chargee: 1, garde: true };
  const { semaines, pasVues } = mener(journal, '2026-10-15', { taille, places: 3, neuves: 9 });
  // La révision, puis neuf neuves : la charge n'a que le plafond du cours.
  expect(semaines[0].parJour).toBe(10);
  expect(pasVues).toBe(QUESTIONS - 1 - 2);
});

it('estimation_les_cartes_neuves_viennent_chaque_jour_sous_le_plafond_et_dans_la_place', () => {
  // Trois jours, du 14 au 16, à deux par jour.
  expect(mener([], '2026-10-17', { neuves: 2 }).pasVues).toBe(QUESTIONS - 6);
  expect(mener([], '2026-10-15', { neuves: 5, places: 3 }).pasVues).toBe(QUESTIONS - 3);
  // Un seul chapitre choisi, sans programme : les autres ne viennent pas.
  const choix = { chapitre: CHAPITRE_2, sens: 'mix' } as const;
  expect(mener([], '2026-10-17', { neuves: 9, choix }).pasVues).toBe(QUESTIONS - 10);
});

it('estimation_une_carte_neuve_reussit_comme_les_premieres_reponses_de_la_personne', () => {
  /** La part sue de la seule carte neuve, vue le 14 ; l'autre question, sue ou non, se retire. */
  const neuve = (premieres: Evenement[], ...connues: CarteFsrs[]) => {
    const { examen } = mener(premieres, '2026-10-15', { neuves: 1 });
    return examen * QUESTIONS - sues('2026-10-15', ...connues);
  };
  const juste = sues('2026-10-15', apres([JOUR, true]));
  const manquee = sues('2026-10-15', apres([JOUR, false], [JOUR, true]));
  expect(Math.abs(juste - manquee)).toBeGreaterThan(0.001);
  // Sans réponse encore, une chance sur deux, sous 0,627 : manquée, puis reprise.
  expect(neuve([])).toBeCloseTo(manquee, 10);
  // Une chance sur deux, et non aucune : la seconde carte, au tirage 0,003, est réussie.
  const deuxNeuves = mener([], '2026-10-15', { neuves: 2 }).examen * QUESTIONS;
  expect(deuxNeuves).toBeCloseTo(manquee + juste, 10);
  // Toutes justes : réussie. L'autre carte, vue la veille, n'est pas due.
  expect(neuve([rep('c1000001', '2026-10-13')], apres(['2026-10-13', true]))).toBeCloseTo(
    juste,
    10,
  );
  // Une faute à un niveau haut n'est pas une première réponse : sinon, une sur deux.
  const haute = reponseHauteDeTest(
    ++rang,
    'c1000003',
    'discerner',
    false,
    '2026-10-12T11:00:00.000+02:00',
  );
  const vue = rep('c1000001', '2026-10-13');
  expect(neuve([haute, vue], apres(['2026-10-13', true]))).toBeCloseTo(juste, 10);
  // Seule la première réponse d'une question compte ; un pré-test n'en est pas une.
  const deux = [
    pretestDeTest(++rang, 'c1000003', true, '2026-10-12T10:00:00.000+02:00'),
    rep('c1000001', '2026-10-12', false),
    rep('c1000001', '2026-10-12', true),
    rep('c1000001', '2026-10-12', true),
    rep('c1000002', '2026-10-13', true),
  ];
  const connues = [
    apres(['2026-10-12', false], ['2026-10-12', true], ['2026-10-12', true], [JOUR, true]),
    apres(['2026-10-13', true]),
  ];
  // Une sur deux : manquée. Avec le pré-test, deux sur trois ; avec toutes les réponses, trois sur quatre.
  expect(neuve(deux, ...connues)).toBeCloseTo(manquee, 10);
});

it('estimation_un_jour_qui_deborde_prend_les_plus_fragiles_ou_les_plus_anciennes', () => {
  // La première a une mémoire longue et l'échéance la plus ancienne ; la seconde est plus fragile.
  const longue: [string, boolean][] = [
    ['2026-06-01', true],
    ['2026-06-04', true],
    ['2026-06-20', true],
  ];
  const courte: [string, boolean][] = [
    ['2026-10-01', false],
    ['2026-10-01', true],
  ];
  const journal = [
    ...longue.map(([jour, juste]) => rep('c1000001', jour, juste)),
    ...courte.map(([jour, juste]) => rep('c1000002', jour, juste)),
  ];
  const examen = '2026-10-15';
  const part = (garde: boolean) =>
    mener(journal, examen, { taille: { ordinaire: 1, chargee: 1, garde } }).examen * QUESTIONS;
  const reprise = (passe: [string, boolean][]) => {
    const suite: [string, boolean][] =
      sues(JOUR, apres(...passe)) > 0.627
        ? [[JOUR, true]]
        : [
            [JOUR, false],
            [JOUR, true],
          ];
    return apres(...passe, ...suite);
  };
  expect(part(true)).toBeCloseTo(sues(examen, apres(...longue), reprise(courte)), 10);
  expect(part(false)).toBeCloseTo(sues(examen, reprise(longue), apres(...courte)), 10);
});

it('charge_ce_que_demande_un_jour_sans_rien_remettre_a_plus_tard', () => {
  // Cinq dues, une place : l'estimation n'en revoit qu'une par jour, la charge les compte toutes.
  const dues = ['1', '2', '3', '4', '5'].map((n) => rep(`c100000${n}`, '2026-10-01'));
  const taille = { ordinaire: 1, chargee: 1, garde: true };
  const { semaines, examen } = mener(dues, '2026-10-15', { taille, places: 1 });
  expect(semaines).toEqual([{ debut: JOUR, fin: JOUR, parJour: 5 }]);
  expect(examen).toBeLessThan(mener(dues, '2026-10-15').examen);
});

it('charge_les_semaines_vont_du_lundi_au_dimanche_et_la_moyenne_oublie_les_jours_libres', () => {
  // Trois neuves par jour, tous sus : du mercredi 14 au lundi 26 exclu.
  const { semaines } = mener([], '2026-10-27', {
    neuves: 1,
    libre: (jour) => jour === '2026-10-15',
  });
  expect(semaines.map(({ debut, fin }) => [debut, fin])).toEqual([
    ['2026-10-14', '2026-10-18'],
    ['2026-10-19', '2026-10-25'],
    ['2026-10-26', '2026-10-26'],
  ]);
  // L'heure d'hiver tombe le 25 : la semaine garde ses sept jours.
  expect(joursEntre(semaines[1].debut, semaines[1].fin)).toBe(6);
  const seule = mener([], '2026-10-19', { neuves: 1, libre: (jour) => jour > JOUR });
  // Un seul jour de révision sur cinq : la moyenne est la sienne.
  expect(seule.semaines[0].parJour).toBe(1);
  expect(seule.pasVues).toBe(QUESTIONS - 1);
  const libre = mener([rep('c1000001', '2026-10-01')], '2026-10-19', { libre: () => true });
  expect(libre.semaines).toEqual([{ debut: JOUR, fin: '2026-10-18', parJour: 0 }]);
});

it('aujourd_hui_ne_garde_que_la_place_que_laissent_les_reponses_deja_donnees', () => {
  // Deux places : une révision et une découverte sont faites, plus rien ne vient avant l'examen.
  const vieille = rep('c1000005', '2026-10-01');
  const faites = [rep('c1000001', '2026-10-13'), rep('c1000001', JOUR), rep('c1000002', JOUR)];
  const { semaines, pasVues } = mener(faites, '2026-10-15', { places: 2, neuves: 9 });
  expect(pasVues).toBe(QUESTIONS - 2);
  // La charge, sans limite : les deux faites, et les huit que laisse le plafond.
  expect(semaines[0].parJour).toBe(10);
  // Avec trois places, celle qui reste va à la révision due, puis il n'y a plus rien pour du neuf.
  const trois = mener([vieille, ...faites], '2026-10-15', { places: 3, neuves: 9 });
  expect(trois.pasVues).toBe(QUESTIONS - 3);
  expect(trois.examen * QUESTIONS).toBeCloseTo(
    sues(
      '2026-10-15',
      apres(['2026-10-13', true], [JOUR, true]),
      apres([JOUR, true]),
      apres(['2026-10-01', true], [JOUR, true]),
    ),
    10,
  );
  // Pleine de révisions faites, la journée laisse la due à demain.
  const deux = { ordinaire: 2, chargee: 1, garde: true };
  const pleine = mener([vieille, ...faites], '2026-10-15', { taille: deux });
  expect(pleine.examen).toBeLessThan(trois.examen);
});

it('aujourd_hui_un_exercice_decouvert_ne_retire_rien_aux_cartes_neuves', () => {
  // Deux cartes neuves par jour, l'examen demain : un exercice du jour n'en est pas une.
  const pasVues = (...ids: string[]) =>
    mener(
      ids.map((id) => rep(id, JOUR)),
      '2026-10-15',
      { neuves: 2 },
    ).pasVues;
  expect(pasVues('e1000001')).toBe(QUESTIONS - 2);
  expect(pasVues('c1000001')).toBe(QUESTIONS - 2);
});

it('aujourd_hui_une_decouverte_ne_prend_pas_la_place_d_une_revision_et_demain_repart_de_zero', () => {
  const dues = [rep('c1000003', '2026-10-01'), rep('c1000004', '2026-10-01')];
  const taille = { ordinaire: 2, chargee: 2, garde: true };
  const { examen } = mener([...dues, rep('c1000001', JOUR)], '2026-10-15', { taille });
  const revue = apres(['2026-10-01', true], [JOUR, true]);
  expect(examen * QUESTIONS).toBeCloseTo(sues('2026-10-15', revue, revue, apres([JOUR, true])), 10);
  // La journée d'aujourd'hui est pleine, celle de demain ne l'est pas.
  const pleine = [rep('c1000001', JOUR), rep('c1000002', JOUR)];
  const options = { places: 2, neuves: 9 };
  expect(mener(pleine, '2026-10-15', options).pasVues).toBe(QUESTIONS - 2);
  expect(mener(pleine, '2026-10-16', options).pasVues).toBe(QUESTIONS - 4);
});

it('aujourd_hui_un_examen_n_est_pas_une_reponse_et_un_element_retire_depuis_l_est', () => {
  const instant = `${JOUR}T10:00:00.000+02:00`;
  const journal = [examenRemisDeTest('cm5r8t23', ++rang, instant), rep('inconnu1', JOUR)];
  expect(mener(journal, '2026-10-15').semaines[0].parJour).toBe(1);
});

it('charge_la_moyenne_se_fait_sur_les_jours_de_la_semaine', () => {
  // Une seule révision, le 14, d'une mémoire longue : elle ne revient pas avant l'examen, trois jours après.
  const journal = ['2026-06-01', '2026-06-04', '2026-06-20'].map((jour) => rep('c1000001', jour));
  expect(mener(journal, '2026-10-17').semaines[0].parJour).toBeCloseTo(1 / 3, 10);
});

it('aujourd_hui_une_carte_manquee_est_encore_due_et_ne_compte_qu_une_fois', () => {
  const { semaines } = mener([rep('c1000001', JOUR, false)], '2026-10-15');
  expect(semaines[0].parJour).toBe(1);
});

it('estimation_un_element_retire_du_cours_ne_compte_pas_et_un_schema_ne_compte_que_dans_la_charge', () => {
  const { semaines, aujourdhui } = mener(
    [rep('inconnu1', '2026-10-01'), rep('q0000001', '2026-10-01')],
    '2026-10-15',
  );
  expect(semaines[0].parJour).toBe(1);
  expect(aujourdhui).toBe(0);
});

it('estimation_le_sens_choisi_borne_les_questions_comptees', () => {
  const choix = { chapitre: 'tous', sens: 'direct' } as const;
  const { pasVues, aujourdhui } = mener([rep('c1000001', '2026-10-13')], '2026-10-15', { choix });
  expect(pasVues).toBe(12);
  expect(aujourdhui).toBeCloseTo(sues(JOUR, apres(['2026-10-13', true])) / 13, 10);
});

const palier = (id: string, titre: string): Palier => ({ id, titre, but: titre });
const LU: PlanningDuJour = {
  depart: '2026-10-01',
  examen: '2026-10-28',
  planning: {
    paliers: [palier('p1', 'Eins'), palier('p2', 'Zwei'), palier('p3', 'Drei')],
    etapes: [
      { titre: 'A', seance: '2026-10-07', modules: [CHAPITRE_1], palier: 'p1' },
      { titre: 'B', seance: '2026-10-21', modules: [CHAPITRE_2], palier: 'p2' },
      { titre: 'C', seance: '2026-10-27', modules: ['ey000001'], palier: 'p3' },
    ],
  } as PlanningDuJour['planning'],
};

it('estimation_le_programme_ouvre_les_cartes_et_ses_paliers_font_le_detail', () => {
  const { paliers, pasVues, examen, aujourdhui } = mener(
    [rep('c1000001', '2026-10-13')],
    '2026-10-28',
    {
      lu: LU,
      // Le programme ouvre ses modules sans égard au chapitre choisi.
      choix: { chapitre: CHAPITRE_2, sens: 'mix' },
    },
  );
  // Le premier chapitre a sept jours, le second six : tout est vu. Un palier sans carte ne se montre pas.
  expect(pasVues).toBe(0);
  expect(paliers.map(({ id, titre }) => [id, titre])).toEqual([
    ['p1', 'Eins'],
    ['p2', 'Zwei'],
  ]);
  const sansPalier = {
    ...LU,
    planning: { etapes: LU.planning.etapes.map((e) => ({ ...e, palier: undefined })) },
  };
  expect(mener([], '2026-10-28', { lu: sansPalier }).paliers).toEqual([]);
  expect(paliers[1].aujourdhui).toBe(0);
  expect(paliers[0].aujourdhui * 15).toBeCloseTo(aujourdhui * QUESTIONS, 10);
  expect(paliers[0].examen * 15 + paliers[1].examen * 10).toBeCloseTo(examen * QUESTIONS, 10);
});

it('estimation_un_jour_qui_deborde_garde_sa_part_a_l_etape', () => {
  // Six dues du second chapitre, pour trois places, dont une gardée au premier chapitre, pas encore vu.
  const dues = ['c2000001', 'c2000002', 'c2000003', 'c2000004', 'c2000005', 'c2000001:inverse'];
  const taille = { ordinaire: 3, chargee: 3, garde: true };
  const journal = dues.map((id) => rep(id, '2026-10-01'));
  const options = { lu: LU, taille, places: 3 };
  expect(mener(journal, '2026-10-15', options).pasVues).toBe(QUESTIONS - 6 - 1);
  // La carte déjà découverte aujourd'hui est cette part : aucune autre ne vient.
  const faite = [...journal, rep('c1000001', JOUR)];
  expect(mener(faite, '2026-10-15', options).pasVues).toBe(QUESTIONS - 6 - 1);
});

it('estimation_la_meme_entree_rend_la_meme_sortie_et_la_main_se_rend_a_chaque_jour', () => {
  const journal = [rep('c1000001', '2026-10-01'), rep('c1000002', '2026-10-02', false)];
  const premiere = mener(journal, '2026-11-13', { neuves: 1 });
  expect(mener(journal, '2026-11-13', { neuves: 1 })).toEqual(premiere);
  // Trente jours, menés deux fois, et une fois en lisant le journal.
  expect(premiere.mains).toBe(61);
});

it('estimation_un_long_journal_se_lit_par_paquets_sans_changer_le_resultat', () => {
  const unites = cours().unites.map(({ id }) => id);
  const journal = Array.from({ length: 4500 }, (_, n) =>
    reponseDeTest(
      n + 1,
      unites[n % QUESTIONS],
      n % 7 > 0,
      `${ajouterJours('2026-03-01', Math.floor(n / 50))}T12:00:00.000+02:00`,
    ),
  );
  const { mains, aujourdhui } = mener(journal, '2026-10-15');
  // Un jour mené deux fois, trois paquets lus, deux paquets d'unités rejoués.
  expect(mains).toBe(2 + 3 + 2);
  const memoires = memoiresDe({ memoire: { ...FSRS } })?.(journal) ?? new Map();
  const attendue = [...memoires.values()].map(({ stabilite, difficulte, jour }) => ({
    stability: stabilite,
    difficulty: difficulte,
    jour,
  }));
  expect(attendue).toHaveLength(QUESTIONS);
  expect(aujourdhui).toBeCloseTo(sues(JOUR, ...attendue) / QUESTIONS, 10);
});

it('annonce_vers_le_bas_de_cinq_en_cinq', () => {
  expect([0, 0.049, 0.05, 0.599, 0.6, 0.949, 0.95, 1].map(pourCentAnnonce)).toEqual([
    0, 0, 5, 55, 60, 90, 95, 100,
  ]);
});

it('periodes_les_semaines_pleines_qui_se_suivent_n_en_font_qu_une', () => {
  const semaines: Semaine[] = [12, 13, 9, 10, 11, 3].map((parJour, n) => ({
    debut: `d${n}`,
    fin: `f${n}`,
    parJour,
  }));
  expect(periodesPleines(semaines, 10)).toEqual([
    { debut: 'd0', fin: 'f1' },
    { debut: 'd4', fin: 'f4' },
  ]);
  expect(periodesPleines(semaines, 13)).toEqual([]);
  expect(periodesPleines([], 1)).toEqual([]);
});
