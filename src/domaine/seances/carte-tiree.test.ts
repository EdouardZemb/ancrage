import { expect, it } from 'vitest';
import { estTiree, type UniteDeCarte, unitesHorsSerie } from '../cartes/unites.js';
import { analyserContenus } from '../contenu/analyse.js';
import { exempleDeCours, modifier } from '../contenu/exemple.fixture.js';
import type { Planning } from '../contenu/modele.js';
import { CHAPITRE_1, coursServiDeTest } from '../cours/cours.fixture.js';
import { type CoursPrepare, preparerCours } from '../cours/prepare.js';
import { reponseDeTest, serieDeTest } from '../evenements.fixture.js';
import { hasardDeterministe } from '../hasard.js';
import type { Evenement } from '../journal/evenement.js';
import { etatsDesUnites } from '../progression/etat.js';
import { unitesAFeuilleter, unitesDuChoix } from './cartes.js';
import { avertissementsDeChoix } from './choix-pauvres.js';
import { notionsEmployees } from './descente.js';
import { composerExamen } from './examen.js';
import { composerExamenDePalier, paliersAExamen } from './examen-de-palier.js';
import { duesDuJour, posablesDuCours } from './heute.js';
import { pretestDuJour } from './pretest.js';
import { optionsQcm, questionDeQuiz } from './quiz.js';

/*
 * Une carte tirée (lot MU2, MU2-D8) ne se pose que dans « Aujourd'hui » : ni à feuilleter, ni au quiz,
 * ni à l'examen blanc, ni au pré-test, et elle n'est la mauvaise réponse d'aucune autre. Les comptes la
 * gardent. Données factices, écrites à la main.
 */

const TIRAGE = { portee: 'sol', de: 'C', a: 'g', secondes: 60, seuil: 30 } as const;
const TIREE = 'c1000001';
const AUJOURDHUI = '2026-10-17';

/** Le cours d'essai, dont ces cartes du premier chapitre sont tirées. */
function coursAvecTirees(...ids: string[]): CoursPrepare {
  const base = coursServiDeTest();
  return preparerCours({
    ...base,
    modules: base.modules.map((module) =>
      module.type === 'cartes' && module.id === CHAPITRE_1
        ? {
            ...module,
            cartes: module.cartes.map((carte) =>
              ids.includes(carte.id) ? { ...carte, musique: { tirage: TIRAGE } } : carte,
            ),
          }
        : module,
    ),
  });
}

/*
 * Préparés dans chaque test, jamais au chargement : la mutation compterait sinon comme statiques
 * les mutants de tout ce que la préparation d'un cours à tirage traverse.
 */
const leCours = (): CoursPrepare => coursAvecTirees(TIREE);
function laTiree(): UniteDeCarte {
  const tiree = leCours().unites.find(({ id }) => id === TIREE);
  if (tiree === undefined) throw new Error('fixture');
  return tiree;
}

it('une_unite_est_tiree_si_sa_cle_musique_porte_un_tirage', () => {
  expect(
    leCours()
      .unites.filter(estTiree)
      .map(({ id }) => id),
  ).toEqual([TIREE]);
  expect(preparerCours(coursServiDeTest()).unites.filter(estTiree)).toEqual([]);
  expect(unitesHorsSerie(leCours().unites)).toEqual(
    leCours().unites.filter(({ id }) => id !== TIREE),
  );
});

it('les_comptes_la_gardent_les_cartes_a_feuilleter_non', () => {
  expect(unitesDuChoix(leCours(), CHAPITRE_1, 'direct').map(({ id }) => id)).toContain(TIREE);
  const aFeuilleter = unitesAFeuilleter(leCours(), CHAPITRE_1, 'mix');
  expect(aFeuilleter.map(({ id }) => id)).not.toContain(TIREE);
  expect(aFeuilleter).toHaveLength(unitesDuChoix(leCours(), CHAPITRE_1, 'mix').length - 1);
  // Sans carte tirée, rien ne change.
  const sans = preparerCours(coursServiDeTest());
  expect(unitesAFeuilleter(sans, CHAPITRE_1, 'mix')).toEqual(
    unitesDuChoix(sans, CHAPITRE_1, 'mix'),
  );
});

