// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, within } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { QuestionAChoix, Tache } from '../../../domaine/contenu/modele.js';
import {
  coursAvecFicheAVenirDeTest,
  coursServiDeTest,
  ficheAVenirDeTest,
} from '../../../domaine/cours/cours.fixture.js';
import type { ModuleServiDe } from '../../../domaine/cours/prepare.js';
import type { CoursServi } from '../../../domaine/cours/servi.js';
import type { SaisiesDeFiche } from '../../../domaine/feuilles/saisies.js';
import type { Evenement } from '../../../domaine/journal/evenement.js';
import {
  AUJOURDHUI_DE_TEST,
  contexteDeTest,
  FICHES_RENDUES,
  rendreDansLeCours,
  rendreDansUnCoursNavigable,
  rendreDansUnCoursVivant,
  reponseDeTest,
} from '../contexte-cours.fixture.js';
import {
  type ContexteCours,
  etatDOngletSur,
  oubliDOngletSur,
  type PredicatsDeSeance,
  seanceDansLaMemoire,
  seanceSousCleSur,
  useCours,
} from '../contexte-cours.js';
import { TEXTES_COURS } from '../textes-cours.js';
import { CLE_REMPLIR, Feuilles } from './Feuilles.js';
import { choisirDans as choisir, optionsDe, progression, texteDe } from './onglets.fixture.js';

afterEach(cleanup);

const t = TEXTES_COURS.de;

/* Données factices, écrites à la main (invariant 7). */

function question(
  id: string,
  texte: string,
  reponse: string,
  distracteurs: string[],
): QuestionAChoix {
  return { id, question: texte, reponse, distracteurs, statut: 'source' };
}

const TACHY = 'Was bedeutet tachy-?';
const BRADY = 'Was bedeutet brady-?';
const BRADY_ID = 'fb000022';
const HARN = 'Welches Organ bildet den Harn?';

/** Une tâche d'un genre qu'une version suivante saurait afficher (F1-D11). */
const TACHE_DE_DEMAIN = {
  id: 'fa000029',
  genre: 'zeichnen',
  consigne: 'Zeichnen Sie das Herz.',
} as unknown as Tache;

/**
 * La fiche de la Unit 2, plus récente que celle du cours de test : deux tâches à choix, et entre
 * elles une tâche d'un genre inconnu. Trois éléments en tout.
 */
const UNIT_2: ModuleServiDe<'feuille'> = {
  type: 'feuille',
  id: 'fe000002',
  numero: 2,
  titre: 'Unit 2 – Übungsblatt',
  parties: [
    {
      titre: 'Teil A: Vorsilben',
      taches: [
        {
          id: 'fa000021',
          genre: 'qcm',
          consigne: 'Wählen Sie die Bedeutung.',
          questions: [
            question('fb000021', TACHY, 'schnell', ['langsam', 'innen', 'halb']),
            question('fb000022', BRADY, 'langsam', ['schnell', 'innen', 'halb']),
          ],
        },
        TACHE_DE_DEMAIN,
      ],
    },
    {
      titre: 'Teil B: Organe',
      taches: [
        {
          id: 'fa000022',
          genre: 'qcm',
          consigne: 'Wählen Sie das Organ.',
          questions: [question('fb000023', HARN, 'Niere', ['Herz', 'Leber', 'Milz'])],
        },
      ],
    },
  ],
};

/**
 * Le cours de test, avec une fiche de la Unit 9 d'une seule tâche. Plus récente que celle de la
 * Unit 1, elle est la première de la liste (`ouvrirLaUnit2` l'ouvre).
 */
function coursAvecUneTache(tache: Tache): CoursServi {
  const unique: ModuleServiDe<'feuille'> = {
    type: 'feuille',
    id: 'fe000009',
    numero: 9,
    titre: 'Unit 9 – Übungsblatt',
    parties: [{ titre: 'Teil A', taches: [tache] }],
  };
  const servi = coursServiDeTest();
  return { ...servi, modules: [...servi.modules, unique] };
}

/** Le cours de test, avec sa fiche de la Unit 1 et celle de la Unit 2. */
function coursAvecDeuxFeuilles(): CoursServi {
  const servi = coursServiDeTest();
  return { ...servi, modules: [...servi.modules, UNIT_2] };
}

/** Le cours d'une tâche, sa fiche de la Unit 1 devenue une fiche à venir de numéro 5, et la Unit 2. */
function coursAvecUneFicheAVenirAuRang5(): CoursServi {
  const servi = coursAvecUneTache(TROUS);
  return {
    ...servi,
    modules: [
      ...servi.modules.map((module) =>
        module.type === 'feuille' && module.id === 'fe000001'
          ? { ...ficheAVenirDeTest(), numero: 5 }
          : module,
      ),
      UNIT_2,
    ],
  };
}

/** Les fiches corrigées de ce cours rendues ; la fiche à venir (`fe000001`), rendue ou sans saisie. */
function saisiesRendues(aVenir: boolean): ReadonlyMap<string, SaisiesDeFiche> {
  const rendues = ['fe000002', 'fe000009', ...(aVenir ? ['fe000001'] : [])];
  return new Map(rendues.map((id) => [id, { rendue: true, elements: {} }]));
}

function contexteDe(...reponses: [string, boolean][]): ContexteCours {
  return contexteDeTest({
    cours: coursAvecDeuxFeuilles(),
    saisies: FICHES_RENDUES,
    evenements: reponses.map(
      ([unite, juste], n): Evenement => reponseDeTest(n + 1, unite, juste, AUJOURDHUI_DE_TEST),
    ),
  });
}

/** Les réponses de départ du test « ergebnis_suit… » : la veille de `AUJOURDHUI_DE_TEST`. */
const VEILLE_JUSTE = reponseDeTest(1, 'fb000021', true, '2026-10-16');
const VEILLE_FAUX = reponseDeTest(2, 'fb000022', false, '2026-10-16');

function lignes(): HTMLElement[] {
  return within(screen.getByRole('list', { name: t.onglet_feuilles })).getAllByRole('listitem');
}

function score(ligne: HTMLElement): string {
  return ligne.querySelector('.meta')?.textContent ?? '';
}

/** Les noms des boutons d'une ligne : celui du signe d'ouverture est son `aria-label` (U2-D4). */
function noms(ligne: HTMLElement): (string | null)[] {
  return within(ligne)
    .getAllByRole('button')
    .map((b) => b.getAttribute('aria-label') ?? b.textContent);
}

function bouton(ligne: HTMLElement, libelle: string): HTMLElement | null {
  return within(ligne).queryByRole('button', { name: libelle });
}

/** Un bouton (« Bearbeiten » par défaut) sur la fiche de la Unit 2, la première de la liste. */
function ouvrirLaUnit2(libelle: string = t.feuilles_bearbeiten): void {
  fireEvent.click(bouton(lignes()[0], libelle) as HTMLElement);
}

/** Un autre onglet (le Quiz, la Prüfung) qui répond à des éléments de la fiche (F1-D3). */
function Ailleurs(props: { reponses: [string, boolean][] }) {
  const { enregistrer } = useCours();
  const repondre = () => {
    for (const [unite, juste] of props.reponses) void enregistrer(unite, juste, 'choix');
  };
  return (
    <button type="button" data-testid="ailleurs" onClick={repondre}>
      ailleurs
    </button>
  );
}

/** Une tâche à trous sans liste, de deux phrases : chaque trou est une case à remplir. */
const TROUS: Tache = {
  id: 'fa000041',
  genre: 'trous',
  consigne: 'Ergänzen Sie.',
  phrases: [
    { id: 'fb000041', texte: 'Das ___ schlägt.', reponses: ['Herz'], statut: 'source' },
    { id: 'fb000042', texte: 'Die ___ filtert das Blut.', reponses: ['Milz'], statut: 'source' },
  ],
};

/** Un appariement de deux paires : les termes attendent dans la réserve, dans un ordre tiré. */
const APPARIEMENT: Tache = {
  id: 'fa000043',
  genre: 'appariement',
  consigne: 'Ordnen Sie zu.',
  paires: [
    { id: 'fb000043', terme: 'Milz', cible: 'Filtert das Blut', statut: 'source' },
    { id: 'fb000044', terme: 'Magen', cible: 'Verdaut die Nahrung', statut: 'source' },
  ],
};

function suivant(): HTMLElement {
  return screen.getByRole('button', { name: t.suivante });
}

function consigne(): string {
  return document.querySelector('.tache .consigne')?.textContent ?? '';
}

/** Toute la Unit 2 jusqu'au bilan : tachy- et l'organe justes, brady- répondu par `brady`. */
function faireLaUnit2(brady: string): void {
  choisir(TACHY, 'schnell');
  choisir(BRADY, brady);
  fireEvent.click(suivant());
  choisir(HARN, 'Niere');
  fireEvent.click(suivant());
}

/** Les options de la question attendent toutes une réponse : ni choisies, ni colorées. */
function enAttente(question: string): boolean {
  return optionsDe(question).every((x) => !x.disabled && x.className === '');
}

