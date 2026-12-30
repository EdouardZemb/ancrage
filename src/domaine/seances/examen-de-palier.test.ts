import { expect, it } from 'vitest';
import type { EtapeDePlanning, Planning } from '../contenu/modele.js';
import {
  CHAPITRE_1,
  CHAPITRE_2,
  coursAvecDeuxGroupesDeTextes,
  coursServiDeTest,
} from '../cours/cours.fixture.js';
import { type CoursPrepare, preparerCours } from '../cours/prepare.js';
import { examenRemisDeTest, reponseDeTest } from '../evenements.fixture.js';
import { hasardDeterministe } from '../hasard.js';
import type { Evenement } from '../journal/evenement.js';
import type { EtatUnite } from '../progression/etat.js';
import { type Examen, idDeQuestion, type QuestionExamen } from './examen.js';
import {
  composerExamenDePalier,
  etatsDesExamens,
  examensDuJour,
  modulesARevoir,
  type PalierAExamen,
  paliersAExamen,
} from './examen-de-palier.js';

/* Données factices, écrites à la main (invariant 7). */

const AUCUN: ReadonlyMap<string, EtatUnite> = new Map();
const DEPART = '2030-03-04';
const SCHEMA = 'sc000001';
const FICHE = 'fe000001';
const MORPHOLOGIE = 'mm000001';
const EXERCICES = 'ex000001';
const GRAINES = Array.from({ length: 25 }, (_, i) => i + 1);

const cours = preparerCours(coursServiDeTest());

function palier(id: string, semaine: number, taille = 10): PalierAExamen {
  return { id, titre: id, but: 'x', examen: { semaine, taille, barre: 0.6 } };
}

/** Un programme d'un palier par liste de modules, l'examen de chacun la semaine de son rang plus un. */
function programme(modules: string[][], taille = 10): Planning & { paliers: PalierAExamen[] } {
  return {
    etapes: modules.map(
      (siens, i): EtapeDePlanning => ({
        titre: `Woche ${i + 1}`,
        semaine: i + 1,
        genre: 'cours',
        modules: siens,
        palier: `palier0${i + 1}`,
      }),
    ),
    paliers: modules.map((_, i) => palier(`palier0${i + 1}`, i + 2, taille)),
  };
}

/** Le module d'où vient une question. */
function moduleDe(question: QuestionExamen): string {
  switch (question.genre) {
    case 'carte':
      return question.chapitre;
    case 'mot':
      return MORPHOLOGIE;
    case 'schema':
      return question.schema.id;
    case 'jeton':
      return 'te000001';
    case 'exercice':
      return EXERCICES;
    case 'feuille':
      return question.feuille.id;
  }
}

function composer(planning: Planning, rang: number, graine: number, c: CoursPrepare = cours) {
  const vise = paliersAExamen(planning)[rang];
  return composerExamenDePalier(c, AUCUN, planning, vise, hasardDeterministe(graine));
}

const compte = (examen: Examen, ...modules: string[]): number =>
  examen.questions.filter((question) => modules.includes(moduleDe(question))).length;

it('la_moitie_au_moins_vient_du_palier_le_reste_de_lui_et_des_precedents', () => {
  const planning = programme([[CHAPITRE_1, SCHEMA], [EXERCICES, FICHE], [CHAPITRE_2]], 7);
  let desPrecedents = 0;
  for (const graine of GRAINES) {
    const examen = composer(planning, 1, graine);
    expect(examen.questions).toHaveLength(7);
    // Sept questions : quatre au moins du palier, aucune d'un palier à venir ni d'un module non cité.
    expect(compte(examen, EXERCICES, FICHE)).toBeGreaterThanOrEqual(4);
    expect(compte(examen, CHAPITRE_1, SCHEMA, EXERCICES, FICHE)).toBe(7);
    expect(new Set(examen.questions.map(idDeQuestion)).size).toBe(7);
    desPrecedents += compte(examen, CHAPITRE_1, SCHEMA);
  }
  expect(desPrecedents).toBeGreaterThan(0);
});

it('l_examen_dit_son_palier_ses_chapitres_et_court_contre_la_montre', () => {
  const planning = programme([[CHAPITRE_1], [CHAPITRE_2]], 8);
  const premier = composer(planning, 0, 1);
  expect(premier).toMatchObject({
    palier: 'palier01',
    chapitres: [CHAPITRE_1],
    chrono: true,
    // Huit questions de 45 secondes.
    minutes: 6,
  });
  expect(composer(planning, 1, 1).chapitres).toEqual([CHAPITRE_1, CHAPITRE_2]);
});

it('l_ordre_est_mele_le_palier_ne_vient_pas_toujours_d_abord', () => {
  const planning = programme([[CHAPITRE_1], [CHAPITRE_2]], 8);
  const debuts = GRAINES.map((graine) => moduleDe(composer(planning, 1, graine).questions[0]));
  expect(new Set(debuts)).toEqual(new Set([CHAPITRE_1, CHAPITRE_2]));
});

