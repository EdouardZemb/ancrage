// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/preact';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useBlocDeQuestion } from './bloc-de-question.js';
import { PLACE_DE_LA_BARRE } from './composants-cours.js';
import { dansLeCours as dans } from './contexte-cours.fixture.js';
import {
  largeurDuDessin,
  PART_A_LIRE,
  PART_A_TOUCHER,
  useDessinDansLEcran,
} from './dessin-dans-l-ecran.js';

/** L'écran du test : happy-dom ne calcule aucune mise en page, et répond faux à la règle tactile. */
let tactile = true;
const ECRAN = 640;
const defiler = vi.fn();
/** La largeur du dessin à chaque défilement de la page. */
let largeursAuDefilement: string[] = [];

beforeEach(() => {
  tactile = true;
  defiler.mockClear();
  largeursAuDefilement = [];
  defiler.mockImplementation(() => largeursAuDefilement.push(dessin().style.maxWidth));
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe(): void {}
      disconnect(): void {}
    },
  );
  vi.stubGlobal('matchMedia', (regle: string) => ({
    matches: tactile && regle === '(hover: none) and (pointer: coarse)',
  }));
  vi.stubGlobal('innerHeight', ECRAN);
  vi.stubGlobal('scrollY', 0);
  vi.stubGlobal('scrollTo', defiler);
  // La boîte d'un élément du test est écrite sur lui ; celle du dessin suit la largeur qu'il a
  // reçue, en gardant ses proportions, comme un dessin à `viewBox`.
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const element = this as HTMLElement;
    const top = Number(element.dataset.haut ?? 0);
    const large = Number(element.dataset.large ?? 0);
    const posee = Number.parseFloat(element.style.maxWidth);
    const part = large > 0 && posee > 0 ? posee / large : 1;
    const height = (Number(element.dataset.bas ?? 0) - top) * part;
    return { top, bottom: top + height, height, width: large * part } as DOMRect;
  });
});