it('elle_n_est_la_mauvaise_reponse_d_aucune_autre', () => {
  const chapitre = unitesDuChoix(leCours(), CHAPITRE_1, 'mix');
  const autres = chapitre.filter((unite) => unite.sens === 'direct' && unite.id !== TIREE);
  expect(autres.length).toBeGreaterThan(3);
  for (let graine = 1; graine <= 40; graine++) {
    for (const unite of autres) {
      const options = optionsQcm(unite, chapitre, leCours().index, hasardDeterministe(graine));
      expect(options).not.toContain(laTiree().reponse);
    }
  }
  // Le même tirage, sans la clé : son verso sort bien parmi les options.
  const sans = preparerCours(coursServiDeTest());
  const nues = unitesDuChoix(sans, CHAPITRE_1, 'mix');
  const sorties = new Set<string>();
  for (let graine = 1; graine <= 40; graine++) {
    for (const unite of nues.filter((x) => x.sens === 'direct' && x.id !== TIREE)) {
      for (const x of optionsQcm(unite, nues, sans.index, hasardDeterministe(graine)))
        sorties.add(x);
    }
  }
  expect(sorties).toContain(laTiree().reponse);
});

it('le_quiz_ne_la_pose_pas', () => {
  const pool = unitesDuChoix(leCours(), CHAPITRE_1, 'direct');
  for (let graine = 1; graine <= 200; graine++) {
    const { unite } = questionDeQuiz(
      pool,
      new Map(),
      leCours().index,
      pool,
      hasardDeterministe(graine),
    );
    expect(unite.id).not.toBe(TIREE);
  }
  // Un chapitre de seules cartes tirées n'a pas de question.
  expect(() =>
    questionDeQuiz([laTiree()], new Map(), leCours().index, pool, hasardDeterministe(1)),
  ).toThrow(RangeError);
});

it('l_examen_blanc_ne_la_tire_pas', () => {
  const choix = { chapitres: [CHAPITRE_1], taille: 12, avecModules: false, chrono: false };
  const poses = (c: CoursPrepare) => {
    const ids = new Set<string>();
    for (let graine = 1; graine <= 30; graine++) {
      const examen = composerExamen(c, new Map(), choix, hasardDeterministe(graine));
      for (const question of examen.questions) {
        if (question.genre === 'carte') ids.add(question.unite.id);
      }
    }
    return ids;
  };
  expect(poses(preparerCours(coursServiDeTest()))).toContain(TIREE);
  expect(poses(leCours())).not.toContain(TIREE);
  expect(poses(leCours()).size).toBeGreaterThan(5);
});

const PLANNING: Planning = {
  etapes: [{ titre: 'Woche', seance: '2026-10-18', genre: 'cours', modules: [CHAPITRE_1] }],
};

it('le_pre_test_ne_la_pose_pas_et_ne_s_ouvre_pas_pour_elle_seule', () => {
  const propose = (c: CoursPrepare) =>
    pretestDuJour(PLANNING, AUJOURDHUI, AUJOURDHUI, c.unites, new Map(), []);
  const avec = propose(leCours());
  expect(avec?.neuves.map(({ id }) => id)).not.toContain(TIREE);
  expect(avec?.pool.map(({ id }) => id)).not.toContain(TIREE);
  expect(propose(preparerCours(coursServiDeTest()))?.neuves.map(({ id }) => id)).toContain(TIREE);
  // Une étape de seules cartes tirées : aucun pré-test.
  const toutes = coursServiDeTest().modules.flatMap((module) =>
    module.type === 'cartes' && module.id === CHAPITRE_1 ? module.cartes.map(({ id }) => id) : [],
  );
  expect(propose(coursAvecTirees(...toutes))).toBeUndefined();
});

