// @vitest-environment happy-dom
import { cleanup, fireEvent } from '@testing-library/preact';
import type { ComponentChild } from 'preact';
import { afterEach, expect, it, vi } from 'vitest';
import {
  contexteDeTest,
  ficheOuverteDeTest,
  rendreDansUnCoursVivant,
} from '../contexte-cours.fixture.js';
import { Cartes } from './Cartes.js';
import { Examen } from './Examen.js';
import { Exercices } from './Exercices.js';
import { Feuilles } from './Feuilles.js';
import { Heute } from './Heute.js';
import { Mots } from './Mots.js';
import { boutons } from './onglets.fixture.js';
import { Quiz } from './Quiz.js';
import { Schemas } from './Schemas.js';

afterEach(cleanup);

/** Rend l'onglet avec un espion à la place du signal « en séance » de l'écran du cours. */
function rendre(onglet: ComponentChild) {
  const contexte = contexteDeTest({ evenements: [ficheOuverteDeTest()] });
  const signal = vi.fn();
  contexte.useEnSeance = signal;
  rendreDansUnCoursVivant(onglet, contexte);
  return signal;
}

it('chaque_onglet_dit_a_l_ecran_du_cours_s_il_montre_une_question', () => {
  // U1-D5 : l'en-tête se réduit dès qu'une question est à l'écran, donc dès l'ouverture de ces
  // onglets, et rien ne saute à la première réponse. La liste des fiches et le départ de la Prüfung
  // n'en montrent pas : ils gardent l'en-tête entier jusqu'au choix de la personne.
  const onglets: [string, ComponentChild][] = [
    ['heute', <Heute key="heute" />],
    ['cartes', <Cartes key="cartes" />],
    ['quiz', <Quiz key="quiz" />],
    ['mots', <Mots key="mots" />],
    ['schemas', <Schemas key="schemas" />],
    ['exercices', <Exercices key="exercices" />],
    ['feuilles', <Feuilles key="feuilles" />],
    ['examen', <Examen key="examen" />],
  ];
  const vus: Record<string, unknown> = {};
  for (const [nom, onglet] of onglets) {
    const signal = rendre(onglet);
    expect(signal, nom).toHaveBeenCalled();
    vus[nom] = signal.mock.lastCall?.[0];
    cleanup();
  }
  expect(vus).toEqual({
    heute: true,
    cartes: true,
    quiz: true,
    mots: true,
    schemas: true,
    exercices: true,
    feuilles: false,
    examen: false,
  });
});

it('une_reponse_au_quiz_garde_l_en_tete_reduit', () => {
  const signal = rendre(<Quiz />);
  fireEvent.click(boutons()[0] as HTMLButtonElement);
  expect(signal.mock.calls.every(([actif]) => actif === true)).toBe(true);
});
