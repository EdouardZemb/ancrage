// @vitest-environment happy-dom
import { act, cleanup, render } from '@testing-library/preact';
import type { ComponentChild } from 'preact';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { barres, placeGardee } from './barre-de-reponse.fixture.js';
import { BarreDeReponse, PLACE_DE_LA_BARRE, useQuestionPosee } from './composants-cours.js';
import { contexteDeTest } from './contexte-cours.fixture.js';
import { ContexteDuCours } from './contexte-cours.js';

const contexte = contexteDeTest();

/** `noeud` dans un cours, l'encart des nouveautés refermé ou, avec `encartOuvert`, encore ouvert. */
function dans(noeud: ComponentChild, encartOuvert = false) {
  return (
    <ContexteDuCours.Provider value={{ ...contexte, encartOuvert }}>
      {noeud}
    </ContexteDuCours.Provider>
  );
}

/** La hauteur que le navigateur donnerait à la barre : happy-dom n'en calcule aucune. */
let hauteur = 0;
/** Les fonctions que la page a données à l'observateur de taille, qu'happy-dom n'appelle jamais. */
let observees: Array<() => void> = [];

beforeEach(() => {
  hauteur = 64;
  observees = [];
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
    () => ({ height: hauteur }) as DOMRect,
  );
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private readonly rappel: () => void) {}
      observe(_element: Element, options?: ResizeObserverOptions): void {
        // La boîte entière de la barre : sa marge intérieure change avec le bord sûr de l'écran.
        if (options?.box === 'border-box') observees.push(this.rappel);
      }
      disconnect(): void {
        observees = observees.filter((rappel) => rappel !== this.rappel);
      }
    },
  );
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

type Etape = 'verifier' | 'suite' | 'sans-barre';

/** Une question à saisir : « Prüfen » dans son formulaire, puis la suite, ailleurs dans le document. */
function Question(props: { etape: Etape }) {
  useQuestionPosee();
  return (
    <div>
      {props.etape === 'verifier' && (
        <form>
          <BarreDeReponse contenu="verifier">
            <button type="submit">Prüfen</button>
          </BarreDeReponse>
        </form>
      )}
      {props.etape === 'suite' && (
        <BarreDeReponse contenu="suite">
          <button type="button">Weiter</button>
        </BarreDeReponse>
      )}
    </div>
  );
}

it('la_barre_entoure_ses_boutons_la_ou_ils_sont_dans_le_document', () => {
  render(dans(<Question etape="verifier" />));

  const bouton = document.querySelector('button');
  expect(barres()).toHaveLength(1);
  expect(bouton?.parentElement).toBe(barres()[0]);
  expect(barres()[0].parentElement?.tagName).toBe('FORM');
});

it('la_page_garde_la_hauteur_de_la_barre_des_son_rendu_arrondie_au_pixel_du_dessus', () => {
  hauteur = 63.2;
  render(dans(<Question etape="verifier" />));

  expect(placeGardee()).toBe('64px');
});

it('la_place_gardee_suit_la_hauteur_de_la_barre', () => {
  render(dans(<Question etape="verifier" />));
  expect(observees).toHaveLength(1);

  hauteur = 112;
  act(() => observees[0]());

  expect(placeGardee()).toBe('112px');
});

it('une_barre_qui_en_remplace_une_autre_ne_fait_pas_retomber_la_place', () => {
  const { rerender } = render(dans(<Question etape="verifier" />));
  const racine = document.documentElement.style;
  const ecrites = vi.spyOn(racine, 'setProperty');
  const retirees = vi.spyOn(racine, 'removeProperty');
  hauteur = 80;

  rerender(dans(<Question etape="suite" />));

  expect(retirees).not.toHaveBeenCalled();
  expect(ecrites.mock.calls).toEqual([[PLACE_DE_LA_BARRE, '80px']]);
  expect(placeGardee()).toBe('80px');
  // L'observateur de la barre partie ne mesure plus rien.
  expect(observees).toHaveLength(1);
});

it('la_question_garde_la_place_de_sa_derniere_barre_puis_la_rend_en_partant', () => {
  const { rerender, unmount } = render(dans(<Question etape="suite" />));

  rerender(dans(<Question etape="sans-barre" />));
  expect(barres()).toHaveLength(0);
  expect(placeGardee()).toBe('64px');

  unmount();
  expect(placeGardee()).toBe('');
});

it('la_barre_est_sourde_au_doigt_400_ms_quand_elle_parait', () => {
  vi.useFakeTimers();
  render(dans(<Question etape="verifier" />));
  const [barre] = barres();

  expect(barre.hasAttribute('data-sourde')).toBe(true);
  vi.advanceTimersByTime(399);
  expect(barre.hasAttribute('data-sourde')).toBe(true);
  vi.advanceTimersByTime(1);
  expect(barre.hasAttribute('data-sourde')).toBe(false);
});

