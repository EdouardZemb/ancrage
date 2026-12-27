// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/preact';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { defilementDuBloc, useBlocDeQuestion } from './bloc-de-question.js';
import { BarreDeReponse, PLACE_DE_LA_BARRE, useQuestionPosee } from './composants-cours.js';
import { dansLeCours as dans } from './contexte-cours.fixture.js';

/** L'écran du test : happy-dom ne calcule aucune mise en page, et répond faux à la règle tactile. */
let tactile = true;
const ECRAN = 640;
const DEFILEE = 100;
const defiler = vi.fn();
/** Les fonctions données à l'observateur de taille du corps de la page, qu'happy-dom n'appelle jamais. */
let observees: Array<() => void> = [];

beforeEach(() => {
  tactile = true;
  defiler.mockClear();
  observees = [];
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private readonly rappel: () => void) {}
      observe(element: Element): void {
        if (element === document.body) observees.push(this.rappel);
      }
      disconnect(): void {
        observees = observees.filter((rappel) => rappel !== this.rappel);
      }
    },
  );
  vi.stubGlobal('matchMedia', (regle: string) => ({
    matches: tactile && regle === '(hover: none) and (pointer: coarse)',
  }));
  vi.stubGlobal('innerHeight', ECRAN);
  vi.stubGlobal('scrollY', DEFILEE);
  vi.stubGlobal('scrollTo', defiler);
  // La boîte d'un élément du test est écrite sur lui : son haut et son bas dans l'écran.
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    // La barre de réponse, au bas de l'écran, haute de 69 px ; sous l'encart, elle n'a pas de boîte.
    if (this.classList.contains('barre-reponse')) {
      if (!this.classList.contains('au-bas')) return { top: 0, bottom: 0, height: 0 } as DOMRect;
      return { top: ECRAN - 69, bottom: ECRAN, height: 69 } as DOMRect;
    }
    const top = Number(this.dataset.haut ?? 0);
    const bottom = Number(this.dataset.bas ?? 0);
    return { top, bottom, height: bottom - top } as DOMRect;
  });
});