it('un_mot_n_est_pose_que_si_une_etape_admise_cite_la_morphologie', () => {
  // Le chapitre 2 est celui des mots : l'examen libre les poserait.
  const aVenir = programme([[CHAPITRE_2], [MORPHOLOGIE]], 5);
  for (const graine of GRAINES) expect(compte(composer(aVenir, 0, graine), MORPHOLOGIE)).toBe(0);
  // Le palier de la morphologie n'a qu'elle : ses trois mots font sa part.
  for (const graine of GRAINES) expect(compte(composer(aVenir, 1, graine), MORPHOLOGIE)).toBe(3);
});

it('un_palier_ne_pose_que_les_textes_du_groupe_qu_il_cite', () => {
  const deux = preparerCours(coursAvecDeuxGroupesDeTextes());
  const textes = GRAINES.flatMap((graine) =>
    composer(programme([['te000002'], ['te000001']], 4), 0, graine, deux).questions.map((q) =>
      q.genre === 'jeton' ? q.texte.id : q.genre,
    ),
  );
  expect(new Set(textes)).toEqual(new Set(['t3000001']));
});

it('un_palier_sans_carte_continue_sur_ses_modules', () => {
  const planning = programme([[SCHEMA]], 5);
  for (const graine of GRAINES) expect(compte(composer(planning, 0, graine), SCHEMA)).toBe(5);
});

it('une_matiere_trop_courte_est_completee_puis_l_examen_est_plus_court', () => {
  // Trois mots pour une moitié de cinq : le second temps complète.
  const complete = composer(programme([[CHAPITRE_1], [MORPHOLOGIE]]), 1, 1);
  expect(complete.questions).toHaveLength(10);
  expect(compte(complete, MORPHOLOGIE)).toBe(3);
  const court = composer(programme([[MORPHOLOGIE]]), 0, 1);
  expect(court.questions).toHaveLength(3);
  expect(court.minutes).toBe(5);
  expect(composer(programme([[]]), 0, 1).questions).toEqual([]);
});

it('les_propositions_d_une_carte_viennent_de_tous_les_paliers_admis', () => {
  // Une seule carte dans le palier : seule, elle n'aurait aucune autre proposition.
  const servi = coursServiDeTest();
  const modules = servi.modules.map((module) =>
    module.type === 'cartes' && module.id === CHAPITRE_2
      ? { ...module, cartes: module.cartes.slice(0, 1) }
      : module,
  );
  const c = preparerCours({ ...servi, modules });
  const planning = programme([[CHAPITRE_1], [CHAPITRE_2]], 8);
  const nombres = GRAINES.flatMap((graine) =>
    composer(planning, 1, graine, c).questions.flatMap((question) =>
      question.genre === 'carte' && question.chapitre === CHAPITRE_2 && question.options
        ? [question.options.length]
        : [],
    ),
  );
  expect(nombres.length).toBeGreaterThan(0);
  expect(new Set(nombres)).toEqual(new Set([4]));
});

it('aucune_proposition_ne_vient_d_un_palier_a_venir', () => {
  // Les deux préfixes du chapitre 1 cherchent leurs autres propositions parmi les préfixes.
  const planning = programme([[CHAPITRE_1], [CHAPITRE_2]], 8);
  const admises = new Set(
    cours.unites.filter(({ module }) => module === CHAPITRE_1).map(({ reponse }) => reponse),
  );
  const proposees = GRAINES.flatMap((graine) =>
    composer(planning, 0, graine).questions.flatMap(({ options }) => options ?? []),
  );
  expect(proposees.length).toBeGreaterThan(0);
  expect(proposees.filter((option) => !admises.has(option))).toEqual([]);
});

it('un_cours_de_cartes_seules_a_ses_examens_de_palier', () => {
  const servi = coursServiDeTest();
  const c = preparerCours({
    ...servi,
    modules: servi.modules.filter(({ type }) => type === 'cartes' || type === 'examen'),
  });
  expect(composer(programme([[CHAPITRE_1]], 5), 0, 1, c).questions).toHaveLength(5);
});

it('sans_module_examen_l_erreur_le_dit', () => {
  const servi = coursServiDeTest();
  const sans = preparerCours({
    ...servi,
    modules: servi.modules.filter(({ type }) => type !== 'examen'),
  });
  expect(() => composer(programme([[CHAPITRE_1]]), 0, 1, sans)).toThrow(RangeError);
});

it('les_modules_a_revoir_sont_les_plus_manques_trois_au_plus', () => {
  expect(modulesARevoir(cours, [])).toEqual([]);
  expect(modulesARevoir(cours, ['inconnu1'])).toEqual([]);
  expect(
    modulesARevoir(cours, [
      'q0000001',
      'e1000001',
      'e2000001',
      // Une phrase à un trou et un mot à corriger, que `modulesDesPosables` ne connaît pas.
      'fb000011',
      'fb000012',
      'fb000008',
      'w0000001',
    ]),
  ).toEqual([FICHE, EXERCICES, SCHEMA]);
});

