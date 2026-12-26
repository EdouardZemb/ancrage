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

it('chaque_onglet_a_serie_dit_a_l_ecran_du_cours_s_il_est_en_seance', () => {
  // U1-D5 : l'en-tête se réduit pour chacun de ces onglets. Avant toute réponse, aucun n'est en
  // séance ; un onglet qui ne le dirait plus garderait l'en-tête entier sans que rien n'échoue.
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
  for (const [nom, onglet] of onglets) {
    const signal = rendre(onglet);
    expect(signal, nom).toHaveBeenCalled();
    expect(
      signal.mock.calls.every(([actif]) => actif === false),
      nom,
    ).toBe(true);
    cleanup();
  }
});

it('une_reponse_au_quiz_met_l_onglet_en_seance', () => {
  const signal = rendre(<Quiz />);
  fireEvent.click(boutons()[0] as HTMLButtonElement);
  expect(signal).toHaveBeenLastCalledWith(true);
});
