// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { CHAPITRE_1, coursServiDeTest } from '../../domaine/cours/cours.fixture.js';
import { preparerCours } from '../../domaine/cours/prepare.js';
import { hasardDeterministe } from '../../domaine/hasard.js';
import { composerExamen } from '../../domaine/seances/examen.js';
import type { Passage } from '../../domaine/seances/examen-garde.js';
import { ecrirePassage, effacerPassages, lirePassage } from './passage-garde.js';

/* Données factices, écrites à la main (invariant 7). */

const cours = preparerCours(coursServiDeTest());
const ID = cours.cours.id;
const ALICE = 'alice';
const BERTHE = 'berthe';

const passage: Passage = {
  examen: composerExamen(
    cours,
    new Map(),
    { chapitres: [CHAPITRE_1], taille: 3, avecModules: false, chrono: false },
    hasardDeterministe(3),
  ),
  reponses: [undefined, 'x', undefined],
  indice: 2,
  debut: 1_000,
  echeance: null,
  confirmer: false,
  resultat: null,
};

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  sessionStorage.clear();
  localStorage.clear();
});

it('un_passage_ecrit_se_relit_pour_sa_personne_et_son_cours', () => {
  expect(lirePassage(ALICE, cours)).toBeNull();

  ecrirePassage(ALICE, ID, passage);

  expect(lirePassage(ALICE, cours)).toEqual(passage);
  expect(lirePassage(BERTHE, cours)).toBeNull();
  // Rien ne va au stockage qui survit à l'application.
  expect(localStorage.length).toBe(0);
});

it('null_efface_le_passage', () => {
  ecrirePassage(ALICE, ID, passage);
  ecrirePassage(ALICE, ID, null);

  expect(sessionStorage.length).toBe(0);
});

it('effacer_ne_garde_que_la_personne_nommee', () => {
  sessionStorage.setItem('autre', 'reste');
  ecrirePassage(ALICE, ID, passage);
  ecrirePassage(BERTHE, ID, passage);

  effacerPassages(BERTHE);
  expect(lirePassage(ALICE, cours)).toBeNull();
  expect(lirePassage(BERTHE, cours)).not.toBeNull();

  effacerPassages();
  expect(lirePassage(BERTHE, cours)).toBeNull();
  expect(sessionStorage.getItem('autre')).toBe('reste');
});

it('un_texte_illisible_ou_un_stockage_refuse_ne_plante_pas', () => {
  sessionStorage.setItem(`ancrage.pruefung.${ALICE}.${ID}`, '{');
  expect(lirePassage(ALICE, cours)).toBeNull();

  vi.stubGlobal('sessionStorage', undefined);
  expect(lirePassage(ALICE, cours)).toBeNull();
  expect(() => ecrirePassage(ALICE, ID, passage)).not.toThrow();
  expect(() => effacerPassages()).not.toThrow();
});
