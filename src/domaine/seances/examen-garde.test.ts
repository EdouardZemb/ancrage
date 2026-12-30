import { expect, it } from 'vitest';
import {
  CHAPITRE_1,
  CHAPITRE_2,
  coursAvecDeuxGroupesDeTextes,
  coursServiDeTest,
} from '../cours/cours.fixture.js';
import { type CoursPrepare, preparerCours } from '../cours/prepare.js';
import type { CoursServi } from '../cours/servi.js';
import { hasardDeterministe } from '../hasard.js';
import { composerExamen, corrigerExamen } from './examen.js';
import { garderPassage, type Passage, relirePassage } from './examen-garde.js';

/* Données factices, écrites à la main (invariant 7). */

const cours = preparerCours(coursServiDeTest());

/** Un examen de tout le cours, modules compris, assez long pour poser chaque genre de question. */
function passage(surcharge: Partial<Passage> = {}, c: CoursPrepare = cours): Passage {
  const examen = composerExamen(
    c,
    new Map(),
    { chapitres: [CHAPITRE_1, CHAPITRE_2], taille: 200, avecModules: true, chrono: true },
    hasardDeterministe(7),
  );
  return {
    examen,
    reponses: [],
    indice: 0,
    debut: 1_000,
    echeance: 9_000,
    confirmer: false,
    resultat: null,
    ...surcharge,
  };
}

/** Le passage gardé puis relu, à travers le JSON du stockage. */
const allerRetour = (p: Passage, c: CoursPrepare = cours) =>
  relirePassage(JSON.parse(JSON.stringify(garderPassage(p))), c);

/** Le cours servi, son texte JSON changé : un contenu publié entre-temps. */
function coursChange(avant: string, apres: string): CoursPrepare {
  const texte = JSON.stringify(coursServiDeTest());
  expect(texte).toContain(avant);
  return preparerCours(JSON.parse(texte.replaceAll(avant, apres)) as CoursServi);
}

it('un_passage_de_chaque_genre_revient_tel_quel', () => {
  const p = passage({ confirmer: true });
  expect(new Set(p.examen.questions.map(({ genre }) => genre))).toEqual(
    new Set(['carte', 'mot', 'schema', 'jeton', 'exercice', 'feuille']),
  );
  // À choix et à taper.
  expect(p.examen.questions.some(({ options }) => options === undefined)).toBe(true);

  const n = p.examen.questions.length;
  const reponses = p.examen.questions.map((_, i) =>
    i % 3 === 0 ? undefined : i % 3 === 1 ? 0 : 'x',
  );
  expect(allerRetour({ ...p, reponses, indice: n - 1 })).toStrictEqual({
    ...p,
    reponses,
    indice: n - 1,
  });
});

it('un_cours_de_cartes_seules_garde_et_relit_son_examen', () => {
  const servi = coursServiDeTest();
  const cartes = preparerCours({
    ...servi,
    modules: servi.modules.filter(({ type }) => type === 'cartes' || type === 'examen'),
  });
  const p = passage({}, cartes);

  expect(p.examen.questions.length).toBeGreaterThan(0);
  expect(allerRetour({ ...p, reponses: p.examen.questions.map(() => 0) }, cartes)).toStrictEqual({
    ...p,
    reponses: p.examen.questions.map(() => 0),
  });
});

it('une_question_sans_reponse_le_reste', () => {
  const relu = allerRetour(passage({ reponses: [undefined, 1], indice: 2 }));

  expect(relu?.reponses.slice(0, 3)).toEqual([undefined, 1, undefined]);
  expect(relu?.indice).toBe(2);
});

it('sans_chrono_l_echeance_reste_vide', () => {
  expect(allerRetour(passage({ echeance: null }))?.echeance).toBeNull();
});

it('un_examen_remis_se_recorrige_a_la_relecture', () => {
  const p = passage({ reponses: [0, 1, 2, 'x'] });
  const correction = corrigerExamen(cours, p.examen, p.reponses);

  const relu = allerRetour({ ...p, resultat: { correction, minutes: 4 } });

  expect(relu?.resultat).toEqual({ correction, minutes: 4 });
});

it('ce_qui_est_garde_ne_porte_pas_l_enonce_des_questions', () => {
  const p = passage();
  const texte = JSON.stringify(garderPassage(p));

  const [exercice] = p.examen.questions.filter((q) => q.genre === 'exercice');
  expect(exercice?.exercice.invite).toBeTruthy();
  expect(texte).not.toContain(exercice?.exercice.invite);
});

it('une_question_que_le_cours_n_a_plus_abandonne_tout', () => {
  const p = passage();
  const [carte] = p.examen.questions.filter((q) => q.genre === 'carte');
  const id = carte?.unite.carte ?? '';

  expect(allerRetour(p, coursChange(`"${id}"`, '"c9999999"'))).toBeUndefined();
});

it('une_bonne_reponse_changee_abandonne_tout', () => {
  const p = passage();
  const [mot] = p.examen.questions.filter((q) => q.genre === 'mot');
  const sens = mot?.mot.sens ?? '';

  expect(allerRetour(p, coursChange(`"${sens}"`, '"anders"'))).toBeUndefined();
});

it('une_question_a_choix_sans_ses_options_est_refusee', () => {
  for (const genre of ['mot', 'schema', 'jeton'] as const) {
    const garde = garderPassage(passage());
    const rang = passage().examen.questions.findIndex((q) => q.genre === genre);
    const questions = garde.questions.map(({ id, options }, i) =>
      i === rang || options === undefined ? { id } : { id, options },
    );
    expect(relirePassage({ ...garde, questions }, cours)).toBeUndefined();
  }
});

it('un_rang_hors_de_l_examen_ou_une_forme_inconnue_est_refuse', () => {
  const garde = garderPassage(passage());

  expect(relirePassage({ ...garde, indice: garde.questions.length }, cours)).toBeUndefined();
  expect(relirePassage({ ...garde, v: 2 }, cours)).toBeUndefined();
  expect(relirePassage({ ...garde, enPlus: 1 }, cours)).toBeUndefined();
  expect(relirePassage({ ...garde, reponses: [true] }, cours)).toBeUndefined();
  expect(relirePassage(null, cours)).toBeUndefined();
  expect(relirePassage(garde, cours)).toBeDefined();
});

it('un_examen_de_palier_garde_son_palier_un_examen_libre_n_en_a_pas', () => {
  const libre = passage();
  expect(garderPassage(libre)).not.toHaveProperty('palier');
  expect(relirePassage(garderPassage(libre), cours)?.examen).not.toHaveProperty('palier');
  const duPalier = { ...libre, examen: { ...libre.examen, palier: 'palier01' } };
  const relu = relirePassage(JSON.parse(JSON.stringify(garderPassage(duPalier))), cours);
  expect(relu?.examen.palier).toBe('palier01');
});

it('un_examen_garde_retrouve_les_textes_de_chaque_groupe', () => {
  const deux = preparerCours(coursAvecDeuxGroupesDeTextes());
  const p = passage({}, deux);
  const textes = p.examen.questions.flatMap((q) => (q.genre === 'jeton' ? [q.texte.id] : []));
  expect(new Set(textes)).toEqual(new Set(['t1000001', 't1000002', 't3000001']));
  expect(allerRetour(p, deux)?.examen).toStrictEqual(p.examen);
});
