// @vitest-environment happy-dom
/*
 * Le morceau de gravure qui ne se charge pas (un appareil resté sans réseau avant le précache) : la carte
 * le dit à la place de la portée, et reste une carte.
 */
import { cleanup, fireEvent, waitFor } from '@testing-library/preact';
import { afterEach, expect, it, vi } from 'vitest';
import { coursAvecChampsDeCarte, coursServiDeTest } from '../../../domaine/cours/cours.fixture.js';
import { contexteDeTest, rendreDansLeCours } from '../contexte-cours.fixture.js';
import { Quiz } from '../onglets/Quiz.js';
import { TEXTES_COURS } from '../textes-cours.js';
import { Portee } from './Portee.js';
import { reduireLeQuizALInverse } from './quiz-d-une-carte.fixture.js';

vi.mock('./gravure.js', () => {
  throw new Error('morceau introuvable');
});

afterEach(cleanup);

it('sans_le_morceau_de_gravure_la_portee_dit_qu_elle_ne_s_affiche_pas', async () => {
  rendreDansLeCours(<Portee extrait={{ portee: 'sol', notes: 'C' }} />, contexteDeTest());
  const portee = document.querySelector('.portee') as HTMLElement;
  await waitFor(() => expect(portee.dataset.etat).toBe('echec'));
  expect(portee.textContent).toBe(TEXTES_COURS.de.musique_echec);
  expect(portee.querySelector('svg')).toBeNull();
});

it('des_portees_a_choisir_qui_ne_se_dessinent_pas_ne_rangent_aucune_reponse', async () => {
  const HERZ = 'c1000001';
  const contexte = contexteDeTest({
    cours: coursAvecChampsDeCarte(coursServiDeTest(), HERZ, {
      musique: {
        reponse: { portee: 'sol', notes: 'C' },
        distracteurs: [{ portee: 'sol', notes: 'D' }],
      },
    }),
  });
  reduireLeQuizALInverse(contexte, HERZ);
  history.replaceState(null, '', '/cours/cs000001/quiz');
  rendreDansLeCours(<Quiz />, contexte);
  const options = [...document.querySelectorAll<HTMLButtonElement>('.options.en-portees button')];
  expect(options).toHaveLength(2);
  // En attente du morceau, puis en échec : un toucher ou une touche ne choisit rien.
  fireEvent.click(options[0]);
  await waitFor(() =>
    expect(document.querySelectorAll('.options [data-etat="echec"]')).toHaveLength(2),
  );
  fireEvent.click(options[1]);
  fireEvent.keyDown(document.body, { key: '1' });
  expect(contexte.enregistrer).not.toHaveBeenCalled();
  expect(options.every((x) => x.className === '')).toBe(true);
});