describe('Feuilles', () => {
  it('liste_de_la_plus_recente_a_la_plus_ancienne_avec_score', () => {
    // La dernière réponse fait foi (F1-D3), quel que soit l'onglet qui l'a donnée.
    rendreDansUnCoursVivant(
      <Feuilles />,
      contexteDe(
        ['fb000021', true],
        ['fb000022', false],
        ['fb000007', true],
        ['fb000008', true],
        ['fb000008', false],
      ),
    );

    const [unit2, unit1, ...reste] = lignes();
    expect(reste).toHaveLength(0);
    // Le numéro range les fiches sans s'afficher (M17-D6).
    expect(document.querySelector('.num')).toBeNull();
    expect(unit2.textContent).toContain('Unit 2 – Übungsblatt');
    expect(score(unit2)).toBe('1/3 richtig');
    expect(unit1.textContent).toContain('Unit 1 – Übungsblatt');
    expect(score(unit1)).toBe('1/13 richtig');
    // La Unit 2 est entamée, la Unit 1 aussi (une réponse chacune) : les deux se reprennent.
    expect(bouton(unit2, t.feuilles_weitermachen)).toBeTruthy();
    expect(bouton(unit1, t.feuilles_weitermachen)).toBeTruthy();
  });

  it('bouton_fehler_absent_sans_erreur', () => {
    // Jamais faite, ou faite sans faute : rien à répéter (vigilance 5).
    for (const reponses of [[], [['fb000021', true] as [string, boolean]]]) {
      rendreDansUnCoursVivant(<Feuilles />, contexteDe(...reponses));
      for (const ligne of lignes()) expect(bouton(ligne, t.feuilles_fehler)).toBeNull();
      cleanup();
    }

    // Une faute dans la Unit 2 : le bouton n'apparaît que sur elle.
    rendreDansUnCoursVivant(<Feuilles />, contexteDe(['fb000023', false]));
    const [unit2, unit1] = lignes();
    expect(bouton(unit2, t.feuilles_fehler)).toBeTruthy();
    expect(bouton(unit1, t.feuilles_fehler)).toBeNull();
  });

  it('fiche_toute_juste_affiche_total_sur_total', () => {
    // Une faute corrigée ensuite ne compte plus (vigilance 5).
    rendreDansUnCoursVivant(
      <Feuilles />,
      contexteDe(['fb000021', false], ['fb000021', true], ['fb000022', true], ['fb000023', true]),
    );

    const [unit2] = lignes();
    expect(score(unit2)).toBe('3/3 richtig');
    expect(bouton(unit2, t.feuilles_fehler)).toBeNull();
  });

  it('bearbeiten_deroule_les_taches_dans_l_ordre', () => {
    rendreDansUnCoursVivant(<Feuilles />, contexteDe());

    ouvrirLaUnit2();

    // La première tâche du papier, sa partie, sa consigne et ses deux questions.
    expect(screen.queryByRole('list', { name: t.onglet_feuilles })).toBeNull();
    expect(progression()).toBe('Schritt 1 von 2');
    expect(document.querySelector('.tache .kind')?.textContent).toBe('Teil A: Vorsilben');
    expect(consigne()).toBe('Wählen Sie die Bedeutung.');
    expect(optionsDe(TACHY).map(texteDe).sort()).toEqual(['halb', 'innen', 'langsam', 'schnell']);
    expect(optionsDe(BRADY).map(texteDe).sort()).toEqual(['halb', 'innen', 'langsam', 'schnell']);
    // « Weiter » n'est mis en avant qu'une fois toute la tâche répondue.
    choisir(TACHY, 'schnell');
    expect(suivant().className).toBe('ghost');
    choisir(BRADY, 'langsam');
    expect(document.activeElement).toBe(suivant());

    fireEvent.click(suivant());

    expect(progression()).toBe('Schritt 2 von 2');
    expect(document.querySelector('.tache .kind')?.textContent).toBe('Teil B: Organe');
    expect(consigne()).toBe('Wählen Sie das Organ.');
    expect(optionsDe(HARN).map(texteDe).sort()).toEqual(['Herz', 'Leber', 'Milz', 'Niere']);
    expect(screen.queryByRole('group', { name: TACHY })).toBeNull();
  });

  it('weiter_porte_le_focus_sur_la_consigne', () => {
    rendreDansUnCoursVivant(<Feuilles />, contexteDe());
    ouvrirLaUnit2();
    choisir(TACHY, 'schnell');
    choisir(BRADY, 'langsam');

    fireEvent.click(suivant());

    // La tâche suivante commence par sa consigne : un lecteur d'écran la lit (point 8).
    const nouvelle = document.querySelector('.tache .consigne') as HTMLElement;
    expect(nouvelle.textContent).toBe('Wählen Sie das Organ.');
    expect(nouvelle.getAttribute('tabindex')).toBe('-1');
    expect(document.activeElement).toBe(nouvelle);
  });

  it('une_autre_etape_s_ouvre_la_page_en_haut_sa_consigne_au_focus', () => {
    const defiler = vi.fn();
    vi.stubGlobal('scrollTo', defiler);
    rendreDansUnCoursVivant(<Feuilles />, contexteDe());
    ouvrirLaUnit2();
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');

    // « Weiter » est au bas d'une tâche défilée : le premier champ de la suivante est dans le
    // premier écran (U3-D8), ce que le focus seul, qui ne défile qu'au plus juste, ne donne pas.
    fireEvent.click(suivant());

    expect(consigne()).toBe('Wählen Sie das Organ.');
    expect(focus.mock.calls).toEqual([[{ preventScroll: true }]]);
    expect(defiler.mock.calls).toEqual([[0, 0]]);
    focus.mockRestore();
    vi.unstubAllGlobals();
  });

  it('qcm_enregistre_chaque_question', () => {
    const contexte = contexteDe();
    rendreDansUnCoursVivant(<Feuilles />, contexte);
    ouvrirLaUnit2();

    // Un choix répond aussitôt : la question se colore et ne répond plus.
    choisir(TACHY, 'schnell');
    const tachy = optionsDe(TACHY);
    expect(tachy.find((x) => texteDe(x) === 'schnell')?.className).toBe('right');
    expect(tachy.filter((x) => x.className === '')).toHaveLength(3);
    expect(tachy.every((x) => x.disabled)).toBe(true);
    expect(enAttente(BRADY)).toBe(true);
    // La question jugée entre aussitôt au journal, avant la fin de la tâche (R17).
    expect(contexte.enregistrer).toHaveBeenCalledExactlyOnceWith('fb000021', true, 'choix');
    expect(suivant().className).toBe('ghost');

    choisir(BRADY, 'innen');

    // Un mauvais choix : il est rouge, la bonne réponse verte.
    const brady = optionsDe(BRADY);
    expect(brady.find((x) => texteDe(x) === 'innen')?.className).toBe('wrong');
    expect(brady.find((x) => texteDe(x) === 'langsam')?.className).toBe('right');
    // Une réponse par question, sur l'identifiant de la question.
    expect(contexte.enregistrer).toHaveBeenCalledTimes(2);
    expect(contexte.enregistrer).toHaveBeenCalledWith('fb000021', true, 'choix');
    expect(contexte.enregistrer).toHaveBeenCalledWith('fb000022', false, 'choix');
    // Un clic de plus ne change rien.
    fireEvent.click(brady[0]);
    expect(contexte.enregistrer).toHaveBeenCalledTimes(2);
  });

  it('bilan_puis_retour_a_la_liste', () => {
    rendreDansUnCoursVivant(<Feuilles />, contexteDe());
    ouvrirLaUnit2();
    faireLaUnit2('schnell');

    // Le bilan du déroulé : deux réponses justes sur trois.
    const bilan = document.querySelector('.done') as HTMLElement;
    expect(within(bilan).getByRole('heading').textContent).toBe('Unit 2 – Übungsblatt');
    expect(bilan.textContent).toContain('2 von 3 richtig');
    const retour = screen.getByRole('button', { name: t.feuilles_zurueck });
    expect(document.activeElement).toBe(retour);

    fireEvent.click(retour);

    // La liste, avec le score à jour et la faute à répéter.
    const [unit2] = lignes();
    expect(score(unit2)).toBe('2/3 richtig');
    expect(bouton(unit2, t.feuilles_fehler)).toBeTruthy();
  });

  it('bilan_propose_fehler_wiederholen_s_il_reste_une_erreur', () => {
    const contexte = contexteDe();
    rendreDansUnCoursVivant(<Feuilles />, contexte);
    ouvrirLaUnit2();
    faireLaUnit2('schnell');

    // Une erreur : le bilan propose de la répéter, et la répétition ne montre qu'elle.
    const bilan = document.querySelector('.done') as HTMLElement;
    fireEvent.click(within(bilan).getByRole('button', { name: t.feuilles_fehler }));

    expect(progression()).toBe('Schritt 1 von 1');
    expect(screen.queryByRole('group', { name: TACHY })).toBeNull();
    expect(enAttente(BRADY)).toBe(true);
    choisir(BRADY, 'langsam');
    fireEvent.click(suivant());
    // Plus d'erreur : le bilan ne le propose plus.
    expect(document.querySelector('.done')?.textContent).toContain('1 von 1 richtig');
    expect(screen.queryByRole('button', { name: t.feuilles_fehler })).toBeNull();
    expect(contexte.enregistrer).toHaveBeenCalledTimes(4);
  });

  it('fehler_wiederholen_ne_montre_que_les_erreurs', () => {
    const contexte = contexteDe(['fb000021', true], ['fb000022', false], ['fb000023', false]);
    rendreDansUnCoursVivant(<Feuilles />, contexte);

    ouvrirLaUnit2(t.feuilles_fehler);

    // La première tâche, réduite à sa question fausse.
    expect(progression()).toBe('Schritt 1 von 2');
    expect(screen.queryByRole('group', { name: TACHY })).toBeNull();
    choisir(BRADY, 'langsam');
    expect(contexte.enregistrer).toHaveBeenCalledExactlyOnceWith('fb000022', true, 'choix');
    // L'erreur corrigée ne raccourcit pas le déroulé en cours.
    expect(progression()).toBe('Schritt 1 von 2');
    expect(optionsDe(BRADY).find((x) => texteDe(x) === 'langsam')?.className).toBe('right');
    fireEvent.click(suivant());
    expect(progression()).toBe('Schritt 2 von 2');
    choisir(HARN, 'Niere');
    fireEvent.click(suivant());

    expect(document.querySelector('.done')?.textContent).toContain('2 von 2 richtig');
    fireEvent.click(screen.getByRole('button', { name: t.feuilles_zurueck }));
    const [unit2] = lignes();
    expect(score(unit2)).toBe('3/3 richtig');
    expect(bouton(unit2, t.feuilles_fehler)).toBeNull();
  });

  it('deroule_fige_quand_un_element_est_repondu_ailleurs', () => {
    // Deux questions fausses dans la tâche 1, l'organe juste : une seule tâche à refaire.
    const contexte = contexteDe(['fb000021', false], ['fb000022', false], ['fb000023', true]);
    rendreDansUnCoursVivant(
      <>
        <Ailleurs
          reponses={[
            ['fb000021', true],
            ['fb000023', false],
          ]}
        />
        <Feuilles />
      </>,
      contexte,
    );
    ouvrirLaUnit2(t.feuilles_fehler);
    expect(progression()).toBe('Schritt 1 von 1');
    // La seconde question répondue d'abord : la tâche attend encore la première.
    choisir(BRADY, 'langsam');
    const optionsDeTachy = optionsDe(TACHY).map(texteDe);

    // Ailleurs, la première question devient juste et l'organe faux : le déroulé n'en sait rien.
    fireEvent.click(screen.getByTestId('ailleurs'));

    expect(progression()).toBe('Schritt 1 von 1');
    expect(optionsDe(TACHY).map(texteDe)).toEqual(optionsDeTachy);
    expect(enAttente(TACHY)).toBe(true);
    expect(optionsDe(BRADY).find((x) => texteDe(x) === 'langsam')?.className).toBe('right');
    // Chaque question est jugée sur ses propres options, et enregistrée dès qu'elle l'est (R17) ;
    // le déroulé va à son terme.
    choisir(TACHY, 'schnell');
    expect(vi.mocked(contexte.enregistrer).mock.calls).toEqual([
      ['fb000022', true, 'choix'],
      ['fb000021', true, 'choix'],
      ['fb000023', false, 'choix'],
      ['fb000021', true, 'choix'],
    ]);
    fireEvent.click(suivant());
    expect(document.querySelector('.done')?.textContent).toContain('2 von 2 richtig');
  });

  it('quitter_puis_revenir_reprend_la_tache', () => {
    const contexte = contexteDe();
    const { aller } = rendreDansUnCoursNavigable(
      { feuilles: () => <Feuilles />, apercu: () => <p>ailleurs</p> },
      'feuilles',
      contexte,
    );
    ouvrirLaUnit2();
    choisir(TACHY, 'schnell');
    const options = optionsDe(BRADY).map(texteDe);

    // Une tâche à moitié faite : la question répondue l'est encore au retour (vigilance 5).
    aller('apercu');
    expect(screen.getByText('ailleurs')).toBeTruthy();
    aller('feuilles');
    expect(progression()).toBe('Schritt 1 von 2');
    expect(optionsDe(TACHY).find((x) => texteDe(x) === 'schnell')?.className).toBe('right');
    expect(optionsDe(TACHY).every((x) => x.disabled)).toBe(true);
    expect(optionsDe(BRADY).map(texteDe)).toEqual(options);
    // La question répondue est déjà au journal (R17), une seule fois malgré le détour.
    expect(contexte.enregistrer).toHaveBeenCalledExactlyOnceWith('fb000021', true, 'choix');

    // La tâche finie : au retour, « Weiter » attend, et rien n'est enregistré deux fois.
    choisir(BRADY, 'langsam');
    aller('apercu');
    aller('feuilles');
    expect(suivant()).toBeTruthy();
    expect(optionsDe(BRADY).every((x) => x.disabled)).toBe(true);
    expect(contexte.enregistrer).toHaveBeenCalledTimes(2);

    // La tâche suivante, retrouvée après un autre détour.
    fireEvent.click(suivant());
    aller('apercu');
    aller('feuilles');
    expect(progression()).toBe('Schritt 2 von 2');
    expect(consigne()).toBe('Wählen Sie das Organ.');
  });

  it('zurueck_garde_les_reponses_deja_jugees', () => {
    // Une tâche quittée à moitié : la question jugée est au journal, et compte (R17).
    const contexte = contexteDe();
    rendreDansUnCoursVivant(<Feuilles />, contexte);
    ouvrirLaUnit2();
    choisir(TACHY, 'schnell');

    quitterLaFiche();

    expect(contexte.enregistrer).toHaveBeenCalledExactlyOnceWith('fb000021', true, 'choix');
    expect(score(lignes()[0])).toBe('1/3 richtig · angefangen');
  });

  it('ouvrir_deux_fois_la_meme_fiche', () => {
    const contexte = contexteDe();
    rendreDansUnCoursVivant(<Feuilles />, contexte);
    ouvrirLaUnit2();
    faireLaUnit2('schnell');
    fireEvent.click(screen.getByRole('button', { name: t.feuilles_zurueck }));

    // « Fehler wiederholen » : la question fausse, sans le choix du déroulé précédent.
    ouvrirLaUnit2(t.feuilles_fehler);
    expect(progression()).toBe('Schritt 1 von 1');
    expect(enAttente(BRADY)).toBe(true);
    expect(suivant().className).toBe('ghost');
    choisir(BRADY, 'langsam');
    fireEvent.click(suivant());
    expect(document.querySelector('.done')?.textContent).toContain('1 von 1 richtig');
    fireEvent.click(screen.getByRole('button', { name: t.feuilles_zurueck }));

    // « Neu beginnen » : toute la fiche, neuve, et « Weiter » jusqu'au bilan.
    ouvrirLaUnit2(t.feuilles_neu_beginnen);
    expect(progression()).toBe('Schritt 1 von 2');
    expect(enAttente(TACHY) && enAttente(BRADY)).toBe(true);
    faireLaUnit2('langsam');
    expect(document.querySelector('.done')?.textContent).toContain('3 von 3 richtig');
    expect(contexte.enregistrer).toHaveBeenCalledTimes(7);
  });

  it('tache_de_genre_inconnu_sautee', () => {
    rendreDansUnCoursVivant(<Feuilles />, contexteDe());
    // La fiche s'affiche, et sa tâche inconnue ne compte aucun élément.
    expect(score(lignes()[0])).toBe('0/3 richtig');

    ouvrirLaUnit2();

    // Deux tâches à faire, pas trois : celle d'un genre inconnu est sautée (F1-D11).
    expect(progression()).toBe('Schritt 1 von 2');
    choisir(TACHY, 'schnell');
    choisir(BRADY, 'langsam');
    fireEvent.click(suivant());
    expect(consigne()).toBe('Wählen Sie das Organ.');
    expect(screen.queryByText('Zeichnen Sie das Herz.')).toBeNull();
  });

  it('fiche_neuve_n_offre_que_bearbeiten', () => {
    rendreDansUnCoursVivant(<Feuilles />, contexteDe());

    for (const ligne of lignes()) {
      expect(bouton(ligne, t.feuilles_bearbeiten)).toBeTruthy();
      expect(bouton(ligne, t.feuilles_weitermachen)).toBeNull();
      expect(bouton(ligne, t.feuilles_neu_beginnen)).toBeNull();
      expect(bouton(ligne, t.feuilles_fehler)).toBeNull();
      expect(bouton(ligne, t.feuilles_ergebnis)).toBeNull();
    }
  });

  it('ergebnis_offert_sur_une_fiche_entamee_ou_faite', () => {
    // Entamée (une réponse sur trois), puis faite (les trois éléments répondus).
    for (const reponses of [
      [['fb000021', true]],
      [
        ['fb000021', true],
        ['fb000022', true],
        ['fb000023', true],
      ],
    ] as [string, boolean][][]) {
      rendreDansUnCoursVivant(<Feuilles />, contexteDe(...reponses));
      const [unit2] = lignes();
      // Entamée, « Ergebnis » est le dernier bouton discret ; faite, c'est la ligne qui l'ouvre.
      const faite = reponses.length === 3;
      expect(bouton(unit2, t.feuilles_ergebnis)?.className).toBe(faite ? 'ouvre' : 'ghost');
      expect(noms(unit2).indexOf(t.feuilles_ergebnis)).toBe(faite ? 0 : noms(unit2).length - 1);
      cleanup();
    }
  });

  it('ergebnis_s_ouvre_et_revient_a_la_liste', () => {
    rendreDansUnCoursVivant(<Feuilles />, contexteDe(['fb000021', true]));

    ouvrirLaUnit2(t.feuilles_ergebnis);

    // La tâche d'un genre inconnu n'y paraît pas, et le score reste celui de la liste.
    expect(document.querySelector('h2')?.textContent).toBe('Unit 2 – Übungsblatt');
    expect(document.querySelectorAll('.resultats li')).toHaveLength(3);
    expect(screen.queryByText('Zeichnen Sie das Herz.')).toBeNull();
    expect(document.querySelector('section')?.textContent).toContain('1/3 richtig');

    fireEvent.click(screen.getAllByRole('button', { name: t.feuilles_zurueck })[0] as HTMLElement);

    expect(score(lignes()[0])).toBe('1/3 richtig');
  });

  it('zurueck_de_l_ergebnis_rend_le_focus_a_son_bouton', () => {
    rendreDansUnCoursVivant(<Feuilles />, contexteDe(['fb000021', true], ['fb000001', true]));
    const zurueck = () =>
      fireEvent.click(
        screen.getAllByRole('button', { name: t.feuilles_zurueck })[0] as HTMLElement,
      );
    // À l'ouverture de l'onglet, la liste ne prend pas le focus.
    expect(document.activeElement).toBe(document.body);

    ouvrirLaUnit2(t.feuilles_ergebnis);
    zurueck();
    expect(document.activeElement).toBe(bouton(lignes()[0], t.feuilles_ergebnis));

    // Le retour du déroulé, lui, ne va pas au bouton de la vue ouverte avant.
    ouvrirLaUnit2(t.feuilles_weitermachen);
    quitterLaFiche();
    expect(document.activeElement).not.toBe(bouton(lignes()[0], t.feuilles_ergebnis));
  });

  it('retour_du_telephone_ferme_la_fiche_et_rend_la_liste', () => {
    rendreDansLeCours(<Feuilles />, contexteDe(['fb000021', true]));
    const [unit2] = lignes();
    fireEvent.click(bouton(unit2, t.feuilles_ergebnis) as HTMLElement);
    expect(document.querySelector('.fiches')).toBeNull();

    // « retour » défait l'étape que la fiche a ajoutée : l'entrée d'avant n'en porte pas la marque.
    history.replaceState(null, '');
    act(() => {
      window.dispatchEvent(new Event('popstate'));
    });

    expect(document.querySelector('.fiches')).toBeTruthy();
    expect(document.activeElement).toBe(bouton(lignes()[0], t.feuilles_ergebnis));
  });

  it('ergebnis_n_est_pas_une_seance', () => {
    const { contexte, seance } = avecSeance(contexteDe(['fb000021', true]));
    rendreDansUnCoursVivant(<Feuilles />, contexte);

    ouvrirLaUnit2(t.feuilles_ergebnis);

    expect(document.querySelector('.resultats')).toBeTruthy();
    expect(seance()).toBeNull();
    expect(contexte.enregistrer).not.toHaveBeenCalled();
  });

  it('ergebnis_suit_une_reponse_donnee_ailleurs', () => {
    rendreDansUnCoursVivant(
      <>
        <Feuilles />
        <Ailleurs reponses={[['fb000022', true]]} />
      </>,
      { ...contexteDe(), evenements: [VEILLE_JUSTE, VEILLE_FAUX] },
    );
    ouvrirLaUnit2(t.feuilles_ergebnis);
    const ligneDeBrady = () =>
      Array.from(document.querySelectorAll('.resultats li')).find((li) =>
        li.textContent?.includes(BRADY),
      )?.textContent ?? '';
    expect(ligneDeBrady()).toContain('Falsch · 16.10.2026');

    fireEvent.click(screen.getByTestId('ailleurs'));

    // Sans rouvrir la vue : elle se dérive du journal à chaque rendu.
    expect(ligneDeBrady()).toContain('Richtig · 17.10.2026');
  });

  it('ergebnis_retrouve_apres_un_detour', () => {
    const { aller } = rendreDansUnCoursNavigable(
      { feuilles: () => <Feuilles />, apercu: () => <p>ailleurs</p> },
      'feuilles',
      contexteDe(['fb000021', true]),
    );
    ouvrirLaUnit2(t.feuilles_ergebnis);

    aller('apercu');
    aller('feuilles');

    expect(document.querySelector('h2')?.textContent).toBe('Unit 2 – Übungsblatt');
    expect(document.querySelector('.resultats')).toBeTruthy();
  });

  it('ergebnis_d_une_fiche_retiree_rend_la_liste', () => {
    const contexte = contexteDe(['fb000021', true]);
    rendreDansUnCoursVivant(<Feuilles />, contexte);
    ouvrirLaUnit2(t.feuilles_ergebnis);
    expect(document.querySelector('.resultats')).toBeTruthy();
    cleanup();

    // Le même cours, sans la Unit 2, et la mémoire des onglets du premier.
    const sansUnit2: ContexteCours = {
      ...contexteDeTest({ cours: coursServiDeTest() }),
      useEtatDOnglet: contexte.useEtatDOnglet,
      oublierEtatDOnglet: contexte.oublierEtatDOnglet,
      seanceSousCle: contexte.seanceSousCle,
    };
    rendreDansUnCoursVivant(<Feuilles />, sansUnit2);

    const [unique, ...reste] = lignes();
    expect(reste).toHaveLength(0);
    expect(unique.textContent).toContain('Unit 1 – Übungsblatt');
    expect(document.querySelector('.resultats')).toBeNull();
  });

  it('weitermachen_apres_l_ergebnis_deroule_la_fiche', () => {
    rendreDansUnCoursVivant(<Feuilles />, contexteDe(['fb000021', true]));
    ouvrirLaUnit2(t.feuilles_ergebnis);
    fireEvent.click(screen.getAllByRole('button', { name: t.feuilles_zurueck })[0] as HTMLElement);

    ouvrirLaUnit2(t.feuilles_weitermachen);

    expect(progression()).toBe('Schritt 1 von 2');
  });

  it('fiche_entamee_se_reprend_par_weitermachen', () => {
    // Le journal seul le dit, sans déroulé gardé : un rechargement, ou un autre appareil.
    rendreDansUnCoursVivant(<Feuilles />, contexteDe(['fb000021', true], ['fb000022', true]));

    // Deux questions sur trois répondues : on reprend, ou on recommence.
    const [unit2, unit1] = lignes();
    expect(bouton(unit2, t.feuilles_bearbeiten)).toBeNull();
    expect(bouton(unit2, t.feuilles_weitermachen)).toBeTruthy();
    expect(bouton(unit2, t.feuilles_neu_beginnen)).toBeTruthy();
    expect(bouton(unit2, t.feuilles_fehler)).toBeNull();
    expect(bouton(unit1, t.feuilles_bearbeiten)).toBeTruthy();

    ouvrirLaUnit2(t.feuilles_weitermachen);

    // La première tâche qui a un élément jamais répondu, sans ses deux questions déjà répondues.
    expect(progression()).toBe('Schritt 1 von 1');
    expect(consigne()).toBe('Wählen Sie das Organ.');
    expect(screen.queryByRole('group', { name: TACHY })).toBeNull();
    choisir(HARN, 'Niere');
    fireEvent.click(suivant());
    expect(document.querySelector('.done')?.textContent).toContain('1 von 1 richtig');
  });

  it('weitermachen_ne_ramene_pas_une_question_deja_repondue_dans_la_meme_tache', () => {
    // Seule tachy- est répondue : la tâche 1 revient, réduite à brady-.
    rendreDansUnCoursVivant(<Feuilles />, contexteDe(['fb000021', false]));

    ouvrirLaUnit2(t.feuilles_weitermachen);

    expect(progression()).toBe('Schritt 1 von 2');
    expect(consigne()).toBe('Wählen Sie die Bedeutung.');
    expect(screen.queryByRole('group', { name: TACHY })).toBeNull();
    expect(enAttente(BRADY)).toBe(true);
  });

  it('neu_beginnen_refait_toute_la_fiche', () => {
    rendreDansUnCoursVivant(<Feuilles />, contexteDe(['fb000021', true]));

    ouvrirLaUnit2(t.feuilles_neu_beginnen);

    expect(progression()).toBe('Schritt 1 von 2');
    expect(enAttente(TACHY) && enAttente(BRADY)).toBe(true);
  });

  it('fiche_entierement_repondue_offre_neu_beginnen', () => {
    rendreDansUnCoursVivant(
      <Feuilles />,
      contexteDe(['fb000021', true], ['fb000022', true], ['fb000023', true]),
    );

    const [unit2] = lignes();
    expect(bouton(unit2, t.feuilles_bearbeiten)).toBeNull();
    expect(bouton(unit2, t.feuilles_weitermachen)).toBeNull();
    expect(bouton(unit2, t.feuilles_fehler)).toBeNull();
    // La ligne d'une fiche faite ouvre son résultat ; « Neu beginnen » est un bouton discret (U2-D4).
    expect(bouton(unit2, t.feuilles_ergebnis)?.className).toBe('ouvre');
    expect(bouton(unit2, t.feuilles_neu_beginnen)?.className).toBe('ghost');

    ouvrirLaUnit2(t.feuilles_neu_beginnen);

    expect(progression()).toBe('Schritt 1 von 2');
    expect(enAttente(TACHY)).toBe(true);
  });

  it('fehler_wiederholen_reste_offert_dans_les_etats_entame_et_fait', () => {
    // Entamée avec une erreur, puis faite avec une erreur.
    for (const reponses of [
      [['fb000021', false]],
      [
        ['fb000021', true],
        ['fb000022', true],
        ['fb000023', false],
      ],
    ] as [string, boolean][][]) {
      rendreDansUnCoursVivant(<Feuilles />, contexteDe(...reponses));
      const [unit2] = lignes();
      expect(bouton(unit2, t.feuilles_fehler)).toBeTruthy();
      expect(bouton(unit2, t.feuilles_neu_beginnen)).toBeTruthy();
      cleanup();
    }
  });

  /** « Weiter » mène au bilan : la fiche est finie, et ce n'est plus une séance. */
  function versLeBilan(seance: () => unknown): void {
    fireEvent.click(suivant());
    expect(document.querySelector('.done')).toBeTruthy();
    expect(seance()).toBeNull();
  }

  /** Le contexte donné, dont la mémoire des onglets garde les prédicats de séance. */
  function avecSeance(base: ContexteCours) {
    const memoire = new Map<string, unknown>();
    const predicats: PredicatsDeSeance = new Map();
    const contexte: ContexteCours = {
      ...base,
      useEtatDOnglet: etatDOngletSur(memoire, predicats),
      oublierEtatDOnglet: oubliDOngletSur(memoire, predicats),
      seanceSousCle: seanceSousCleSur(memoire, predicats),
    };
    return { contexte, seance: () => seanceDansLaMemoire(memoire, predicats) };
  }

  /** Le contexte de `contexteDe`, dont la mémoire des onglets garde les prédicats de séance. */
  const contexteAvecSeance = (...reponses: [string, boolean][]) =>
    avecSeance(contexteDe(...reponses));

  it('fiche_finie_en_mode_erreurs_n_est_plus_une_seance', () => {
    // Une seule erreur : « Fehler wiederholen » n'a qu'une tâche, sur les deux de la fiche.
    const { contexte, seance } = contexteAvecSeance([BRADY_ID, false]);
    rendreDansUnCoursVivant(<Feuilles />, contexte);
    expect(seance()).toBeNull();
    ouvrirLaUnit2(t.feuilles_fehler);
    expect(progression()).toBe('Schritt 1 von 1');
    expect(seance()).toBeNull();

    choisir(BRADY, 'langsam');
    // Une réponse donnée, et la tâche en cours : une séance.
    expect(seance()).toBe('journalisee');

    // La seule tâche du déroulé est faite : le rang atteint le nombre de tâches du déroulé (une),
    // non celui de la fiche (deux).
    versLeBilan(seance);
  });

  it('une_tache_restante_garde_la_seance', () => {
    const { contexte, seance } = contexteAvecSeance();
    rendreDansUnCoursVivant(<Feuilles />, contexte);
    ouvrirLaUnit2();
    expect(seance()).toBeNull();

    choisir(TACHY, 'schnell');
    choisir(BRADY, 'langsam');
    fireEvent.click(suivant());
    // La première tâche est faite, la seconde reste (la tâche d'un genre inconnu est sautée).
    expect(consigne()).toBe('Wählen Sie das Organ.');
    expect(seance()).toBe('journalisee');

    choisir(HARN, 'Niere');
    expect(seance()).toBe('journalisee');
    versLeBilan(seance);
  });

  it('tache_entamee_ouvre_une_seance', () => {
    // Une tâche à trous, jugée d'un coup par « Prüfen » : avant, rien ne va au journal.
    const { contexte, seance } = avecSeance(
      contexteDeTest({ cours: coursAvecUneTache(TROUS), saisies: FICHES_RENDUES }),
    );
    rendreDansUnCoursVivant(<Feuilles />, contexte);
    ouvrirLaUnit2();
    expect(seance()).toBeNull();

    // Une case remplie : aucune réponse n'est donnée, mais un rechargement perdrait la saisie.
    const [premiere] = document.querySelectorAll<HTMLInputElement>('input.trou');
    fireEvent.input(premiere, { target: { value: 'Herz' } });

    expect(contexte.enregistrer).not.toHaveBeenCalled();
    expect(seance()).toBe('journalisee');
  });

  it('l_onglet_transmet_le_mode_de_la_tache_a_l_enregistrement', () => {
    // Des trous à taper, sans liste de mots : chaque réponse est une saisie, pas un choix.
    const contexte = contexteDeTest({ cours: coursAvecUneTache(TROUS), saisies: FICHES_RENDUES });
    rendreDansUnCoursVivant(<Feuilles />, contexte);
    ouvrirLaUnit2();
    const cases = document.querySelectorAll<HTMLInputElement>('input.trou');
    fireEvent.input(cases[0], { target: { value: 'Herz' } });
    fireEvent.input(cases[1], { target: { value: 'Leber' } });
    fireEvent.click(screen.getByRole('button', { name: t.pruefen }));

    expect(vi.mocked(contexte.enregistrer).mock.calls).toEqual([
      ['fb000041', true, 'saisie'],
      ['fb000042', false, 'saisie'],
    ]);
  });

  it('tache_revenue_a_l_initial_n_en_est_plus_une', () => {
    const base = contexteDeTest({ cours: coursAvecUneTache(APPARIEMENT), saisies: FICHES_RENDUES });
    const hasard = vi.fn(base.hasard);
    const { contexte, seance } = avecSeance({ ...base, hasard });
    const { aller } = rendreDansUnCoursNavigable(
      { feuilles: () => <Feuilles />, apercu: () => <p>ailleurs</p> },
      'feuilles',
      contexte,
    );
    ouvrirLaUnit2();
    // L'ordre de la réserve est tiré à l'ouverture de la tâche.
    const tirages = hasard.mock.calls.length;
    expect(tirages).toBeGreaterThan(0);
    expect(seance()).toBeNull();

    // Un terme posé : la tâche est entamée, et le reste après un détour par un autre onglet.
    fireEvent.click(screen.getByRole('button', { name: 'Milz' }));
    fireEvent.click(screen.getByRole('button', { name: 'Filtert das Blut' }));
    expect(seance()).toBe('journalisee');
    aller('apercu');
    expect(seance()).toBe('journalisee');
    aller('feuilles');

    // Rendu à la réserve, le terme retrouve son état initial : plus de séance.
    fireEvent.click(screen.getByRole('button', { name: 'Milz' }));
    expect(seance()).toBeNull();
    // La séance se lit sans rien tirer : l'ordre de la réserve est celui du départ.
    expect(hasard).toHaveBeenCalledTimes(tirages);
  });

  /** Une étape de la barre, par son numéro ; `Ende` est le dernier écran. */
  const etape = (n: number) =>
    screen.getByRole('button', { name: new RegExp(`^Schritt ${n} von`) });
  const versLaFin = () => fireEvent.click(screen.getByRole('button', { name: t.feuilles_ende }));

  it('on_va_librement_d_une_tache_a_l_autre_sans_perdre_ses_reponses', () => {
    const contexte = contexteDe();
    rendreDansUnCoursVivant(<Feuilles />, contexte);
    ouvrirLaUnit2();
    expect(screen.queryByRole('button', { name: t.feuilles_vorherige })).toBeNull();
    choisir(TACHY, 'schnell');
    const options = optionsDe(BRADY).map(texteDe);

    // La tâche à moitié faite n'arrête pas : on passe à la suivante, puis on revient.
    fireEvent.click(suivant());
    expect(consigne()).toBe('Wählen Sie das Organ.');
    expect(etape(1).getAttribute('aria-label')).toBe('Schritt 1 von 2, angefangen');
    expect(etape(2).getAttribute('aria-current')).toBe('step');
    fireEvent.click(screen.getByRole('button', { name: t.feuilles_vorherige }));

    expect(document.activeElement?.textContent).toBe('Wählen Sie die Bedeutung.');
    expect(optionsDe(TACHY).find((x) => texteDe(x) === 'schnell')?.className).toBe('right');
    expect(optionsDe(BRADY).map(texteDe)).toEqual(options);
    choisir(BRADY, 'langsam');
    expect(etape(1).getAttribute('aria-label')).toBe('Schritt 1 von 2, fertig');

    // Une tâche finie se revoit aussi, sans être enregistrée de nouveau.
    fireEvent.click(etape(2));
    fireEvent.click(etape(1));
    expect(optionsDe(BRADY).every((x) => x.disabled)).toBe(true);
    expect(contexte.enregistrer).toHaveBeenCalledTimes(2);
  });

  it('le_bilan_nomme_les_etapes_encore_ouvertes', () => {
    rendreDansUnCoursVivant(<Feuilles />, contexteDe());
    ouvrirLaUnit2();
    versLaFin();
    // Rien n'est répondu : pas de « 0 von 0 ».
    expect(document.querySelector('.done')?.textContent).toContain('Schritte noch offen: 1, 2');
    expect(document.querySelector('.done')?.textContent).not.toContain('richtig');

    fireEvent.click(etape(2));
    choisir(HARN, 'Niere');
    versLaFin();
    expect(document.querySelector('.done')?.textContent).toContain('1 von 1 richtig');
    expect(document.querySelector('.done')?.textContent).toContain('Schritte noch offen: 1');
    fireEvent.click(etape(1));
    choisir(TACHY, 'schnell');
    choisir(BRADY, 'langsam');
    versLaFin();
    expect(document.querySelector('.done')?.textContent).toContain('3 von 3 richtig');
    expect(document.querySelector('.done')?.textContent).not.toContain('noch offen');
  });

  it('une_saisie_pas_encore_verifiee_reste_et_garde_la_seance_jusqu_a_pruefen', () => {
    const { contexte, seance } = avecSeance(
      contexteDeTest({ cours: coursAvecUneTache(TROUS), saisies: FICHES_RENDUES }),
    );
    rendreDansUnCoursVivant(<Feuilles />, contexte);
    ouvrirLaUnit2();
    const cases = () => document.querySelectorAll<HTMLInputElement>('input.trou');
    fireEvent.input(cases()[0], { target: { value: 'Herz' } });
    versLaFin();
    expect(seance()).toBe('journalisee');

    fireEvent.click(etape(1));
    expect(cases()[0].value).toBe('Herz');
    // De même après avoir quitté la fiche (U3-D7).
    quitterLaFiche();
    ouvrirLaUnit2(t.feuilles_weitermachen);
    expect(cases()[0].value).toBe('Herz');
    fireEvent.input(cases()[1], { target: { value: 'Milz' } });
    fireEvent.click(screen.getByRole('button', { name: t.pruefen }));
    versLaFin();
    expect(seance()).toBeNull();
    // Revenir voir une tâche jugée la montre telle quelle.
    fireEvent.click(etape(1));
    expect(cases()[1].value).toBe('Milz');
    expect(cases()[1].disabled).toBe(true);
  });

  it('un_mot_tape_sans_pruefen_se_retrouve_en_revenant', () => {
    const mots: Tache = {
      id: 'fa000045',
      genre: 'orthographe',
      consigne: 'Korrigieren.',
      mots: [{ id: 'fb000045', fautif: 'Tachykardi', reponse: 'Tachykardie', statut: 'source' }],
    };
    const { contexte, seance } = avecSeance(
      contexteDeTest({ cours: coursAvecUneTache(mots), saisies: FICHES_RENDUES }),
    );
    rendreDansUnCoursVivant(<Feuilles />, contexte);
    ouvrirLaUnit2();
    const champ = () => screen.getByRole('textbox', { name: 'Tachykardi' }) as HTMLInputElement;
    fireEvent.input(champ(), { target: { value: 'Tachyk' } });
    versLaFin();
    expect(seance()).toBe('journalisee');
    fireEvent.click(etape(1));
    expect(champ().value).toBe('Tachyk');
    // De même après avoir quitté la fiche (U3-D7).
    quitterLaFiche();
    ouvrirLaUnit2(t.feuilles_weitermachen);
    expect(champ().value).toBe('Tachyk');

    fireEvent.input(champ(), { target: { value: 'Tachykardie' } });
    fireEvent.click(screen.getByRole('button', { name: t.pruefen }));
    versLaFin();
    expect(seance()).toBeNull();
  });

  // Chaque genre de tâche arrive à sa vue par la route de la fiche (`vueDeTache`), et à elle seule :
  // une marque propre à la vue est à l'écran, celles des autres n'y sont pas.
  const GENRES: [string, Tache, () => boolean][] = [
    [
      'qcm',
      {
        id: 'fa000031',
        genre: 'qcm',
        consigne: 'Wählen.',
        questions: [question('fb000031', 'Frage QCM?', 'a', ['b', 'c', 'd'])],
      },
      () => screen.queryByRole('group', { name: 'Frage QCM?' }) !== null,
    ],
    [
      'vrai-faux',
      {
        id: 'fa000032',
        genre: 'vrai-faux',
        consigne: 'Richtig oder falsch?',
        affirmations: [
          { id: 'fb000032', affirmation: 'Die Milz filtert.', vrai: true, statut: 'source' },
        ],
      },
      () => screen.queryByRole('button', { name: new RegExp(`${t.feuille_richtig}$`) }) !== null,
    ],
    [
      'trous',
      {
        id: 'fa000033',
        genre: 'trous',
        consigne: 'Ergänzen.',
        liste: ['Herz', 'Niere'],
        phrases: [
          { id: 'fb000033', texte: 'Das ___ schlägt.', reponses: ['Herz'], statut: 'source' },
        ],
      },
      () => document.querySelector('.pastilles') !== null,
    ],
    [
      'trous_sans_liste',
      {
        id: 'fa000034',
        genre: 'trous',
        consigne: 'Ergänzen.',
        phrases: [
          { id: 'fb000034', texte: 'Das ___ schlägt.', reponses: ['Herz'], statut: 'source' },
        ],
      },
      () => document.querySelector('input.trou') !== null,
    ],
    [
      'orthographe',
      {
        id: 'fa000035',
        genre: 'orthographe',
        consigne: 'Korrigieren.',
        mots: [{ id: 'fb000035', fautif: 'Tachykardi', reponse: 'Tachykardie', statut: 'source' }],
      },
      () =>
        screen.queryByText('Tachykardi') !== null && document.querySelector('input.trou') === null,
    ],
    [
      'ouverte',
      {
        id: 'fa000036',
        genre: 'ouverte',
        consigne: 'Beantworten.',
        questions: [
          {
            id: 'fb000036',
            question: 'Wozu dient der Bräter?',
            reponse: 'Zum Schmoren.',
            statut: 'source',
          },
        ],
      },
      () => screen.queryByRole('button', { name: t.feuilles_zeigen }) !== null,
    ],
    [
      'appariement',
      {
        id: 'fa000037',
        genre: 'appariement',
        consigne: 'Zuordnen.',
        paires: [{ id: 'fb000037', terme: 'Milz', cible: 'Filtert das Blut', statut: 'source' }],
      },
      () => screen.queryByRole('button', { name: 'Filtert das Blut' }) !== null,
    ],
    [
      'classement',
      {
        id: 'fa000038',
        genre: 'classement',
        consigne: 'Einordnen.',
        categories: ['Tempo'],
        elements: [{ id: 'fb000038', terme: 'tachy-', categorie: 'Tempo', statut: 'source' }],
      },
      () => screen.queryByRole('button', { name: 'Tempo' }) !== null,
    ],
  ];

  it.each(GENRES)('fiche_aiguille_%s', (genre, tache, marque) => {
    const contexte = contexteDeTest({ cours: coursAvecUneTache(tache), saisies: FICHES_RENDUES });
    rendreDansUnCoursVivant(<Feuilles />, contexte);

    ouvrirLaUnit2();

    expect(consigne()).toBe(tache.consigne);
    expect(marque()).toBe(true);
    // Les marques des autres genres n'y sont pas.
    for (const [autre, , marqueDeLAutre] of GENRES) {
      if (autre !== genre) expect(marqueDeLAutre()).toBe(false);
    }
  });
  it('une_fiche_a_venir_a_son_rang_avec_sa_marque_et_son_bouton_sans_score', () => {
    // La fiche à venir prend son rang par son numéro, parmi les fiches corrigées (F4-E9).
    const cours = coursAvecUneFicheAVenirAuRang5();
    const saisie = { valeur: true, saisiA: '2026-10-16T09:00:00.000+02:00' };
    // Son état suit sa marque : le signe d'ouverture ne l'écrit pas (U2-D4).
    const etats: [ReadonlyMap<string, SaisiesDeFiche>, string, string][] = [
      [new Map(), t.feuilles_ausfuellen, t.feuilles_vor_der_korrektur],
      [
        new Map([['fe000001', { rendue: false, elements: { fb000008: saisie } }]]),
        t.feuilles_weiter_ausfuellen,
        `${t.feuilles_vor_der_korrektur} · ${t.feuilles_marque_angefangen}`,
      ],
      [
        new Map([['fe000001', { rendue: true, elements: { fb000008: saisie } }]]),
        t.feuilles_ansehen,
        `${t.feuilles_vor_der_korrektur} · ${t.feuilles_marque_abgegeben}`,
      ],
    ];
    for (const [saisies, attendu, marque] of etats) {
      rendreDansLeCours(<Feuilles />, contexteDeTest({ cours, saisies }));
      // La fiche à venir, Unit 5, entre la Unit 9 et la Unit 2, corrigées.
      const [unit9, unit1, unit2, ...reste] = lignes();
      expect(reste).toHaveLength(0);
      expect(unit9.textContent).toContain('Unit 9 – Übungsblatt');
      expect(unit2.textContent).toContain('Unit 2 – Übungsblatt');
      expect(unit1.textContent).toContain('Unit 1 – Übungsblatt');
      expect(score(unit1)).toBe(marque);
      expect(noms(unit1)).toEqual([attendu]);
      expect(unit1.querySelector('.bar')).toBeNull();
      cleanup();
    }
  });
  it('une_fiche_a_venir_porte_le_bouton_plein_tant_qu_elle_n_est_pas_rendue', () => {
    // U2-D5 : les fiches corrigées rendues, la suite est la fiche à venir, jusqu'à ce qu'elle le soit.
    const cours = coursAvecUneFicheAVenirAuRang5();
    const unit1 = () => lignes()[1];
    rendreDansLeCours(<Feuilles />, contexteDeTest({ cours, saisies: saisiesRendues(false) }));
    expect(bouton(unit1(), t.feuilles_ausfuellen)?.className).toBe('small-btn ouvre');
    expect(document.querySelectorAll('.small-btn')).toHaveLength(1);
    cleanup();

    // Tant que les saisies ne sont pas lues, aucune fiche n'est la suite : le bouton plein ne se
    // pose pas sur une fiche que la lecture dirait rendue.
    rendreDansLeCours(
      <Feuilles />,
      contexteDeTest({ cours, saisies: saisiesRendues(false), saisiesLues: false }),
    );
    expect(bouton(unit1(), t.feuilles_ausfuellen)?.className).toBe('ouvre');
    expect(document.querySelectorAll('.small-btn')).toHaveLength(0);
    cleanup();

    rendreDansLeCours(<Feuilles />, contexteDeTest({ cours, saisies: saisiesRendues(true) }));
    expect(bouton(unit1(), t.feuilles_ansehen)?.className).toBe('ouvre');
    expect(document.querySelectorAll('.small-btn')).toHaveLength(0);
  });

  it('la_fiche_a_venir_ne_s_ouvre_qu_une_fois_ses_saisies_lues', () => {
    // Ouverte avant la lecture, un champ vide remplacerait la saisie gardée à la première frappe.
    const cours = coursAvecFicheAVenirDeTest();
    const memoire = new Map<string, unknown>([[CLE_REMPLIR, { fiche: 'fe000001', rang: 0 }]]);
    rendreDansLeCours(<Feuilles />, contexteDeTest({ cours, memoire, saisiesLues: false }));
    const bouton = screen.getByRole('button', { name: t.feuilles_ausfuellen }) as HTMLButtonElement;
    expect(bouton.disabled).toBe(true);
    expect(screen.queryByText(/Schritt 1 von/)).toBeNull();
    cleanup();

    rendreDansLeCours(<Feuilles />, contexteDeTest({ cours, memoire }));
    expect(screen.getByText(/Schritt 1 von/)).toBeTruthy();
  });
  it('la_saisie_gardee_part_une_fois_le_jugement_de_la_question_ouverte_range', async () => {
    // La question ouverte d'une fiche corrigée garde sa saisie d'avant la correction (F4-C3).
    const saisies = new Map([
      [
        'fe000001',
        {
          rendue: true,
          elements: {
            fb000013: { valeur: 'Sie entgiftet.', saisiA: '2026-10-16T09:00:00.000+02:00' },
          },
        },
      ],
    ]);
    const autres = Array.from({ length: 12 }, (_, i) => `fb0000${String(i + 1).padStart(2, '0')}`);
    for (const rangee of [true, false]) {
      const contexte = contexteDeTest({
        saisies,
        evenements: autres.map((unite, n) => reponseDeTest(n + 1, unite, true, AUJOURDHUI_DE_TEST)),
      });
      vi.mocked(contexte.enregistrer).mockResolvedValue(rangee);
      rendreDansLeCours(<Feuilles />, contexte);
      fireEvent.click(bouton(lignes()[0], t.feuilles_weitermachen) as HTMLElement);
      expect(screen.getByText(t.feuilles_antwort_vor_der_korrektur)).toBeTruthy();

      fireEvent.click(screen.getByRole('button', { name: t.feuilles_zeigen }));
      fireEvent.click(screen.getByRole('button', { name: t.cartes_su }));

      await vi.waitFor(() => expect(contexte.enregistrer).toHaveBeenCalledTimes(1));
      await Promise.resolve();
      // Rangée, la réponse emporte la saisie ; refusée, la saisie reste pour la reprise.
      if (rangee) {
        await vi.waitFor(() =>
          expect(contexte.saisies.retirer).toHaveBeenCalledExactlyOnceWith('fe000001', 'fb000013'),
        );
      } else {
        expect(contexte.saisies.retirer).not.toHaveBeenCalled();
      }
      cleanup();
    }
  });

  it('les_reponses_anticipees_font_le_score_l_ergebnis_et_les_fautes', () => {
    // Les réponses jugées d'une fiche remplie avant sa correction (F4-S8) comptent dans la fiche.
    const anticipee = (n: number, unite: string, juste: boolean) =>
      reponseDeTest(n, unite, juste, AUJOURDHUI_DE_TEST, 'anticipee');
    rendreDansLeCours(
      <Feuilles />,
      contexteDeTest({
        cours: coursAvecDeuxFeuilles(),
        evenements: [anticipee(1, 'fb000021', true), anticipee(2, 'fb000022', false)],
      }),
    );
    const [unit2] = lignes();
    expect(score(unit2)).toBe('1/3 richtig');
    expect(bouton(unit2, t.feuilles_weitermachen)).toBeTruthy();
    expect(bouton(unit2, t.feuilles_ergebnis)).toBeTruthy();
    expect(bouton(unit2, t.feuilles_fehler)).toBeTruthy();
  });

  it('le_bouton_plein_evite_une_fiche_dont_la_semaine_n_est_pas_ouverte', () => {
    // ancrage#484 : elle reste dans la liste, et s'ouvre ; le bouton plein est sur la semaine en cours.
    const cours = {
      ...coursAvecDeuxFeuilles(),
      planning: {
        etapes: [
          { titre: 'Woche 1', seance: '2026-10-10', modules: ['fe000001'] },
          { titre: 'Woche 2', seance: '2026-10-24', modules: ['fe000002'] },
        ],
      },
    };

    rendreDansLeCours(<Feuilles />, contexteDeTest({ cours }));

    expect(lignes().map((ligne) => within(ligne).getAllByRole('button')[0].className)).toEqual([
      'ouvre',
      'small-btn ouvre',
    ]);
  });

  it('le_bouton_plein_est_sur_la_premiere_fiche_a_remplir_non_rendue', () => {
    // U2-D5 : un seul bouton plein, celui de la suite ; les autres lignes s'ouvrent par leur signe.
    const cours = coursAvecDeuxFeuilles();
    const classes = () =>
      lignes().map((ligne) => within(ligne).getAllByRole('button')[0].className);
    const rendue = (...ids: string[]) =>
      new Map(ids.map((id) => [id, { rendue: true, elements: {} }]));

    // Aucune rendue : la première de la liste, la Unit 2.
    rendreDansLeCours(<Feuilles />, contexteDeTest({ cours }));
    expect(classes()).toEqual(['small-btn ouvre', 'ouvre']);
    expect(lignes().map((ligne) => noms(ligne)[0])).toEqual([
      t.feuilles_ausfuellen,
      t.feuilles_ausfuellen,
    ]);
    cleanup();

    // La Unit 2 rendue : le bouton plein passe à la Unit 1.
    rendreDansLeCours(<Feuilles />, contexteDeTest({ cours, saisies: rendue('fe000002') }));
    expect(classes()).toEqual(['ouvre', 'small-btn ouvre']);
    cleanup();

    // La Unit 2 déjà répondue, sa correction est ouverte : le bouton plein passe aussi à la Unit 1.
    const evenements = [VEILLE_JUSTE];
    rendreDansLeCours(<Feuilles />, contexteDeTest({ cours, evenements }));
    expect(classes()).toEqual(['ouvre', 'small-btn ouvre']);
    cleanup();

    // Toutes rendues : aucun bouton plein, et chaque ligne s'ouvre encore.
    rendreDansLeCours(<Feuilles />, contexteDeTest({ cours, saisies: FICHES_RENDUES }));
    expect(classes()).toEqual(['ouvre', 'ouvre']);
    expect(document.querySelectorAll('.small-btn')).toHaveLength(0);
  });

  it('la_ligne_d_une_fiche_corrigee_ouvre_selon_son_etat_et_ses_autres_boutons_sont_discrets', () => {
    // U2-D4 : neuve, « Bearbeiten » ; entamée, « Weitermachen » ; faite, « Ergebnis ».
    const etats: [[string, boolean][], string, string[]][] = [
      [[], t.feuilles_bearbeiten, []],
      [
        [['fb000021', true]],
        t.feuilles_weitermachen,
        [t.feuilles_neu_beginnen, t.feuilles_ergebnis],
      ],
      [
        [
          ['fb000021', true],
          ['fb000022', true],
          ['fb000023', false],
        ],
        t.feuilles_ergebnis,
        [t.feuilles_neu_beginnen, t.feuilles_fehler],
      ],
    ];
    for (const [reponses, ouverture, autres] of etats) {
      rendreDansUnCoursVivant(<Feuilles />, contexteDe(...reponses));
      const [unit2] = lignes();
      const [premier, ...suite] = within(unit2).getAllByRole('button');
      // Le bouton d'ouverture vient d'abord, pour le clavier ; les autres sont discrets.
      expect(premier.className).toBe('ouvre');
      expect(noms(unit2)).toEqual([ouverture, ...autres]);
      expect(suite.map((b) => b.className)).toEqual(autres.map(() => 'ghost'));
      cleanup();
    }
  });

  it('la_ligne_d_une_fiche_faite_ouvre_son_resultat', () => {
    rendreDansUnCoursVivant(
      <Feuilles />,
      contexteDe(['fb000021', true], ['fb000022', true], ['fb000023', true]),
    );

    ouvrirLaUnit2(t.feuilles_ergebnis);

    // Le résultat, pas un déroulé qui recommence.
    expect(document.querySelectorAll('.resultats li')).toHaveLength(3);
    expect(screen.queryByText(/Schritt 1 von/)).toBeNull();

    // Au retour, le focus revient sur le bouton d'ouverture de la ligne.
    fireEvent.click(screen.getAllByRole('button', { name: t.feuilles_zurueck })[0] as HTMLElement);
    expect(document.activeElement).toBe(bouton(lignes()[0], t.feuilles_ergebnis));
    expect(document.activeElement?.className).toBe('ouvre');
  });

  it('une_fiche_corrigee_jamais_commencee_ne_montre_ni_score_ni_correction', () => {
    rendreDansLeCours(<Feuilles />, contexteDeTest({ cours: coursAvecDeuxFeuilles() }));
    for (const ligne of lignes()) {
      expect(score(ligne)).toBe(t.feuilles_nicht_abgegeben);
      expect(ligne.querySelector('.bar')).toBeNull();
      expect(noms(ligne)).toEqual([t.feuilles_ausfuellen]);
    }
    cleanup();

    // Une seule réponse au journal, d'avant cette règle : sa correction reste visible.
    const evenements = [reponseDeTest(1, 'fb000022', false, AUJOURDHUI_DE_TEST)];
    rendreDansLeCours(<Feuilles />, contexteDeTest({ cours: coursAvecDeuxFeuilles(), evenements }));
    const [unit2] = lignes();
    expect(score(unit2)).toBe('0/3 richtig');
    expect(bouton(unit2, t.feuilles_ergebnis)).toBeTruthy();
  });

  it('l_ergebnis_propose_de_juger_les_questions_ouvertes_gardees', () => {
    const autres = Array.from({ length: 12 }, (_, i) => `fb0000${String(i + 1).padStart(2, '0')}`);
    const saisie = { valeur: 'Sie entgiftet.', saisiA: '2026-10-16T09:00:00.000+02:00' };
    rendreDansLeCours(
      <Feuilles />,
      contexteDeTest({
        saisies: new Map([['fe000001', { rendue: true, elements: { fb000013: saisie } }]]),
        evenements: autres.map((unite, n) => reponseDeTest(n + 1, unite, true, AUJOURDHUI_DE_TEST)),
      }),
    );
    fireEvent.click(bouton(lignes()[0], t.feuilles_ergebnis) as HTMLElement);

    fireEvent.click(screen.getByRole('button', { name: t.feuilles_offene_bewerten }));

    expect(screen.getByText(/Sie entgiftet\./)).toBeTruthy();
    expect(screen.getByRole('button', { name: t.feuilles_zeigen })).toBeTruthy();
  });

  /* Une fiche ouverte sur ses étapes n'a rien autour d'elle (lot U3, U3-D1, U3-D2, U3-D6, U3-D7). */

  /** « ← », en haut d'une étape et de l'écran de fin, sous son nom. */
  const quitterLaFiche = () =>
    fireEvent.click(screen.getByRole('button', { name: t.feuilles_verlassen }));

  /** Les classes des blocs de l'écran d'une fiche ouverte, dans l'ordre de la page. */
  const blocs = () =>
    [...(document.querySelector('section')?.children ?? [])].map((bloc) => bloc.className);

  it('un_deroule_n_a_rien_autour_de_sa_premiere_etape_a_son_bilan_la_liste_et_le_resultat_si', () => {
    const contexte = contexteDe(['fb000021', true]);
    rendreDansUnCoursVivant(<Feuilles />, contexte);
    expect(contexte.sansRienAutour).not.toHaveBeenCalled();

    // La vue d'une fiche corrigée est un écran où l'on lit : elle garde l'en-tête et la barre.
    ouvrirLaUnit2(t.feuilles_ergebnis);
    expect(document.querySelector('.resultats')).toBeTruthy();
    expect(contexte.sansRienAutour).not.toHaveBeenCalled();
    fireEvent.click(screen.getAllByRole('button', { name: t.feuilles_zurueck })[0] as HTMLElement);

    ouvrirLaUnit2(t.feuilles_weitermachen);
    expect(contexte.sansRienAutour).toHaveBeenCalledTimes(1);
    const defaire = vi.mocked(contexte.sansRienAutour).mock.results[0]?.value;
    versLaFin();
    expect(document.querySelector('.done')).toBeTruthy();
    expect(contexte.sansRienAutour).toHaveBeenCalledTimes(1);
    expect(defaire).not.toHaveBeenCalled();

    quitterLaFiche();
    expect(lignes()).toHaveLength(2);
    expect(defaire).toHaveBeenCalledTimes(1);
  });

  it('le_haut_d_une_etape_tient_en_une_ligne_et_la_barre_des_etapes_suit_la_tache', () => {
    rendreDansUnCoursVivant(<Feuilles />, contexteDe());
    ouvrirLaUnit2();

    // Quitter, sous son nom, puis l'étape sur le nombre d'étapes : ni le titre, ni autre ligne.
    const haut = document.querySelector('.haut-de-fiche') as HTMLElement;
    expect([...haut.children].map((e) => e.tagName)).toEqual(['BUTTON', 'SPAN']);
    expect(within(haut).getByRole('button').getAttribute('aria-label')).toBe(t.feuilles_verlassen);
    expect(within(haut).getByRole('button').textContent).toBe('←');
    expect(progression()).toBe('Schritt 1 von 2');
    expect(document.querySelectorAll('.progressline')).toHaveLength(1);
    expect(document.querySelector('section')?.textContent).not.toContain('Unit 2 – Übungsblatt');
    // La barre des étapes vient après la tâche, au-dessus de « Zurück » et « Weiter » (U3-D6).
    expect(blocs()).toEqual(['controls haut-de-fiche', 'tache', 'etapes', 'controls pied']);
  });

  it('le_bilan_d_un_deroule_a_la_meme_ligne_son_titre_et_la_barre_sous_son_cadre', () => {
    rendreDansUnCoursVivant(<Feuilles />, contexteDe());
    ouvrirLaUnit2();
    versLaFin();

    expect(progression()).toBe(t.feuilles_ende);
    expect(blocs()).toEqual(['controls haut-de-fiche', 'done', 'etapes']);
    const bilan = document.querySelector('.done') as HTMLElement;
    expect(within(bilan).getByRole('heading').textContent).toBe('Unit 2 – Übungsblatt');
    // Son bouton plein reste seul de son nom : celui du haut porte le sien.
    expect(screen.getAllByRole('button', { name: t.feuilles_zurueck })).toHaveLength(1);
  });

  /** La première tâche de la Unit 2 faite, la seconde ouverte, puis la fiche quittée. */
  function quitterALaSecondeTache(): void {
    ouvrirLaUnit2();
    choisir(TACHY, 'schnell');
    choisir(BRADY, 'schnell');
    fireEvent.click(suivant());
    expect(progression()).toBe('Schritt 2 von 2');
    quitterLaFiche();
  }

  it('un_deroule_quitte_est_garde_et_sa_ligne_le_rouvre_a_son_etape', () => {
    const { contexte, seance } = contexteAvecSeance();
    rendreDansUnCoursVivant(<Feuilles />, contexte);
    quitterALaSecondeTache();

    // Gardé, il retient la mise à jour, comme pendant un détour (U3-D7).
    expect(seance()).toBe('journalisee');
    // Sa ligne le dit, à côté du score ; celle de l'autre fiche ne dit rien de plus.
    const [unit2, unit1] = lignes();
    expect(score(unit2)).toBe('1/3 richtig · angefangen');
    expect(score(unit1)).toBe('0/13 richtig');

    ouvrirLaUnit2(t.feuilles_weitermachen);

    // Le même déroulé, à son étape : ses deux tâches, la première faite, et non les seuls
    // éléments jamais répondus.
    expect(progression()).toBe('Schritt 2 von 2');
    expect(etape(1).getAttribute('aria-label')).toBe('Schritt 1 von 2, fertig');
    expect(contexte.sansRienAutour).toHaveBeenCalledTimes(2);
  });

  it('une_tache_entamee_et_pas_jugee_se_retrouve_telle_quelle_apres_avoir_quitte', () => {
    const base = contexteDeTest({ cours: coursAvecUneTache(APPARIEMENT), saisies: FICHES_RENDUES });
    const hasard = vi.fn(base.hasard);
    const { contexte, seance } = avecSeance({ ...base, hasard });
    rendreDansUnCoursVivant(<Feuilles />, contexte);
    ouvrirLaUnit2();
    fireEvent.click(screen.getByRole('button', { name: 'Milz' }));
    fireEvent.click(screen.getByRole('button', { name: 'Filtert das Blut' }));
    const tache = document.querySelector('.tache')?.innerHTML;
    const tirages = hasard.mock.calls.length;

    quitterLaFiche();
    // Rien n'est allé au journal : la tâche entamée, gardée, retient seule la mise à jour.
    expect(contexte.enregistrer).not.toHaveBeenCalled();
    expect(seance()).toBe('journalisee');
    // Sa ligne, « Bearbeiten » avant elle, la reprend.
    expect(noms(lignes()[0])).toEqual([t.feuilles_weitermachen]);
    ouvrirLaUnit2(t.feuilles_weitermachen);

    expect(document.querySelector('.tache')?.innerHTML).toBe(tache);
    expect(hasard).toHaveBeenCalledTimes(tirages);
  });

  it('une_tache_entamee_quittee_depuis_le_bilan_se_retrouve_a_son_etape', () => {
    // Un terme posé, sans « Prüfen », puis « Ende » : la flèche du bilan ne le perd pas.
    const { contexte, seance } = avecSeance(
      contexteDeTest({ cours: coursAvecUneTache(APPARIEMENT), saisies: FICHES_RENDUES }),
    );
    rendreDansUnCoursVivant(<Feuilles />, contexte);
    ouvrirLaUnit2();
    fireEvent.click(screen.getByRole('button', { name: 'Milz' }));
    fireEvent.click(screen.getByRole('button', { name: 'Filtert das Blut' }));
    const tache = document.querySelector('.tache')?.innerHTML;
    versLaFin();

    quitterLaFiche();
    expect(seance()).toBe('journalisee');
    ouvrirLaUnit2(t.feuilles_weitermachen);

    expect(progression()).toBe('Schritt 1 von 1');
    expect(document.querySelector('.tache')?.innerHTML).toBe(tache);
  });

  it('la_reprise_garde_l_etape_quittee_et_depuis_le_bilan_va_a_la_premiere_ouverte', () => {
    rendreDansUnCoursVivant(<Feuilles />, contexteDe());
    ouvrirLaUnit2();
    choisir(TACHY, 'schnell');
    fireEvent.click(suivant());
    quitterLaFiche();
    ouvrirLaUnit2(t.feuilles_weitermachen);
    // L'étape quittée, bien que la première soit encore ouverte.
    expect(progression()).toBe('Schritt 2 von 2');
    cleanup();

    // Les deux tâches dans l'autre ordre : la première faite, la seconde entamée, puis le bilan.
    const inverse = { ...UNIT_2, parties: [...UNIT_2.parties].reverse() };
    const cours = coursServiDeTest();
    rendreDansUnCoursVivant(
      <Feuilles />,
      contexteDeTest({
        cours: { ...cours, modules: [...cours.modules, inverse] },
        saisies: FICHES_RENDUES,
      }),
    );
    ouvrirLaUnit2();
    choisir(HARN, 'Niere');
    fireEvent.click(suivant());
    choisir(TACHY, 'schnell');
    versLaFin();
    quitterLaFiche();
    ouvrirLaUnit2(t.feuilles_weitermachen);
    expect(progression()).toBe('Schritt 2 von 2');
    expect(enAttente(BRADY)).toBe(true);
  });

  it('une_etape_ou_un_deroule_qui_s_ouvre_n_ecoute_pas_le_doigt_d_abord', () => {
    vi.useFakeTimers();
    const sourd = () => document.body.hasAttribute('data-cours-sourd');
    const passerLeDelai = () => {
      expect(sourd()).toBe(true);
      vi.advanceTimersByTime(400);
      expect(sourd()).toBe(false);
    };
    rendreDansUnCoursVivant(<Feuilles />, contexteDe());
    ouvrirLaUnit2();
    passerLeDelai();
    choisir(BRADY, 'schnell');
    expect(sourd()).toBe(false);
    // « Weiter » : le second toucher ne répond pas à l'étape suivante, dont la réponse serait
    // définitive.
    fireEvent.click(suivant());
    expect(progression()).toBe('Schritt 2 von 2');
    passerLeDelai();
    versLaFin();
    passerLeDelai();
    // « Fehler », depuis le bilan : un autre déroulé, sans que rien ne revienne autour.
    fireEvent.click(screen.getByRole('button', { name: t.feuilles_fehler }));
    expect(progression()).toBe('Schritt 1 von 1');
    passerLeDelai();
    vi.useRealTimers();
  });

  it('un_deroule_ouvert_puis_quitte_sans_rien_y_faire_ne_dit_pas_la_fiche_commencee', () => {
    const { contexte } = contexteAvecSeance();
    rendreDansUnCoursVivant(<Feuilles />, contexte);
    ouvrirLaUnit2();
    fireEvent.click(suivant());
    quitterLaFiche();
    expect(score(lignes()[0])).toBe('0/3 richtig');
    expect(noms(lignes()[0])).toEqual([t.feuilles_bearbeiten]);
    cleanup();

    // Faite, « Neu beginnen » touché par erreur : sa ligne ouvre encore son résultat.
    const faite = contexteAvecSeance(['fb000021', true], ['fb000022', true], ['fb000023', true]);
    rendreDansUnCoursVivant(<Feuilles />, faite.contexte);
    ouvrirLaUnit2(t.feuilles_neu_beginnen);
    quitterLaFiche();
    expect(noms(lignes()[0])[0]).toBe(t.feuilles_ergebnis);
    expect(score(lignes()[0])).toBe('3/3 richtig');
  });

  it('un_deroule_des_fautes_se_garde_et_se_reprend_comme_les_autres', () => {
    const { contexte } = contexteAvecSeance(
      ['fb000021', false],
      ['fb000022', false],
      ['fb000023', true],
    );
    rendreDansUnCoursVivant(<Feuilles />, contexte);
    ouvrirLaUnit2(t.feuilles_fehler);
    choisir(TACHY, 'schnell');
    quitterLaFiche();
    ouvrirLaUnit2(t.feuilles_weitermachen);

    // La même tâche, seule, tachy- répondu : et non une reprise du journal, où rien n'est ouvert.
    expect(progression()).toBe('Schritt 1 von 1');
    expect(optionsDe(TACHY).every((x) => x.disabled)).toBe(true);
    expect(enAttente(BRADY)).toBe(true);
  });

  it('une_fiche_faite_dont_le_deroule_est_garde_se_reprend_par_sa_ligne', () => {
    // Toute répondue, une faute : sa ligne ouvre son résultat, tant qu'aucun déroulé n'est gardé.
    rendreDansUnCoursVivant(
      <Feuilles />,
      contexteDe(['fb000021', true], ['fb000022', false], ['fb000023', true]),
    );
    const ouverture = () => noms(lignes()[0])[0];
    expect(ouverture()).toBe(t.feuilles_ergebnis);
    ouvrirLaUnit2(t.feuilles_neu_beginnen);
    choisir(TACHY, 'schnell');
    quitterLaFiche();

    // Gardé : la ligne le reprend, et le résultat reste à côté, avec les deux autres boutons.
    expect(noms(lignes()[0])).toEqual([
      t.feuilles_weitermachen,
      t.feuilles_neu_beginnen,
      t.feuilles_fehler,
      t.feuilles_ergebnis,
    ]);
    // La ligne de l'autre fiche, elle, ne change pas.
    expect(noms(lignes()[1])).toEqual([t.feuilles_bearbeiten]);
    ouvrirLaUnit2(t.feuilles_weitermachen);
    expect(progression()).toBe('Schritt 1 von 2');
    expect(optionsDe(TACHY).every((x) => x.disabled)).toBe(true);
    expect(enAttente(BRADY)).toBe(true);

    // Le résultat l'oublie : la ligne ouvre de nouveau le résultat.
    quitterLaFiche();
    fireEvent.click(bouton(lignes()[0], t.feuilles_ergebnis) as HTMLElement);
    fireEvent.click(screen.getAllByRole('button', { name: t.feuilles_zurueck })[0] as HTMLElement);
    expect(ouverture()).toBe(t.feuilles_ergebnis);
    expect(score(lignes()[0])).toBe('2/3 richtig');
  });

  it('le_retour_du_telephone_garde_le_deroule_comme_le_bouton', () => {
    rendreDansUnCoursVivant(<Feuilles />, contexteDe());
    ouvrirLaUnit2();
    choisir(TACHY, 'schnell');
    choisir(BRADY, 'schnell');
    fireEvent.click(suivant());

    history.replaceState(null, '');
    act(() => {
      window.dispatchEvent(new Event('popstate'));
    });

    expect(lignes()).toHaveLength(2);
    ouvrirLaUnit2(t.feuilles_weitermachen);
    expect(progression()).toBe('Schritt 2 von 2');
  });

  it('neu_beginnen_oublie_le_deroule_garde', () => {
    rendreDansUnCoursVivant(<Feuilles />, contexteDe());
    quitterALaSecondeTache();

    ouvrirLaUnit2(t.feuilles_neu_beginnen);

    expect(progression()).toBe('Schritt 1 von 2');
    expect(enAttente(TACHY) && enAttente(BRADY)).toBe(true);
    expect(etape(1).getAttribute('aria-label')).toBe('Schritt 1 von 2, offen');
  });

  it('fehler_oublie_le_deroule_garde', () => {
    rendreDansUnCoursVivant(<Feuilles />, contexteDe());
    quitterALaSecondeTache();

    ouvrirLaUnit2(t.feuilles_fehler);

    // La seule faute, brady- : une tâche, et non les deux du déroulé gardé.
    expect(progression()).toBe('Schritt 1 von 1');
    expect(enAttente(BRADY)).toBe(true);
  });

  it('la_vue_du_resultat_passe_devant_une_fiche_ouverte_et_garde_tout_autour', () => {
    // L'écran montre la vue avant la fiche qui se remplit : ce qui retire le tour suit cet ordre.
    const ouverte: [string, unknown] = [CLE_REMPLIR, { fiche: 'fe000001', rang: 0 }];
    const seule = contexteDeTest({ cours: coursAvecDeuxFeuilles(), memoire: new Map([ouverte]) });
    rendreDansLeCours(<Feuilles />, seule);
    expect(document.querySelector('.haut-de-fiche')).toBeTruthy();
    expect(seule.sansRienAutour).toHaveBeenCalledTimes(1);
    cleanup();

    const memoire = new Map<string, unknown>([ouverte, ['feuilles/ergebnis', UNIT_2.id]]);
    const contexte = contexteDeTest({ cours: coursAvecDeuxFeuilles(), memoire });
    rendreDansLeCours(<Feuilles />, contexte);
    expect(document.querySelector('.resultats')).toBeTruthy();
    expect(document.querySelector('.haut-de-fiche')).toBeNull();
    expect(contexte.sansRienAutour).not.toHaveBeenCalled();
  });

  it('la_vue_du_resultat_oublie_le_deroule_garde', () => {
    const { contexte, seance } = contexteAvecSeance();
    rendreDansUnCoursVivant(<Feuilles />, contexte);
    quitterALaSecondeTache();

    ouvrirLaUnit2(t.feuilles_ergebnis);
    expect(document.querySelector('.resultats')).toBeTruthy();
    expect(seance()).toBeNull();
    fireEvent.click(screen.getAllByRole('button', { name: t.feuilles_zurueck })[0] as HTMLElement);
    ouvrirLaUnit2(t.feuilles_weitermachen);

    // Un déroulé neuf, des seuls éléments jamais répondus : la tâche de l'organe.
    expect(progression()).toBe('Schritt 1 von 1');
    expect(consigne()).toBe('Wählen Sie das Organ.');
  });

  it('une_autre_fiche_oublie_le_deroule_garde', () => {
    const { contexte, seance } = contexteAvecSeance();
    rendreDansUnCoursVivant(<Feuilles />, contexte);
    quitterALaSecondeTache();

    // La fiche de la Unit 1, ouverte puis quittée sans rien y faire.
    fireEvent.click(bouton(lignes()[1], t.feuilles_bearbeiten) as HTMLElement);
    expect(progression()).toMatch(/^Schritt 1 von /);
    quitterLaFiche();
    expect(seance()).toBeNull();

    ouvrirLaUnit2(t.feuilles_weitermachen);
    expect(progression()).toBe('Schritt 1 von 1');
  });

  it('une_fiche_a_remplir_ouverte_oublie_le_deroule_garde', () => {
    const { contexte, seance } = avecSeance(
      contexteDeTest({
        cours: coursAvecUneFicheAVenirAuRang5(),
        saisies: saisiesRendues(false),
      }),
    );
    rendreDansUnCoursVivant(<Feuilles />, contexte);
    const unit2 = () => lignes().find((l) => l.textContent?.includes('Unit 2')) as HTMLElement;
    fireEvent.click(bouton(unit2(), t.feuilles_bearbeiten) as HTMLElement);
    choisir(TACHY, 'schnell');
    quitterLaFiche();
    expect(seance()).toBe('journalisee');

    fireEvent.click(screen.getByRole('button', { name: t.feuilles_ausfuellen }));
    expect(seance()).toBeNull();
    quitterLaFiche();
    fireEvent.click(bouton(unit2(), t.feuilles_weitermachen) as HTMLElement);

    // Un déroulé neuf : tachy-, déjà répondu, n'y est plus.
    expect(screen.queryByRole('group', { name: TACHY })).toBeNull();
    expect(enAttente(BRADY)).toBe(true);
  });

  it('un_deroule_sans_rien_a_faire_ne_se_garde_pas', () => {
    const { contexte, seance } = contexteAvecSeance();
    rendreDansUnCoursVivant(<Feuilles />, contexte);
    ouvrirLaUnit2();
    choisir(TACHY, 'schnell');
    choisir(BRADY, 'langsam');
    fireEvent.click(suivant());
    choisir(HARN, 'Niere');
    // Tout est répondu, à la dernière étape : quitter d'ici ne laisse rien à reprendre.
    expect(seance()).toBe('journalisee');

    quitterLaFiche();

    expect(seance()).toBeNull();
    expect(bouton(lignes()[0], t.feuilles_weitermachen)).toBeNull();
  });

  it('un_deroule_quitte_depuis_son_bilan_sans_tache_entamee_ne_se_garde_pas', () => {
    const { contexte, seance } = contexteAvecSeance();
    rendreDansUnCoursVivant(<Feuilles />, contexte);
    ouvrirLaUnit2();
    choisir(TACHY, 'schnell');
    choisir(BRADY, 'langsam');
    versLaFin();

    // La première tâche jugée, la seconde intacte : le journal a tout, le bilan clôt le déroulé.
    quitterLaFiche();
    expect(seance()).toBeNull();
    ouvrirLaUnit2(t.feuilles_weitermachen);

    // Un déroulé neuf, du seul élément sans réponse.
    expect(progression()).toBe('Schritt 1 von 1');
    expect(consigne()).toBe('Wählen Sie das Organ.');
  });

  it('apres_un_detour_un_deroule_ouvert_l_est_encore_un_deroule_quitte_rend_la_liste', () => {
    const { aller } = rendreDansUnCoursNavigable(
      { feuilles: () => <Feuilles />, apercu: () => <p>ailleurs</p> },
      'feuilles',
      contexteDe(),
    );
    quitterALaSecondeTache();

    aller('apercu');
    aller('feuilles');
    expect(lignes()).toHaveLength(2);

    ouvrirLaUnit2(t.feuilles_weitermachen);
    aller('apercu');
    aller('feuilles');
    expect(progression()).toBe('Schritt 2 von 2');
  });
});