/** Un passage du palier, remis après une réponse fausse à `manquee`. */
function passage(n: number, points: number, manquee: string, jour: string): Evenement[] {
  const remis = examenRemisDeTest(cours.cours.id, n + 1, `${jour}T08:00:00.001+01:00`);
  if (remis.type !== 'examen') throw new Error('attendu un examen');
  return [
    reponseDeTest(n, manquee, false, `${jour}T08:00:00.000+01:00`),
    { ...remis, resultat: { ...remis.resultat, points, questions: 10, palier: 'palier01' } },
  ];
}

it('le_verdict_suit_le_meilleur_passage_et_le_dernier_dit_quoi_revoir', () => {
  const planning = programme([[CHAPITRE_1], [CHAPITRE_2]]);
  const etats = (evenements: Evenement[], jour: string) =>
    etatsDesExamens(cours, planning, DEPART, evenements, jour).map(
      ({ palier: { id }, ...etat }) => ({ id, ...etat }),
    );
  const second = {
    id: 'palier02',
    ouverture: '2030-03-18',
    ouvert: false,
    verdict: undefined,
    aRevoir: [],
  };
  const premier = { id: 'palier01', ouverture: '2030-03-11', ouvert: true };
  expect(etats([], '2030-03-10')).toEqual([
    { ...premier, ouvert: false, verdict: undefined, aRevoir: [] },
    second,
  ]);
  const manque = passage(1, 5, 'q0000001', '2030-03-11');
  expect(etats(manque, '2030-03-11')).toEqual([
    { ...premier, verdict: 'a-repasser', aRevoir: [SCHEMA] },
    second,
  ]);
  const encore = [...manque, ...passage(3, 5, 'e1000001', '2030-03-12')];
  expect(etats(encore, '2030-03-12')[0].aRevoir).toEqual([EXERCICES]);
  const valide = [...encore, ...passage(5, 6, 'e1000001', '2030-03-13')];
  const moinsBon = [...valide, ...passage(7, 1, 'e1000001', '2030-03-14')];
  expect(etats(moinsBon, '2030-03-14')[0]).toEqual({
    ...premier,
    verdict: 'valide',
    aRevoir: [],
  });
});

it('sans_examen_de_palier_le_journal_n_est_pas_relu', () => {
  const piege = new Proxy<Evenement[]>([], {
    get: () => {
      throw new Error('le journal a été lu');
    },
  });
  expect(etatsDesExamens(cours, { etapes: [] }, DEPART, piege, '2030-03-14')).toEqual([]);
});

it('heute_annonce_sept_jours_avant_puis_offre_un_seul_examen', () => {
  const planning = programme([[CHAPITRE_1], [CHAPITRE_2], [EXERCICES]]);
  // Les examens s'ouvrent les 11, 18 et 25 mars.
  const dit = (jour: string, ...valides: string[]) => {
    const { annonce, offre } = examensDuJour(planning, DEPART, new Set(valides), jour);
    return [annonce && `${annonce.palier.id} ${annonce.ouverture}`, offre?.id];
  };
  expect(dit('2030-03-03')).toEqual([undefined, undefined]);
  expect(dit('2030-03-04')).toEqual(['palier01 2030-03-11', undefined]);
  expect(dit('2030-03-10')).toEqual(['palier01 2030-03-11', undefined]);
  expect(dit('2030-03-11')).toEqual(['palier02 2030-03-18', 'palier01']);
  expect(dit('2030-03-11', 'palier01')).toEqual(['palier02 2030-03-18', undefined]);
  // Le suivant s'ouvre : celui d'avant ne s'offre plus, même jamais validé.
  expect(dit('2030-03-18')).toEqual(['palier03 2030-03-25', 'palier02']);
  expect(dit('2030-03-18', 'palier02')).toEqual(['palier03 2030-03-25', undefined]);
  expect(dit('2030-05-01')).toEqual([undefined, 'palier03']);
});

it('un_examen_date_s_ouvre_a_sa_date_et_un_palier_sans_examen_n_en_a_pas', () => {
  const planning: Planning = {
    etapes: [],
    paliers: [
      { id: 'palier01', titre: 'A', but: 'a' },
      {
        id: 'palier02',
        titre: 'B',
        but: 'b',
        examen: { date: '2030-04-02', taille: 5, barre: 0.5 },
      },
    ],
  };
  expect(paliersAExamen(planning).map(({ id }) => id)).toEqual(['palier02']);
  expect(paliersAExamen({ etapes: [] })).toEqual([]);
  expect(examensDuJour(planning, DEPART, new Set(), '2030-04-02')).toStrictEqual({
    offre: planning.paliers?.[1],
  });
});