afterEach(() => {
  cleanup();
  document.documentElement.style.removeProperty(PLACE_DE_LA_BARRE);
  document.documentElement.style.removeProperty('scroll-padding-top');
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/**
 * Une question de schéma : sa carte, dont le dessin va de 100 à `finDuDessin` sur 280 px de large,
 * puis ses noms, jusqu'à `fin`.
 */
function Question(props: { question: string; part?: number; finDuDessin: number; fin: number }) {
  const carte = useDessinDansLEcran(props.question, props.part ?? PART_A_LIRE);
  const bloc = useBlocDeQuestion(props.question, '');
  return (
    <div class="bloc-question" ref={bloc}>
      <div class="card" ref={carte} data-haut="90" data-bas={props.finDuDessin + 40}>
        <svg class="sv" data-haut="100" data-bas={props.finDuDessin} data-large="280" />
      </div>
      <div class="options" data-haut={props.finDuDessin + 50} data-bas={props.fin} />
    </div>
  );
}

const dessin = () => document.querySelector('.sv') as SVGElement;

it('le_calcul_ne_donne_aucune_largeur_a_un_dessin_dont_le_bloc_tient', () => {
  expect(largeurDuDessin({ largeur: 280, hauteur: 400 }, 640, 640, 0.75)).toBeUndefined();
  expect(largeurDuDessin({ largeur: 280, hauteur: 400 }, 500, 640, 0.75)).toBeUndefined();
});

it('le_calcul_retire_au_dessin_ce_dont_le_bloc_depasse', () => {
  // Le bloc dépasse de 40 px : le dessin en perd 40 sur 400, donc un dixième de sa largeur.
  expect(largeurDuDessin({ largeur: 280, hauteur: 400 }, 680, 640, 0.75)).toBe(252);
  // Au pixel du dessous : le bloc tient, il ne dépasse pas d'une fraction.
  expect(largeurDuDessin({ largeur: 280, hauteur: 400 }, 641, 640, 0.75)).toBe(279);
});

it('le_calcul_ne_passe_pas_sous_la_part_que_le_dessin_garde', () => {
  // Juste les trois quarts, puis au-delà : le dessin garde 210 px sur 280.
  expect(largeurDuDessin({ largeur: 280, hauteur: 400 }, 740, 640, 0.75)).toBe(210);
  expect(largeurDuDessin({ largeur: 280, hauteur: 400 }, 900, 640, 0.75)).toBe(210);
  // Les neuf dixièmes : 252 px, là où les trois quarts en laissaient 210.
  expect(largeurDuDessin({ largeur: 280, hauteur: 400 }, 740, 640, 0.9)).toBe(252);
  // Un dessin sans hauteur n'a rien à perdre.
  expect(largeurDuDessin({ largeur: 280, hauteur: 0 }, 900, 640, 0.75)).toBeUndefined();
});

it('un_dessin_a_lire_garde_les_trois_quarts_de_sa_taille_un_dessin_a_toucher_les_neuf_dixiemes', () => {
  expect(PART_A_LIRE).toBe(0.75);
  expect(PART_A_TOUCHER).toBe(0.9);
});

it('le_dessin_d_un_bloc_qui_depasse_l_ecran_retrecit_a_l_arrivee', () => {
  // Le bloc va de 90 à 770 : 680 px pour un écran de 640, et un dessin haut de 400.
  render(dans(<Question question="q1" finDuDessin={500} fin={770} />));
  expect(dessin().style.maxWidth).toBe('252px');
});

it('la_place_offerte_au_dessin_est_celle_de_la_question_sous_la_marge_du_haut_et_sur_la_barre', () => {
  // La barre de la question d'avant garde 69 px, et le relais du staging 20 px en haut : il reste
  // 551 px au bloc, haut de 620. Le dessin perd 69 px sur 400.
  document.documentElement.style.setProperty(PLACE_DE_LA_BARRE, '69px');
  document.documentElement.style.setProperty('scroll-padding-top', '20px');
  render(dans(<Question question="q1" finDuDessin={500} fin={710} />));
  expect(dessin().style.maxWidth).toBe(`${Math.floor((280 * 331) / 400)}px`);
});

it('la_taille_du_dessin_ne_change_pas_avant_la_question_suivante', () => {
  const { rerender } = render(dans(<Question question="q1" finDuDessin={500} fin={770} />));
  expect(dessin().style.maxWidth).toBe('252px');

  // Le verdict remplace les noms, et le bloc est plus haut : le dessin garde sa taille.
  rerender(dans(<Question question="q1" finDuDessin={500} fin={900} />));
  expect(dessin().style.maxWidth).toBe('252px');

  // La question suivante dépasse de 20 px : sa taille est calculée sur le dessin entier, haut de
  // 400, et non sur le rétréci, haut de 360, qui en garderait 238 px.
  rerender(dans(<Question question="q2" finDuDessin={500} fin={750} />));
  expect(dessin().style.maxWidth).toBe('266px');

  // Celle d'après tient dans l'écran : le dessin retrouve sa taille.
  rerender(dans(<Question question="q3" finDuDessin={400} fin={600} />));
  expect(dessin().style.maxWidth).toBe('');
});

it('le_dessin_garde_sa_taille_quand_le_bloc_tient_ou_sans_ecran_tactile', () => {
  render(dans(<Question question="q1" finDuDessin={400} fin={730} />));
  expect(dessin().style.maxWidth).toBe('');
  cleanup();

  tactile = false;
  render(dans(<Question question="q1" finDuDessin={500} fin={770} />));
  expect(dessin().style.maxWidth).toBe('');
});

it('la_part_que_le_dessin_garde_borne_ce_qu_il_perd_et_la_mesure_se_refait_quand_elle_change', () => {
  // Le bloc dépasse de 200 px, la moitié du dessin : à toucher, il n'en perd que le dixième.
  const { rerender } = render(
    dans(<Question question="q1" part={PART_A_TOUCHER} finDuDessin={500} fin={930} />),
  );
  expect(dessin().style.maxWidth).toBe('252px');
  // La même question, à lire : la mesure repart du dessin entier, et il en perd le quart.
  rerender(dans(<Question question="q1" part={PART_A_LIRE} finDuDessin={500} fin={930} />));
  expect(dessin().style.maxWidth).toBe('210px');
});

it('la_question_se_place_apres_que_son_dessin_a_pris_sa_taille', () => {
  // Le bloc dépasse sous l'écran : la page défile, et le dessin a déjà sa largeur à ce moment.
  render(dans(<Question question="q1" finDuDessin={500} fin={770} />));
  expect(defiler).toHaveBeenCalled();
  expect(largeursAuDefilement[0]).toBe('252px');
});