/** L'écoute : la même barre, dont les boutons changent de nom avec la réponse. */
function Ecoute(props: { dite: boolean }) {
  useQuestionPosee();
  return (
    <BarreDeReponse contenu={props.dite ? 'jugement' : 'ecoute'}>
      <button type="button">{props.dite ? 'Gewusst' : 'Antwort hören'}</button>
    </BarreDeReponse>
  );
}

it('la_barre_redevient_sourde_quand_son_contenu_change_et_pas_a_un_simple_rendu', () => {
  vi.useFakeTimers();
  const { rerender } = render(dans(<Ecoute dite={false} />));
  const [barre] = barres();
  vi.advanceTimersByTime(400);

  rerender(dans(<Ecoute dite={false} />));
  expect(barre.hasAttribute('data-sourde')).toBe(false);

  rerender(dans(<Ecoute dite />));
  expect(barres()[0]).toBe(barre);
  expect(barre.hasAttribute('data-sourde')).toBe(true);
  vi.advanceTimersByTime(400);
  expect(barre.hasAttribute('data-sourde')).toBe(false);
});

it('une_barre_partie_avant_la_fin_du_delai_ne_laisse_aucune_minuterie', () => {
  vi.useFakeTimers();
  const { unmount } = render(dans(<Ecoute dite={false} />));

  unmount();

  expect(vi.getTimerCount()).toBe(0);
});

it('sous_l_encart_des_nouveautes_la_barre_reste_a_sa_place_puis_va_au_bas_de_l_ecran', () => {
  // L'encart ouvert, la page ne bouge pas et le début de l'onglet se voit sous lui (U2-D2) : la
  // barre n'a pas la marque que la feuille de style fixe au bas de l'écran.
  const { rerender } = render(dans(<Question etape="verifier" />, true));
  const [barre] = barres();
  expect(barre.className).toBe('barre-reponse');

  rerender(dans(<Question etape="verifier" />));

  expect(barres()).toEqual([barre]);
  expect(barre.className).toBe('barre-reponse au-bas');
});

/** La marque de la racine de la page qui rend sourde la place d'une barre partie (U2-D15). */
const barrePartie = () => document.documentElement.hasAttribute('data-barre-partie');

it('la_barre_partie_la_question_restee_sa_place_n_ecoute_pas_le_doigt_400_ms', () => {
  // « Weiter », puis une question dont les réponses sont dans la page : le second toucher tombe
  // là où était la barre, et ne doit rien choisir.
  vi.useFakeTimers();
  const { rerender } = render(dans(<Question etape="suite" />));
  vi.advanceTimersByTime(400);
  expect(barrePartie()).toBe(false);

  rerender(dans(<Question etape="sans-barre" />));

  expect(barrePartie()).toBe(true);
  vi.advanceTimersByTime(399);
  expect(barrePartie()).toBe(true);
  vi.advanceTimersByTime(1);
  expect(barrePartie()).toBe(false);
  expect(vi.getTimerCount()).toBe(0);
});

it('une_barre_repartie_pendant_le_delai_le_fait_repartir', () => {
  vi.useFakeTimers();
  const { rerender } = render(dans(<Question etape="suite" />));
  rerender(dans(<Question etape="sans-barre" />));
  vi.advanceTimersByTime(300);
  rerender(dans(<Question etape="verifier" />));
  rerender(dans(<Question etape="sans-barre" />));

  vi.advanceTimersByTime(399);
  expect(barrePartie()).toBe(true);
  vi.advanceTimersByTime(1);
  expect(barrePartie()).toBe(false);
  expect(vi.getTimerCount()).toBe(0);
});

it('la_question_partie_rien_ne_reste_sourd_ni_aucune_minuterie', () => {
  vi.useFakeTimers();
  // La question part avec sa barre : la page n'a plus de place gardée, rien à rendre sourd.
  const avecSaBarre = render(dans(<Question etape="suite" />));
  avecSaBarre.unmount();
  expect(barrePartie()).toBe(false);
  expect(vi.getTimerCount()).toBe(0);

  // La barre part, puis la question, avant la fin du délai.
  const puisLaQuestion = render(dans(<Question etape="suite" />));
  puisLaQuestion.rerender(dans(<Question etape="sans-barre" />));
  expect(barrePartie()).toBe(true);
  puisLaQuestion.unmount();
  expect(barrePartie()).toBe(false);
  expect(vi.getTimerCount()).toBe(0);
});
