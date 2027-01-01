import { expect, it } from 'vitest';
import { estTiree, unitesHorsSerie } from '../cartes/unites.js';
import { analyserContenus } from '../contenu/analyse.js';
import { exempleDeCours, modifier } from '../contenu/exemple.fixture.js';
import type { Planning } from '../contenu/modele.js';
import { CHAPITRE_1, coursServiDeTest } from '../cours/cours.fixture.js';
import { type CoursPrepare, preparerCours } from '../cours/prepare.js';
import { hasardDeterministe } from '../hasard.js';
import { unitesAFeuilleter, unitesDuChoix } from './cartes.js';
import { avertissementsDeChoix } from './choix-pauvres.js';
import { composerExamen } from './examen.js';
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

const cours = coursAvecTirees(TIREE);
const tiree = cours.unites.find(({ id }) => id === TIREE);
if (tiree === undefined) throw new Error('fixture');

it('une_unite_est_tiree_si_sa_cle_musique_porte_un_tirage', () => {
  expect(cours.unites.filter(estTiree).map(({ id }) => id)).toEqual([TIREE]);
  expect(preparerCours(coursServiDeTest()).unites.filter(estTiree)).toEqual([]);
  expect(unitesHorsSerie(cours.unites)).toEqual(cours.unites.filter(({ id }) => id !== TIREE));
});

it('les_comptes_la_gardent_les_cartes_a_feuilleter_non', () => {
  expect(unitesDuChoix(cours, CHAPITRE_1, 'direct').map(({ id }) => id)).toContain(TIREE);
  const aFeuilleter = unitesAFeuilleter(cours, CHAPITRE_1, 'mix');
  expect(aFeuilleter.map(({ id }) => id)).not.toContain(TIREE);
  expect(aFeuilleter).toHaveLength(unitesDuChoix(cours, CHAPITRE_1, 'mix').length - 1);
  // Sans carte tirée, rien ne change.
  const sans = preparerCours(coursServiDeTest());
  expect(unitesAFeuilleter(sans, CHAPITRE_1, 'mix')).toEqual(
    unitesDuChoix(sans, CHAPITRE_1, 'mix'),
  );
});

it('elle_n_est_la_mauvaise_reponse_d_aucune_autre', () => {
  const chapitre = unitesDuChoix(cours, CHAPITRE_1, 'mix');
  const autres = chapitre.filter((unite) => unite.sens === 'direct' && unite.id !== TIREE);
  expect(autres.length).toBeGreaterThan(3);
  for (let graine = 1; graine <= 40; graine++) {
    for (const unite of autres) {
      const options = optionsQcm(unite, chapitre, cours.index, hasardDeterministe(graine));
      expect(options).not.toContain(tiree.reponse);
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
  expect(sorties).toContain(tiree.reponse);
});

it('le_quiz_ne_la_pose_pas', () => {
  const pool = unitesDuChoix(cours, CHAPITRE_1, 'direct');
  for (let graine = 1; graine <= 200; graine++) {
    const { unite } = questionDeQuiz(
      pool,
      new Map(),
      cours.index,
      pool,
      hasardDeterministe(graine),
    );
    expect(unite.id).not.toBe(TIREE);
  }
  // Un chapitre de seules cartes tirées n'a pas de question.
  expect(() =>
    questionDeQuiz([tiree], new Map(), cours.index, pool, hasardDeterministe(1)),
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
  expect(poses(cours)).not.toContain(TIREE);
  expect(poses(cours).size).toBeGreaterThan(5);
});

const PLANNING: Planning = {
  etapes: [{ titre: 'Woche', seance: '2026-10-18', genre: 'cours', modules: [CHAPITRE_1] }],
};

it('le_pre_test_ne_la_pose_pas_et_ne_s_ouvre_pas_pour_elle_seule', () => {
  const propose = (c: CoursPrepare) =>
    pretestDuJour(PLANNING, AUJOURDHUI, AUJOURDHUI, c.unites, new Map(), []);
  const avec = propose(cours);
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