it('le_controle_des_choix_pauvres_ne_la_juge_pas', () => {
  const CARTES = 'essai/cartes/02-vorsilben.yaml';
  const fichiers = modifier(
    exempleDeCours(),
    CARTES,
    'verso: "erfunden, nur zur Übung"',
    `verso: "erfunden, nur zur Übung"\n    musique: ${JSON.stringify({ tirage: TIRAGE })}`,
  );
  const lieux = (f: ReadonlyMap<string, string>) =>
    analyserContenus(f)
      .cours.flatMap(avertissementsDeChoix)
      .filter((a) => a.fichier === CARTES)
      .map((a) => a.lieu);
  expect(lieux(exempleDeCours())).toContain('cartes[0]');
  expect(lieux(fichiers)).not.toContain('cartes[0]');
  expect(lieux(fichiers)).toContain('cartes[1]');
});

it('la_descente_apres_une_faute_ne_la_pose_pas', () => {
  const autre = leCours().unites.find(({ id }) => id === 'c1000002');
  if (autre === undefined) throw new Error('fixture');
  const citant = { ...autre, emploie: [TIREE, 'c1000003'] };
  expect(notionsEmployees(citant, leCours().unites).map(({ id }) => id)).toEqual(['c1000003']);
  const sans = preparerCours(coursServiDeTest());
  expect(notionsEmployees(citant, sans.unites).map(({ id }) => id)).toEqual([TIREE, 'c1000003']);
});

it('une_serie_manquee_n_est_plus_due_le_jour_meme_mais_le_lendemain', () => {
  const posables = posablesDuCours(leCours());
  const a = `${AUJOURDHUI}T12:00:00.000+02:00`;
  const apres = (evenement: Evenement) => etatsDesUnites([evenement], leCours().cours.leitner);
  const dues = (evenement: Evenement, jour: string) =>
    duesDuJour(posables, apres(evenement), jour).map(({ id }) => id);
  expect(dues(serieDeTest(1, TIREE, false, 12, a), AUJOURDHUI)).toEqual([]);
  expect(dues(serieDeTest(1, TIREE, false, 12, a), '2026-10-18')).toEqual([TIREE]);
  // Une faute ordinaire, elle, revient le jour même.
  expect(dues(reponseDeTest(1, TIREE, false, a), AUJOURDHUI)).toEqual([TIREE]);
});

it('l_examen_de_palier_ne_la_tire_pas_et_ne_la_propose_pas', () => {
  const planning = {
    etapes: [
      {
        titre: 'Woche 1',
        semaine: 1,
        genre: 'cours' as const,
        modules: [CHAPITRE_1],
        palier: 'palier01',
      },
    ],
    paliers: [
      {
        id: 'palier01',
        titre: 'Stufe 1',
        but: 'x',
        examen: { semaine: 2, taille: 12, barre: 0.6 },
      },
    ],
  };
  const [vise] = paliersAExamen(planning);
  const lus = (c: CoursPrepare) => {
    const ids = new Set<string>();
    const options = new Set<string>();
    for (let graine = 1; graine <= 30; graine++) {
      const examen = composerExamenDePalier(
        c,
        new Map(),
        planning,
        vise,
        hasardDeterministe(graine),
      );
      for (const question of examen.questions) {
        if (question.genre !== 'carte') continue;
        ids.add(question.unite.id);
        for (const option of question.options ?? []) options.add(option);
      }
    }
    return { ids, options };
  };
  const sans = lus(preparerCours(coursServiDeTest()));
  expect(sans.ids).toContain(TIREE);
  const avec = lus(leCours());
  expect(avec.ids).not.toContain(TIREE);
  expect(avec.options).not.toContain(laTiree().reponse);
  expect(avec.ids.size).toBeGreaterThan(5);
});