afterEach(() => {
  cleanup();
  document.documentElement.style.removeProperty(PLACE_DE_LA_BARRE);
  document.documentElement.style.removeProperty('scroll-padding-top');
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

type Boite = readonly [haut: number, bas: number, classe?: string];

/** Une question dont le bloc porte des éléments aux boîtes données, et au besoin à la classe donnée. */
function Question(props: {
  question: string;
  etat?: string;
  ensuite?: 'en-place' | 'fin';
  boites: readonly Boite[];
}) {
  const bloc = useBlocDeQuestion(props.question, props.etat ?? '', props.ensuite);
  return (
    <div class="bloc-question" ref={bloc}>
      {props.boites.map(([haut, bas, classe]) => (
        <div key={haut} class={classe} data-haut={haut} data-bas={bas} />
      ))}
    </div>
  );
}

/** La place gardée à la barre, comme une barre mesurée l'aurait posée. */
function garderLaPlace(hauteur: number): void {
  document.documentElement.style.setProperty(PLACE_DE_LA_BARRE, `${hauteur}px`);
}

const bloc = () => document.querySelector('.bloc-question') as HTMLElement;

/** Ce qu'un bloc trop haut peut montrer : son haut à l'arrivée, puis l'une des deux suites. */
const MONTRES = ['haut', 'en-place', 'fin'] as const;

it('le_calcul_ne_bouge_rien_quand_le_bloc_tient', () => {
  for (const montre of MONTRES) {
    expect(defilementDuBloc({ haut: 90, bas: 571 }, { haut: 0, bas: 571 }, montre)).toBe(0);
    // Au pixel près sur le haut de la place et sur la barre.
    expect(defilementDuBloc({ haut: 20, bas: 571 }, { haut: 20, bas: 571 }, montre)).toBe(0);
  }
  // Son haut déjà au-dessus de l'écran, après le verdict : il tient, la page reste où elle est.
  for (const montre of ['en-place', 'fin'] as const) {
    expect(defilementDuBloc({ haut: -40, bas: 300 }, { haut: 0, bas: 571 }, montre)).toBe(0);
    expect(defilementDuBloc({ haut: -40, bas: 571 }, { haut: 0, bas: 571 }, montre)).toBe(0);
  }
});

it('le_calcul_ramene_a_l_arrivee_le_haut_d_un_bloc_qui_tient_et_dont_le_haut_est_sorti', () => {
  // La page a suivi la fin de la question d'avant : celle qui arrive tient, son haut au-dessus de
  // la place. La page redescend jusqu'à lui, sous la marge du haut.
  expect(defilementDuBloc({ haut: -40, bas: 300 }, { haut: 0, bas: 571 }, 'haut')).toBe(-40);
  expect(defilementDuBloc({ haut: -40, bas: 300 }, { haut: 20, bas: 571 }, 'haut')).toBe(-60);
  // Au pixel du dessus : sorti d'une fraction de pixel, il ne déplace pas la page.
  expect(defilementDuBloc({ haut: -0.4, bas: 300 }, { haut: 0, bas: 571 }, 'haut')).toBe(0);
  expect(defilementDuBloc({ haut: -40.4, bas: 300 }, { haut: 0, bas: 571 }, 'haut')).toBe(-40);
});

it('le_calcul_defile_juste_assez_pour_un_bloc_qui_tient_dans_la_place', () => {
  // Le bloc dépasse de 29,2 px et tient dans la place : il remonte d'autant, au pixel du dessus.
  for (const montre of MONTRES) {
    expect(defilementDuBloc({ haut: 90, bas: 600.2 }, { haut: 0, bas: 571 }, montre)).toBe(30);
  }
});

it('le_calcul_s_arrete_au_haut_d_un_bloc_trop_haut_sauf_pour_montrer_sa_fin', () => {
  // Plus haut que la place : son haut vient en haut de la place, pas plus loin.
  expect(defilementDuBloc({ haut: 90.6, bas: 900 }, { haut: 20, bas: 571 }, 'haut')).toBe(70);
  expect(defilementDuBloc({ haut: 90.6, bas: 900 }, { haut: 20, bas: 571 }, 'en-place')).toBe(70);
  // Sa fin, où paraît le verdict d'un schéma : la page va jusqu'à elle, au pixel du dessus.
  expect(defilementDuBloc({ haut: 90.6, bas: 900.2 }, { haut: 20, bas: 571 }, 'fin')).toBe(330);
});

it('le_calcul_ne_revient_au_haut_d_un_bloc_trop_haut_qu_a_l_arrivee', () => {
  // Son haut est déjà au-dessus de la place : à l'arrivée, la page redescend jusqu'à lui.
  expect(defilementDuBloc({ haut: -30, bas: 900 }, { haut: 20, bas: 571 }, 'haut')).toBe(-50);
  // Plus tard, elle reste où la personne l'a mise.
  expect(defilementDuBloc({ haut: -30, bas: 900 }, { haut: 20, bas: 571 }, 'en-place')).toBe(0);
  // Au pixel près sur le haut de la place, elle ne bouge pas non plus.
  expect(defilementDuBloc({ haut: 20, bas: 900 }, { haut: 20, bas: 571 }, 'en-place')).toBe(0);
  // Pour montrer sa fin, elle avance, où que soit son haut.
  expect(defilementDuBloc({ haut: -30, bas: 900 }, { haut: 20, bas: 571 }, 'fin')).toBe(329);
});

for (const ecranTactile of [true, false]) {
  const nom = ecranTactile ? 'sous_un_doigt' : 'sans_ecran_tactile';
  /** Le défilement attendu sous un doigt ; sans écran tactile, la page ne bouge jamais. */
  const attendu = (vers: number) => (ecranTactile ? [[0, vers]] : []);

  it(`a_l_arrivee_le_bloc_qui_depasse_sous_la_barre_remonte_${nom}`, () => {
    tactile = ecranTactile;
    garderLaPlace(69);
    // La place finit à 571 : le bloc dépasse de 29 px.
    render(
      dans(
        <Question
          question="a"
          boites={[
            [90, 400],
            [410, 600],
          ]}
        />,
      ),
    );
    expect(defiler.mock.calls).toEqual(attendu(DEFILEE + 29));
  });

  it(`sans_barre_le_bloc_qui_depasse_sous_l_ecran_remonte_${nom}`, () => {
    tactile = ecranTactile;
    render(dans(<Question question="a" boites={[[90, 700]]} />));
    expect(defiler.mock.calls).toEqual(attendu(DEFILEE + 60));
  });

  it(`un_bloc_plus_haut_que_la_place_vient_sous_la_marge_du_haut_${nom}`, () => {
    tactile = ecranTactile;
    garderLaPlace(69);
    // Le relais du staging pose une bande fixe, et la marge de défilement du haut qui va avec.
    document.documentElement.style.setProperty('scroll-padding-top', '20px');
    render(dans(<Question question="a" boites={[[90, 900]]} />));
    expect(defiler.mock.calls).toEqual(attendu(DEFILEE + 70));
  });

  it(`la_page_ne_bouge_qu_a_un_moment_neuf_${nom}`, () => {
    tactile = ecranTactile;
    garderLaPlace(69);
    const boites = [[90, 600]] as const;
    const { rerender } = render(dans(<Question question="carte-1" boites={boites} />));
    defiler.mockClear();

    // Un rendu de plus au même moment : rien.
    rerender(dans(<Question question="carte-1" boites={boites} />));
    expect(defiler).not.toHaveBeenCalled();

    // La carte se retourne, le verdict paraît, la question suivante arrive sans remontage.
    const moments = [
      ['carte-1', 'retournee'],
      ['carte-1', 'verdict'],
      ['carte-2', ''],
    ];
    for (const [question, etat] of moments) {
      rerender(dans(<Question question={question} etat={etat} boites={boites} />));
    }
    expect(defiler.mock.calls).toEqual([...attendu(129), ...attendu(129), ...attendu(129)]);
  });

  it(`sous_l_encart_la_page_reste_puis_la_question_se_place_${nom}`, () => {
    tactile = ecranTactile;
    garderLaPlace(69);
    const boites = [[90, 600]] as const;
    const { rerender } = render(dans(<Question question="a" boites={boites} />, true));
    rerender(dans(<Question question="b" boites={boites} />, true));
    expect(defiler).not.toHaveBeenCalled();

    rerender(dans(<Question question="b" boites={boites} />));
    expect(defiler.mock.calls).toEqual(attendu(129));
  });

  it(`la_page_ne_remonte_au_haut_d_un_bloc_trop_haut_qu_a_l_arrivee_de_sa_question_${nom}`, () => {
    tactile = ecranTactile;
    garderLaPlace(69);
    // La personne a défilé pour lire le bas d'un bloc plus haut que la place : son haut est sorti.
    const haute = [[-30, 900]] as const;
    const { rerender } = render(dans(<Question question="q1" boites={haute} />));
    // À l'arrivée, la page revient au haut de la question.
    expect(defiler.mock.calls).toEqual(attendu(DEFILEE - 30));
    defiler.mockClear();

    // Son verdict paraît sous ce qu'elle lisait : la page ne la ramène pas en haut.
    rerender(dans(<Question question="q1" etat="verdict" boites={[[-30, 950]]} />));
    expect(defiler).not.toHaveBeenCalled();

    // La question suivante arrive : la page revient à son haut.
    rerender(dans(<Question question="q2" boites={haute} />));
    expect(defiler.mock.calls).toEqual(attendu(DEFILEE - 30));
  });

  it(`une_question_qui_tient_revient_a_son_haut_a_l_arrivee_pas_ensuite_${nom}`, () => {
    tactile = ecranTactile;
    garderLaPlace(69);
    // La page a suivi le verdict de la question d'avant : celle-ci tient, son haut est sorti.
    const sortie = [[-64, 506]] as const;
    const { rerender } = render(dans(<Question question="q1" boites={sortie} />));
    expect(defiler.mock.calls).toEqual(attendu(DEFILEE - 64));
    defiler.mockClear();

    // La personne a défilé, puis sa carte se retourne ou son verdict paraît : la page reste.
    for (const ensuite of ['en-place', 'fin'] as const) {
      rerender(dans(<Question question="q1" etat={ensuite} ensuite={ensuite} boites={sortie} />));
      expect(defiler).not.toHaveBeenCalled();
    }

    // La question suivante arrive de même : la page revient à son haut.
    rerender(dans(<Question question="q2" boites={sortie} />));
    expect(defiler.mock.calls).toEqual(attendu(DEFILEE - 64));
  });

  it(`une_question_qui_montre_sa_fin_y_va_a_son_verdict_pas_a_son_arrivee_${nom}`, () => {
    tactile = ecranTactile;
    garderLaPlace(69);
    const haute = [[90, 900]] as const;
    const { rerender } = render(dans(<Question question="q1" ensuite="fin" boites={haute} />));
    // À l'arrivée, son haut vient en haut de l'écran, comme pour toute question.
    expect(defiler.mock.calls).toEqual(attendu(DEFILEE + 90));
    defiler.mockClear();

    // Son verdict paraît à la fin du bloc, sous la barre : la page va jusqu'à lui.
    rerender(dans(<Question question="q1" etat="verdict" ensuite="fin" boites={[[0, 640]]} />));
    expect(defiler.mock.calls).toEqual(attendu(DEFILEE + 69));
    defiler.mockClear();

    // La question suivante arrive : de nouveau son haut.
    rerender(dans(<Question question="q2" ensuite="fin" boites={haute} />));
    expect(defiler.mock.calls).toEqual(attendu(DEFILEE + 90));
  });
}

it('le_suivi_garde_la_regle_du_moment_qu_il_suit', () => {
  garderLaPlace(69);
  const { rerender } = render(dans(<Question question="q1" ensuite="fin" boites={[[90, 900]]} />));
  // Un navigateur rappelle l'observateur dès qu'il observe : à l'arrivée, c'est encore le haut.
  observees[0]();
  expect(defiler.mock.calls).toEqual([
    [0, DEFILEE + 90],
    [0, DEFILEE + 90],
  ]);
  defiler.mockClear();

  // Au verdict, c'est encore la fin.
  rerender(dans(<Question question="q1" etat="verdict" ensuite="fin" boites={[[-30, 950]]} />));
  observees[0]();
  expect(defiler.mock.calls).toEqual([
    [0, DEFILEE + 379],
    [0, DEFILEE + 379],
  ]);
});

it('l_encart_referme_est_une_arrivee_pour_la_question_qu_il_retenait', () => {
  garderLaPlace(69);
  const haute = [[90, 900]] as const;
  const { rerender } = render(dans(<Question question="q1" ensuite="fin" boites={haute} />, true));
  rerender(dans(<Question question="q1" etat="verdict" ensuite="fin" boites={haute} />, true));
  expect(defiler).not.toHaveBeenCalled();

  // Rien n'a encore été placé : l'encart refermé, la question montre son haut, pas sa fin.
  rerender(dans(<Question question="q1" etat="verdict" ensuite="fin" boites={haute} />));
  expect(defiler.mock.calls).toEqual([[0, DEFILEE + 90]]);
});

/** Une question dont la barre suit le bloc dans le document, comme la paire d'une carte retournée. */
function QuestionEtSaBarre() {
  useQuestionPosee();
  const bloc = useBlocDeQuestion('a', '');
  return (
    <>
      <div class="bloc-question" ref={bloc}>
        <div data-haut="90" data-bas="600" />
      </div>
      <BarreDeReponse contenu="paire">
        <button type="button">Gewusst</button>
      </BarreDeReponse>
    </>
  );
}

it('la_question_se_place_apres_la_lecture_de_la_hauteur_de_sa_barre', () => {
  // La barre paraît dans le même rendu : sa hauteur est déjà gardée quand la page défile, et le
  // bloc finit au-dessus d'elle dès ce premier défilement (U2-D14).
  render(dans(<QuestionEtSaBarre />));
  expect(defiler.mock.calls).toEqual([[0, DEFILEE + 29]]);
});

it('l_encart_referme_la_question_se_place_au_dessus_de_la_barre_qui_parait', () => {
  // Sous l'encart, la barre n'a pas de boîte et ne garde aucune place. L'encart refermé, elle vient
  // au bas de l'écran : sa hauteur est gardée avant que la page défile, et le bloc finit au-dessus
  // d'elle dès ce premier défilement, pas contre le bas de l'écran (U2-D14).
  const { rerender } = render(dans(<QuestionEtSaBarre />, true));
  expect(defiler).not.toHaveBeenCalled();

  rerender(dans(<QuestionEtSaBarre />));
  expect(defiler.mock.calls).toEqual([[0, DEFILEE + 29]]);
});

it('un_bloc_qui_tient_ne_deplace_pas_la_page', () => {
  garderLaPlace(69);
  render(
    dans(
      <Question
        question="a"
        boites={[
          [90, 400],
          [410, 571],
        ]}
      />,
    ),
  );
  expect(defiler).not.toHaveBeenCalled();
  expect(bloc().hasAttribute('data-deplace')).toBe(false);
});

it('un_element_sans_boite_ne_compte_pas_dans_le_bloc', () => {
  garderLaPlace(69);
  // Un élément caché a une boîte vide, tout en haut : il ne tire pas le bloc vers le haut.
  render(
    dans(
      <Question
        question="a"
        boites={[
          [0, 0],
          [300, 900],
        ]}
      />,
    ),
  );
  expect(defiler.mock.calls).toEqual([[0, DEFILEE + 300]]);
});

it('ni_une_annonce_hors_ecran_ni_une_barre_ne_comptent_dans_le_bloc', () => {
  garderLaPlace(69);
  // L'annonce d'un lecteur d'écran, hors du flux, se mesure en haut de la grille qui la porte ; la
  // barre des deux boutons d'un mot, rendue entre ses briques et leur légende, au bas de l'écran.
  render(
    dans(
      <Question
        question="a"
        boites={[
          [300, 500],
          [3, 4, 'hors-ecran'],
          [571, 640, 'barre-reponse au-bas'],
          [510, 600],
        ]}
      />,
    ),
  );
  expect(defiler.mock.calls).toEqual([[0, DEFILEE + 29]]);
});

it('la_page_deplacee_le_bloc_porte_sa_marque_400_ms', () => {
  // Le doigt qui vient de toucher un onglet peut retomber sur le dessin d'un schéma, que la page
  // vient d'amener sous lui : la feuille de style le rend sourd tant que le bloc porte la marque.
  vi.useFakeTimers();
  garderLaPlace(69);
  render(dans(<Question question="a" boites={[[90, 600]]} />));

  expect(bloc().hasAttribute('data-deplace')).toBe(true);
  vi.advanceTimersByTime(399);
  expect(bloc().hasAttribute('data-deplace')).toBe(true);
  vi.advanceTimersByTime(1);
  expect(bloc().hasAttribute('data-deplace')).toBe(false);
});

it('un_second_deplacement_fait_repartir_les_400_ms_de_la_marque', () => {
  vi.useFakeTimers();
  garderLaPlace(69);
  render(dans(<Question question="a" boites={[[90, 600]]} />));
  const [carte] = bloc().children as unknown as HTMLElement[];

  // À 300 ms, ce qui grandit encore déplace la page une seconde fois.
  vi.advanceTimersByTime(300);
  carte.dataset.bas = '610';
  observees[0]();
  expect(defiler).toHaveBeenCalledTimes(2);

  // La minuterie du premier déplacement ne retire pas la marque du second.
  vi.advanceTimersByTime(399);
  expect(bloc().hasAttribute('data-deplace')).toBe(true);
  vi.advanceTimersByTime(1);
  expect(bloc().hasAttribute('data-deplace')).toBe(false);
});

it('une_question_partie_ne_laisse_aucune_minuterie', () => {
  vi.useFakeTimers();
  garderLaPlace(69);
  const { unmount } = render(dans(<Question question="a" boites={[[90, 600]]} />));
  unmount();
  expect(vi.getTimerCount()).toBe(0);
});

it('un_moment_neuf_sans_deplacement_retire_la_marque_du_precedent', () => {
  vi.useFakeTimers();
  garderLaPlace(69);
  const { rerender } = render(dans(<Question question="a" boites={[[90, 600]]} />));
  expect(bloc().hasAttribute('data-deplace')).toBe(true);

  // Avant la fin du délai, la question suivante tient : la marque ne reste pas à jamais.
  rerender(dans(<Question question="b" boites={[[90, 500]]} />));
  expect(bloc().hasAttribute('data-deplace')).toBe(false);
});

it('la_page_suit_400_ms_ce_qui_bouge_encore_apres_le_moment', () => {
  // Au-dessus de la carte, une ligne chargée après coup la pousse de quelques pixels : la page
  // suit, le temps que l'écran se pose, puis ne suit plus.
  vi.useFakeTimers();
  garderLaPlace(69);
  render(dans(<Question question="a" boites={[[90, 571]]} />));
  expect(defiler).not.toHaveBeenCalled();
  expect(observees).toHaveLength(1);

  const [carte] = bloc().children as unknown as HTMLElement[];
  carte.dataset.haut = '96';
  carte.dataset.bas = '577';
  observees[0]();
  expect(defiler.mock.calls).toEqual([[0, DEFILEE + 6]]);
  expect(bloc().hasAttribute('data-deplace')).toBe(true);

  vi.advanceTimersByTime(400);
  expect(observees).toHaveLength(0);
  expect(bloc().hasAttribute('data-deplace')).toBe(false);
  expect(vi.getTimerCount()).toBe(0);
});

it('sans_ecran_tactile_ou_sous_l_encart_la_page_ne_suit_rien', () => {
  tactile = false;
  render(dans(<Question question="a" boites={[[90, 700]]} />));
  expect(observees).toHaveLength(0);
  cleanup();

  tactile = true;
  render(dans(<Question question="a" boites={[[90, 700]]} />, true));
  expect(observees).toHaveLength(0);
});

it('une_question_partie_ne_suit_plus_la_page', () => {
  garderLaPlace(69);
  const { unmount } = render(dans(<Question question="a" boites={[[90, 600]]} />));
  expect(observees).toHaveLength(1);
  unmount();
  expect(observees).toHaveLength(0);
});
