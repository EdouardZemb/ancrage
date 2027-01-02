// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { useRef } from 'preact/hooks';
import { afterEach, expect, it, vi } from 'vitest';
import { contexteDeTest } from '../contexte-cours.fixture.js';
import { ContexteDuCours } from '../contexte-cours.js';
import { TEXTES_COURS } from '../textes-cours.js';
import { ListeDesMots } from './EcouteDesMots.js';
import { ContexteDeLOreille, type Oreille } from './oreille-du-cours.js';

/* La liste des mots affichés (LG3-D9). Le toucher d'un mot demande une vraie page : `e2e/`. */

const t = TEXTES_COURS.de;
const direLeMot = vi.fn(async (_mot: string) => true);
const oreille = {
  table: new Map([
    ['der', { ambigu: false }],
    ['topf', { ambigu: false }],
    ['lampe', { ambigu: true }],
  ]),
  direLeMot,
} as unknown as Oreille;

function Ecran({ sourd }: { sourd?: boolean }) {
  const panneau = useRef<HTMLDivElement>(null);
  return (
    <ContexteDuCours.Provider value={contexteDeTest()}>
      <ContexteDeLOreille.Provider value={sourd ? undefined : oreille}>
        <div ref={panneau}>
          <p style={{ display: 'block' }}>
            Der <b>Top</b>f. La lampe.
          </p>
          <span class="hors-ecran">der Topf die Lampe</span>
          <div style={{ display: 'block' }}>der Topf, die Lampe</div>
          <ListeDesMots panneau={panneau} />
        </div>
      </ContexteDeLOreille.Provider>
    </ContexteDuCours.Provider>
  );
}

const ouvrir = () =>
  act(async () => void fireEvent.click(screen.getByRole('button', { name: t.mots_ouvrir })));
const mots = () => [...document.querySelectorAll<HTMLElement>('.mots-a-dire button')];

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it('chaque_mot_affiche_qui_se_dit_est_dans_la_liste_une_fois', async () => {
  render(<Ecran />);
  await ouvrir();
  // « lampe » ne se dit que dans une phrase de la langue apprise, et aucune ne l'affiche à part.
  expect(mots().map((mot) => mot.textContent)).toEqual(['Der', 'Topf', 'Lampe']);
  await act(async () => void fireEvent.click(mots()[1]));
  expect(direLeMot).toHaveBeenCalledExactlyOnceWith('Topf');
});

it('la_liste_est_un_arret_de_tabulation_puis_les_fleches', async () => {
  render(<Ecran />);
  await ouvrir();
  const arrets = () => mots().map(({ tabIndex }) => tabIndex);
  expect(arrets()).toEqual([0, -1, -1]);
  const appuyer = (key: string) =>
    act(async () => void fireEvent.keyDown(mots()[0].parentElement as HTMLElement, { key }));
  await appuyer('ArrowLeft');
  expect(arrets()).toEqual([-1, -1, 0]);
  expect(document.activeElement).toBe(mots()[2]);
  await appuyer('ArrowDown');
  await appuyer('a');
  expect(arrets()).toEqual([0, -1, -1]);
});

it('sans_oreille_il_n_y_a_pas_de_bouton', () => {
  render(<Ecran sourd />);
  expect(screen.queryByRole('button')).toBeNull();
});
