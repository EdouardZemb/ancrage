// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CHAPITRE_1,
  CHAPITRE_2,
  coursAvecChapitreAuManuelInconnu,
  coursAvecExplications,
  coursAvecManuels,
  coursAvecReglages,
  coursAvecUneAideParCarte,
  coursSans,
  coursServiDeTest,
} from '../../../domaine/cours/cours.fixture.js';
import type { CoursServi } from '../../../domaine/cours/servi.js';
import { FAUX, VRAI } from '../../../domaine/feuilles/correction.js';
import { hasardDeterministe } from '../../../domaine/hasard.js';
import type { SeanceCartes } from '../../../domaine/seances/cartes.js';
import {
  composerExamen,
  corrigerExamen,
  type Examen as ExamenComposee,
  groupeDeQuestion,
  type QuestionExamen,
  type ReponseExamen,
  reponseAttendue,
} from '../../../domaine/seances/examen.js';
import type { Passage } from '../../../domaine/seances/examen-garde.js';
import { enAttente } from '../../attente.fixture.js';
import { barres } from '../barre-de-reponse.fixture.js';
import {
  AllerRetour,
  contexteDeTest,
  ficheOuverteDeTest,
  rendreDansLeCours,
  rendreDansUnCoursVivant,
} from '../contexte-cours.fixture.js';
import {
  CLE_EXAMEN,
  CLE_SEANCE_IMPOSEE,
  type ContexteCours,
  ContexteDuCours,
  etatDOngletSur,
  type PredicatsDeSeance,
  seanceDansLaMemoire,
} from '../contexte-cours.js';
import type { Preferences } from '../preferences.js';
import { avecLaProprieteAutocorrect, correctionDe } from '../sans-correction.fixture.js';
import { formater, TEXTES_COURS } from '../textes-cours.js';
import { Examen } from './Examen.js';
import { texteDe } from './onglets.fixture.js';

avecLaProprieteAutocorrect();

// Un examen ouvert est une étape de l'historique (U3-D4) : chaque test part d'une entrée sans elle.
beforeEach(() => {
  history.replaceState(null, '');
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const t = TEXTES_COURS.de;

const MODULES_ANNEXES = ['morphologie', 'schema', 'texte-annote', 'exercices', 'feuille'];
/** Ce que la case « avec modules » mêle aux questions : pas les mots, qui viennent avec leurs chapitres. */
const MODULES_MELES = ['schema', 'texte-annote', 'exercices', 'feuille'];
const LIBELLES_MELES: Record<string, string> = {
  schema: 'Schemata',
  'texte-annote': 'Berichte',
  exercices: 'Grammatik',
  feuille: 'Arbeitsblätter',
};

/** Le contexte d'un examen de 20 questions (la taille par défaut du contenu est 30). */
function contexteDe(
  options: { cours?: CoursServi; examen?: Partial<Preferences['examen']> } = {},
): ContexteCours {
  const contexte = contexteDeTest({
    cours: options.cours,
    evenements: [ficheOuverteDeTest()],
  });
  contexte.preferences = {
    ...contexte.preferences,
    examen: {
      ...contexte.preferences.examen,
      taille: 20,
      chapitresChoisis: options.examen?.chapitres !== undefined,
      ...options.examen,
    },
  };
  return contexte;
}

/** L'examen que l'onglet compose au départ : même cours, mêmes choix, même hasard. */
function composee(
  contexte: ContexteCours,
  surcharge: Partial<Preferences['examen']> = {},
  graine = 1,
): ExamenComposee {
  return composerExamen(
    contexte.cours,
    contexte.etats,
    { ...contexte.preferences.examen, ...surcharge },
    hasardDeterministe(graine),
  );
}

type Choix = 'juste' | 'fausse' | 'sauter';
type Plan = (question: QuestionExamen, rang: number) => Choix;

/** Ce qu'un choix répond à une question : l'indice de l'option, la saisie, ou rien. */
function reponseDe(question: QuestionExamen, choix: Choix): ReponseExamen {
  if (choix === 'sauter') return undefined;
  const attendue = reponseAttendue(question);
  if (question.options !== undefined) {
    return choix === 'juste'
      ? question.options.indexOf(attendue)
      : question.options.findIndex((option) => option !== attendue);
  }
  return choix === 'juste' ? attendue : 'xyz';
}

/** L'énoncé d'une question, tel que l'écran l'affiche. */
function enonceAttendu(question: QuestionExamen): string {
  switch (question.genre) {
    case 'carte':
      return question.unite.question;
    case 'mot':
      return `Was bedeutet «${question.mot.mot}»?`;
    case 'schema':
      return `${question.schema.titre}: Wie heisst Nummer ${question.point + 1}?`;
    case 'jeton':
      return `Was bedeutet «${question.jeton.forme}»?`;
    case 'exercice':
      return question.exercice.invite;
    case 'feuille': {
      const { element } = question;
      switch (element.genre) {
        case 'qcm':
          return element.question.question;
        case 'vrai-faux':
          return element.affirmation.affirmation;
        case 'trous':
          return element.phrase.texte;
        case 'orthographe':
          return `Richtig schreiben: ${element.mot.fautif}`;
      }
    }
  }
}

/** Ce que l'écran montre d'une option : un vrai/faux en « Richtig » ou « Falsch » (F1-D7). */
function libelleAttendu(option: string | undefined): string | undefined {
  return option === VRAI ? t.feuille_richtig : option === FAUX ? t.feuille_falsch : option;
}

function cliquer(nom: string): void {
  fireEvent.click(screen.getByRole('button', { name: nom }));
}

/** L'avancement d'une question, en haut : c'est aussi le bouton qui ouvre la liste (U3-D5). */
function progression(): string {
  return document.querySelector('.avancement')?.textContent ?? '';
}

/** Ouvre la liste des questions depuis la question affichée. */
function versLaListe(): void {
  fireEvent.click(document.querySelector('.avancement') as HTMLButtonElement);
}

/** Les lignes de la liste des questions : leur numéro, leur énoncé, leur état et sa couleur. */
function lignesDeLaListe(): { numero: string; enonce: string; etat: string; couleur: string }[] {
  return Array.from(document.querySelectorAll('.questions-d-examen li'), (ligne) => ({
    numero: ligne.querySelector('.num')?.textContent ?? '',
    enonce: ligne.querySelector('.title')?.textContent ?? '',
    etat: ligne.querySelector('.pill')?.textContent ?? '',
    couleur: ligne.querySelector('.pill')?.className ?? '',
  }));
}

/**
 * Le compte des réponses données, lu en haut de la liste, d'où l'on revient à la question
 * affichée par sa ligne.
 */
function repondues(): string {
  const rang = /^Frage (\d+) /.exec(progression())?.[1];
  versLaListe();
  const compte = document.querySelector('.progressline')?.textContent ?? '';
  cliquer(`Frage ${rang}`);
  return compte;
}

function demarrer(): void {
  cliquer(t.examen_starten);
}

/**
 * Commence un examen et répond faux à sa première question : sans une seule réponse, il ne compterait
 * pas (lot M29).
 */
function demarrerParUneFaute(contexte: ContexteCours): void {
  const [premiere] = composee(contexte).questions;
  demarrer();
  repondre(premiere, 'fausse');
}

/** Commence un examen et le mène à sa première question à taper, dont il rend le rang. */
function versUneQuestionATaper(): number {
  const contexte = contexteDe();
  const rang = composee(contexte).questions.findIndex((q) => q.options === undefined);
  rendreDansUnCoursVivant(<Examen />, contexte);
  demarrer();
  for (let i = 0; i < rang; i++) sauter();
  return rang;
}

/** Vide le champ, quitte l'examen et le reprend : seul reste ce qui était déjà rangé. */
function quitterSansLaSaisie(reprise: () => void = () => {}): void {
  fireEvent.input(champ() as HTMLInputElement, { target: { value: '' } });
  quitter();
  reprise();
  reprendre();
}

/** Quitte l'examen ouvert par son bouton. */
function quitter(): void {
  cliquer(t.examen_verlassen);
}

/** Reprend l'examen quitté par la proposition de l'onglet. */
function reprendre(): void {
  cliquer(t.examen_weiter_beantworten);
}

/** La proposition de reprise : son titre, sa ligne, son bouton. */
function reprise(): { titre: string; ligne: string; bouton: HTMLElement | null } | null {
  const cadre = document.querySelector('.reprise-d-examen');
  if (cadre === null) return null;
  return {
    titre: cadre.querySelector('h2')?.textContent ?? '',
    ligne: cadre.querySelector('.progressline')?.textContent ?? '',
    bouton: cadre.querySelector('button'),
  };
}

/** Le « retour » du téléphone : l'entrée d'avant, sans la marque de l'étape. */
function retourDuTelephone(): void {
  history.replaceState(null, '');
  act(() => {
    window.dispatchEvent(new Event('popstate'));
  });
}

/** Ce qui prend le focus au clavier, dans l'ordre de la page : son nom, ou son texte. */
function ordreDuFocus(): string[] {
  return Array.from(
    document.querySelectorAll<HTMLElement>('button:not([disabled]), input, select, a[href]'),
    (element) => element.getAttribute('aria-label') ?? element.textContent ?? '',
  );
}

function minuteur(): HTMLElement | null {
  return document.querySelector('.timer');
}

function boutonsDOptions(): HTMLButtonElement[] {
  return Array.from(document.querySelectorAll<HTMLButtonElement>('.options button'));
}

function champ(): HTMLInputElement | null {
  return document.querySelector<HTMLInputElement>('form.typed input');
}

function saisir(texte: string): void {
  const saisie = champ() as HTMLInputElement;
  fireEvent.input(saisie, { target: { value: texte } });
  fireEvent.submit(saisie.closest('form') as HTMLFormElement);
}

function sauter(): void {
  fireEvent.click(
    screen.getByRole('button', {
      name: (nom) => nom === t.examen_ueberspringen || nom === t.examen_zur_abgabe,
    }),
  );
}

function zurueck(): void {
  cliquer(t.examen_zurueck);
}

function enonce(): string {
  return document.querySelector('.card .front')?.textContent ?? '';
}

function etiquette(): string {
  return document.querySelector('.card .kind')?.textContent ?? '';
}

/** Répond à la question affichée, comme le fait la personne. */
function repondre(question: QuestionExamen, choix: Choix): void {
  const reponse = reponseDe(question, choix);
  if (reponse === undefined) sauter();
  else if (typeof reponse === 'number') fireEvent.click(boutonsDOptions()[reponse]);
  else saisir(reponse);
}

/** Laisse passer le temps, l'écran regarde. */
function avancer(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

/** Passe toutes les questions ; l'examen attend ensuite la confirmation de la remise. */
function passer(examen: ExamenComposee, plan: Plan): void {
  examen.questions.forEach((question, rang) => {
    repondre(question, plan(question, rang));
  });
}

/** Les réponses d'un plan, telles que `corrigerExamen` les attend. */
function reponsesDuPlan(examen: ExamenComposee, plan: Plan): ReponseExamen[] {
  return examen.questions.map((question, rang) => reponseDe(question, plan(question, rang)));
}

/** Les `n` premières questions justes, les autres sautées. */
const lesPremieresJustes =
  (n: number): Plan =>
  (_, rang) =>
    rang < n ? 'juste' : 'sauter';

/**
 * Tout est sauté, jusqu'à la liste des questions : la remise est celle d'un examen vide. Un examen
 * peut avoir moins de vingt questions.
 */
function toutSauter(): void {
  for (let i = 0; i < 20 && document.querySelector('.questions-d-examen') === null; i++) sauter();
}

/** Les lignes du tableau qui suit le titre. */
function lignes(titre: string): HTMLElement[] {
  const entete = screen.getByRole('heading', { name: titre });
  const table = entete.nextElementSibling as HTMLElement;
  // Les fautes sont rangées par groupe, chacun dans sa table (U5-D1) : elles se lisent à la suite.
  const selecteur = table.classList.contains('table') ? ':scope > div' : '.table > div';
  return Array.from(table.querySelectorAll<HTMLElement>(selecteur));
}

/** Les groupes de fautes du résultat (U5-D1) : leur ligne, et s'ils sont ouverts. */
function groupesDeFautes(): { resume: string | null | undefined; ouvert: boolean }[] {
  return Array.from(document.querySelectorAll<HTMLDetailsElement>('details.groupe-de-fautes')).map(
    (groupe) => ({ resume: groupe.querySelector('summary')?.textContent, ouvert: groupe.open }),
  );
}

/** La phrase de la confirmation, sans ses boutons ; `null` quand elle n'est pas affichée. */
function confirmation(): string | null {
  const cadre = document.querySelector('.confirm');
  if (cadre === null) return null;
  return Array.from(cadre.childNodes)
    .filter((noeud) => noeud.nodeType === Node.TEXT_NODE)
    .map((noeud) => noeud.textContent)
    .join('')
    .trim();
}

/** La phrase de la confirmation quand `n` questions, plusieurs, sont sans réponse. */
function sansReponse(n: number): string {
  return formater(t.examen_ohne_antwort_n, { n });
}

function note(): string {
  return document.querySelector('.grade')?.textContent ?? '';
}

function verdict(): string {
  return document.querySelector('.pill')?.textContent ?? '';
}

/** Le contenu de la séance imposée, lu après coup dans la mémoire du contexte. */
function seanceImposee(contexte: ContexteCours): SeanceCartes | undefined {
  let lue: SeanceCartes | undefined;
  function Sonde() {
    [lue] = contexte.useEtatDOnglet<SeanceCartes | undefined>(CLE_SEANCE_IMPOSEE, () => undefined);
    return null;
  }
  rendreDansLeCours(<Sonde />, contexte).unmount();
  return lue;
}

const DEPART = { now: new Date('2026-10-17T10:00:00+02:00') };

describe('Examen', () => {
  describe('reglages', () => {
    it('reglages_puis_vingt_questions', () => {
      const contexte = contexteDeTest({ evenements: [ficheOuverteDeTest()] });
      rendreDansUnCoursVivant(<Examen />, contexte);

      expect(screen.getByRole('heading', { name: t.examen_titre })).toBeTruthy();
      expect(
        screen.getByText(
          'Gemischte Fragen aus den gewählten Kapiteln: Multiple Choice in beide Richtungen, ' +
            'Fachbegriffe eintippen und Wörter zerlegen. Die Lösungen siehst du erst am Ende. ' +
            'Note nach Schweizer Skala: 6 = beste Note, ab 4 bestanden.',
        ),
      ).toBeTruthy();
      // Un choix par chapitre du cours, tous cochés ; la taille par défaut vient du contenu.
      const chapitres = screen.getAllByRole('checkbox', { name: /^\d · / });
      expect(chapitres.map((c) => (c as HTMLInputElement).checked)).toEqual([true, true]);
      expect(screen.getByRole('checkbox', { name: '1 · Anfangskapitel' })).toBeTruthy();
      expect(screen.getByRole('checkbox', { name: '2 · Vorsilben' })).toBeTruthy();
      const taille = screen.getByRole('combobox', { name: t.examen_fragen }) as HTMLSelectElement;
      expect(taille.value).toBe('30');
      expect(Array.from(taille.options).map((o) => o.textContent)).toEqual(['20', '30', '50']);
      const chrono = screen.getByRole('checkbox', { name: 'mit Zeitlimit (45 s pro Frage)' });
      expect((chrono as HTMLInputElement).checked).toBe(true);
      const modules = screen.getByRole('checkbox', {
        name: 'auch Fragen aus: Schemata, Berichte, Grammatik, Arbeitsblätter',
      });
      expect((modules as HTMLInputElement).checked).toBe(true);
      const depart = screen.getByRole('button', { name: t.examen_starten }) as HTMLButtonElement;
      expect(depart.disabled).toBe(false);
      expect(minuteur()).toBeNull();

      // Vingt questions : le choix est gardé dans les préférences, puis l'examen les pose.
      fireEvent.change(taille, { target: { value: '20' } });
      expect(contexte.changerPreferences).toHaveBeenLastCalledWith({
        ...contexte.preferences,
        examen: { ...contexte.preferences.examen, taille: 20 },
      });
      expect(composee(contexte, { taille: 20 }).questions).toHaveLength(20);
      demarrer();

      expect(progression()).toBe('Frage 1 / 20');
      expect(minuteur()?.textContent).toBe('15:00');
      expect(screen.queryByRole('button', { name: t.examen_starten })).toBeNull();
      expect(
        (screen.getByRole('button', { name: t.examen_zurueck }) as HTMLButtonElement).disabled,
      ).toBe(true);
      // Dix-neuf fois « Überspringen », puis « Zur Abgabe » à la dernière.
      for (let i = 2; i <= 20; i++) {
        sauter();
        expect(progression()).toBe(`Frage ${i} / 20`);
      }
      expect(screen.queryByRole('button', { name: t.examen_ueberspringen })).toBeNull();
      expect(screen.getByRole('button', { name: t.examen_zur_abgabe })).toBeTruthy();
      expect(confirmation()).toBeNull();
      sauter();
      // Pas une réponse : la liste dit que l'examen ne comptera pas, au lieu de vingt fautes (M29-D2).
      expect(confirmation()).toBe(t.examen_ohne_jede_antwort);
    });

    it('chapitres_chrono_et_modules_sont_gardes_dans_les_preferences', () => {
      const contexte = contexteDeTest({ evenements: [ficheOuverteDeTest()] });
      rendreDansUnCoursVivant(<Examen />, contexte);
      const base = contexte.preferences.examen;
      const derniere = () => vi.mocked(contexte.changerPreferences).mock.lastCall?.[0].examen;

      fireEvent.click(screen.getByRole('checkbox', { name: '1 · Anfangskapitel' }));
      expect(derniere()).toEqual({ ...base, chapitres: [CHAPITRE_2], chapitresChoisis: true });
      fireEvent.click(screen.getByRole('checkbox', { name: /Zeitlimit/ }));
      expect(derniere()).toEqual({
        ...base,
        chapitres: [CHAPITRE_2],
        chapitresChoisis: true,
        chrono: false,
      });
      fireEvent.click(screen.getByRole('checkbox', { name: /Schemata/ }));
      expect(derniere()).toEqual({
        ...base,
        chapitres: [CHAPITRE_2],
        chapitresChoisis: true,
        chrono: false,
        avecModules: false,
      });
      // Le chapitre rendu reprend sa place dans l'ordre du cours.
      fireEvent.click(screen.getByRole('checkbox', { name: '1 · Anfangskapitel' }));
      expect(derniere()?.chapitres).toEqual([CHAPITRE_1, CHAPITRE_2]);
    });

    it('le_depart_est_en_tete_et_les_chapitres_dans_un_panneau_replie', () => {
      // Le nombre de chapitres choisis et le bouton de départ se voient sans descendre : les cases
      // des chapitres sont dans un panneau replié, après eux (U1, partie D).
      rendreDansUnCoursVivant(<Examen />, contexteDeTest({ evenements: [ficheOuverteDeTest()] }));
      const depart = screen.getByRole('button', { name: t.examen_starten });
      const panneau = document.querySelector('details.chapitres') as HTMLDetailsElement;
      expect(panneau.open).toBe(false);
      expect(panneau.querySelector('summary')?.textContent).toBe('Kapitel wählen (2 von 2)');
      expect(
        depart.compareDocumentPosition(panneau) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(panneau.contains(screen.getByRole('checkbox', { name: '2 · Vorsilben' }))).toBe(true);
      expect(panneau.contains(screen.getByRole('button', { name: t.examen_keine }))).toBe(true);
      fireEvent.click(screen.getByRole('checkbox', { name: '2 · Vorsilben' }));
      expect(panneau.querySelector('summary')?.textContent).toBe('Kapitel wählen (1 von 2)');
    });

    it('sans_chapitre_pas_de_depart_alle_et_keine', () => {
      const contexte = contexteDeTest({ evenements: [ficheOuverteDeTest()] });
      rendreDansUnCoursVivant(<Examen />, contexte);
      const depart = screen.getByRole('button', { name: t.examen_starten }) as HTMLButtonElement;
      const coches = () =>
        screen
          .getAllByRole('checkbox', { name: /^\d · / })
          .map((c) => (c as HTMLInputElement).checked);
      expect(depart.disabled).toBe(false);

      cliquer(t.examen_keine);

      expect(contexte.changerPreferences).toHaveBeenLastCalledWith({
        ...contexte.preferences,
        examen: { ...contexte.preferences.examen, chapitres: [], chapitresChoisis: true },
      });
      expect(coches()).toEqual([false, false]);
      expect(depart.disabled).toBe(true);
      // Un bouton désactivé ne démarre rien.
      fireEvent.click(depart);
      expect(screen.queryByText(/beantwortet/)).toBeNull();

      cliquer(t.examen_alle);

      expect(contexte.changerPreferences).toHaveBeenLastCalledWith({
        ...contexte.preferences,
        examen: {
          ...contexte.preferences.examen,
          chapitres: [CHAPITRE_1, CHAPITRE_2],
          chapitresChoisis: true,
        },
      });
      expect(coches()).toEqual([true, true]);
      expect(depart.disabled).toBe(false);
    });

    it('seuls_les_chapitres_coches_sont_poses', () => {
      const contexte = contexteDe({ examen: { chapitres: [CHAPITRE_2] } });
      rendreDansUnCoursVivant(<Examen />, contexte);
      expect(
        screen
          .getAllByRole('checkbox', { name: /^\d · / })
          .map((c) => (c as HTMLInputElement).checked),
      ).toEqual([false, true]);

      demarrer();

      const attendue = composee(contexte);
      expect(progression()).toBe(`Frage 1 / ${attendue.questions.length}`);
      // Chaque carte posée est du chapitre 2 ; il y en a, et les mots du Baukasten aussi.
      const etiquettes = attendue.questions.map(() => {
        const vue = etiquette();
        sauter();
        return vue;
      });
      const cartes = etiquettes.filter((vue) => vue.includes('Kap.'));
      expect(cartes.length).toBeGreaterThan(0);
      expect(cartes.every((vue) => vue.endsWith('Kap. 2'))).toBe(true);
    });

    describe('avec un planning (M13-D4, M13-D5)', () => {
      const SCHEMA = 'sc000001';
      // Le 17/10, l'étape du chapitre 1 est ouverte ; celle du chapitre 2 et du schéma, à venir.
      const coursPlanifie = {
        ...coursServiDeTest(),
        planning: {
          etapes: [
            { titre: 'Woche 1', seance: '2026-10-10', modules: [CHAPITRE_1] },
            { titre: 'Woche 2', seance: '2026-10-24', modules: [CHAPITRE_2, SCHEMA] },
          ],
        },
      } as CoursServi;
      const coches = () =>
        screen
          .getAllByRole('checkbox', { name: /^\d · / })
          .map((c) => (c as HTMLInputElement).checked);
      const annexes = () => screen.getByRole('checkbox', { name: /^auch Fragen aus: / });
      const libelleDesAnnexes = () => annexes().closest('label')?.textContent?.trim();

      it('au_depart_les_chapitres_des_etapes_ouvertes_et_bisher_y_revient', () => {
        const contexte = contexteDeTest({
          evenements: [ficheOuverteDeTest()],
          cours: coursPlanifie,
        });
        rendreDansUnCoursVivant(<Examen />, contexte);
        const derniere = () => vi.mocked(contexte.changerPreferences).mock.lastCall?.[0].examen;

        expect(coches()).toEqual([true, false]);
        // Les cases sont rangées par étape (U1, partie D).
        expect(
          Array.from(document.querySelectorAll('details.chapitres legend')).map(
            (l) => l.textContent,
          ),
        ).toEqual(['Woche 1', 'Woche 2']);
        expect(libelleDesAnnexes()).toBe('auch Fragen aus: Berichte, Grammatik, Arbeitsblätter');
        // Un autre réglage ne fait pas du départ un choix.
        fireEvent.click(screen.getByRole('checkbox', { name: /Zeitlimit/ }));
        expect(derniere()?.chapitresChoisis).toBe(false);

        // Un chapitre à venir : la personne prend de l'avance, le schéma revient.
        fireEvent.click(screen.getByRole('checkbox', { name: /^2 · / }));
        expect(coches()).toEqual([true, true]);
        expect(derniere()).toMatchObject({
          chapitres: [CHAPITRE_1, CHAPITRE_2],
          chapitresChoisis: true,
        });
        expect(libelleDesAnnexes()).toContain('Schemata');

        cliquer(t.examen_bisher);
        expect(coches()).toEqual([true, false]);
        expect(derniere()?.chapitresChoisis).toBe(false);
      });

      it('au_depart_ni_carte_ni_schema_d_une_etape_a_venir', () => {
        rendreDansUnCoursVivant(
          <Examen />,
          contexteDeTest({ evenements: [ficheOuverteDeTest()], cours: coursPlanifie }),
        );
        demarrer();
        const total = Number(/\/ (\d+)/.exec(progression() ?? '')?.[1]);
        expect(total).toBeGreaterThan(10);
        for (let i = 0; i < total; i++) {
          expect(etiquette()).not.toMatch(/Kap\. 2|Schema/);
          sauter();
        }
      });

      it('le_depart_suit_le_planning_un_choix_reste', () => {
        const cochesLe = (aujourdhui: string, examen: Partial<Preferences['examen']> = {}) => {
          const contexte = contexteDeTest({
            evenements: [ficheOuverteDeTest()],
            cours: coursPlanifie,
            aujourdhui,
          });
          Object.assign(contexte.preferences.examen, examen);
          const vue = rendreDansLeCours(<Examen />, contexte);
          const lues = coches();
          vue.unmount();
          return lues;
        };
        expect(cochesLe('2026-10-23')).toEqual([true, false]);
        expect(cochesLe('2026-10-24')).toEqual([true, true]);
        const choix = { chapitres: [CHAPITRE_1], chapitresChoisis: true };
        expect(cochesLe('2026-10-24', choix)).toEqual([true, false]);
      });

      it('bisher_absent_quand_tout_est_ouvert_ou_sans_planning', () => {
        const bisher = () => screen.queryByRole('button', { name: t.examen_bisher });
        const contexte = contexteDeTest({
          evenements: [ficheOuverteDeTest()],
          cours: coursPlanifie,
          aujourdhui: '2026-10-24',
        });
        rendreDansLeCours(<Examen />, contexte);
        expect(bisher()).toBeNull();
        cleanup();
        rendreDansLeCours(<Examen />, contexteDeTest({ evenements: [ficheOuverteDeTest()] }));
        expect(bisher()).toBeNull();
        expect(coches()).toEqual([true, true]);
      });
    });

    it('modules_decoches_pas_de_question_de_module', () => {
      const contexte = contexteDe({ examen: { avecModules: false } });
      const attendue = composee(contexte);
      // Sans les modules, le tirage est autre, et plus court que les 20 demandées.
      expect(attendue.questions.map(enonceAttendu)).not.toEqual(
        composee(contexte, { avecModules: true }).questions.map(enonceAttendu),
      );
      expect(attendue.questions.length).toBeLessThan(20);
      rendreDansUnCoursVivant(<Examen />, contexte);

      demarrer();

      expect(progression()).toBe(`Frage 1 / ${attendue.questions.length}`);
      for (const question of attendue.questions) {
        expect(enonce()).toBe(enonceAttendu(question));
        expect(['carte', 'mot']).toContain(question.genre);
        sauter();
      }
    });

    it('une_fiche_pas_encore_rendue_n_est_pas_proposee', () => {
      const sansSchemas = coursSans(...MODULES_ANNEXES.filter((type) => type !== 'feuille'));
      const casier = { name: /^auch Fragen aus: / };
      const fermee = rendreDansLeCours(<Examen />, contexteDeTest({ cours: sansSchemas }));
      expect(screen.queryByRole('checkbox', casier)).toBeNull();
      fermee.unmount();

      const evenements = [ficheOuverteDeTest()];
      rendreDansLeCours(<Examen />, contexteDeTest({ evenements, cours: sansSchemas }));
      expect(screen.getByRole('checkbox', casier)).toBeTruthy();
    });

    it('modules_proposes_seulement_si_le_cours_en_a', () => {
      const sans = rendreDansLeCours(
        <Examen />,
        contexteDeTest({
          evenements: [ficheOuverteDeTest()],
          cours: coursSans(...MODULES_ANNEXES),
        }),
      );
      expect(screen.queryByRole('checkbox', { name: /^auch Fragen aus: / })).toBeNull();
      // Les autres choix y sont.
      expect(screen.getByRole('checkbox', { name: /Zeitlimit/ })).toBeTruthy();
      sans.unmount();

      // Les mots de la morphologie viennent avec leurs chapitres : la case n'y change rien, elle
      // n'est pas proposée pour elle seule.
      const motsSeuls = rendreDansLeCours(
        <Examen />,
        contexteDeTest({ evenements: [ficheOuverteDeTest()], cours: coursSans(...MODULES_MELES) }),
      );
      expect(screen.queryByRole('checkbox', { name: /^auch Fragen aus: / })).toBeNull();
      motsSeuls.unmount();

      // Un seul schéma, texte annoté, module d'exercices ou feuille suffit.
      for (const garde of MODULES_MELES) {
        const autres = MODULES_ANNEXES.filter((type) => type !== garde);
        const rendu = rendreDansLeCours(
          <Examen />,
          contexteDeTest({ evenements: [ficheOuverteDeTest()], cours: coursSans(...autres) }),
        );
        // La case ne nomme que ce module.
        expect(
          screen.getByRole('checkbox', { name: `auch Fragen aus: ${LIBELLES_MELES[garde]}` }),
          garde,
        ).toBeTruthy();
        rendu.unmount();
      }
    });

    it('la_consigne_ne_parle_de_mots_que_si_le_cours_en_a', () => {
      const avec = rendreDansLeCours(
        <Examen />,
        contexteDeTest({ evenements: [ficheOuverteDeTest()] }),
      );
      expect(screen.getByText(/Fachbegriffe eintippen und Wörter zerlegen\./)).toBeTruthy();
      avec.unmount();

      rendreDansLeCours(
        <Examen />,
        contexteDeTest({ evenements: [ficheOuverteDeTest()], cours: coursSans('morphologie') }),
      );
      expect(
        screen.getByText(/in beide Richtungen und Fachbegriffe eintippen\. .* ab 4 bestanden\./),
      ).toBeTruthy();
      expect(screen.queryByText(/zerlegen/)).toBeNull();
    });

    it('cours_en_francais_case_et_consigne_en_francais', () => {
      const cours = { ...coursSans('morphologie', 'texte-annote', 'feuille'), langue: 'fr' };
      rendreDansLeCours(<Examen />, contexteDeTest({ evenements: [ficheOuverteDeTest()], cours }));
      expect(
        screen.getByRole('checkbox', { name: 'aussi des questions de : Schémas, Grammatik' }),
      ).toBeTruthy();
      expect(screen.getByText(/dans les deux sens et notions à écrire\./)).toBeTruthy();
    });

    it('sans_module_a_meler_le_choix_garde_de_les_meler_ne_change_pas_le_tirage', () => {
      // Aucun module annexe, puis la seule morphologie : la case n'est pas là, et un choix gardé
      // d'avant (ou d'un autre contenu) ne change pas le tirage.
      for (const sans of [MODULES_ANNEXES, MODULES_MELES]) {
        const contexte = contexteDe({ cours: coursSans(...sans), examen: { avecModules: true } });
        const sansModules = composee(contexte, { avecModules: false });
        // Le tirage avec modules lit un nombre de plus par question : il serait autre.
        expect(composee(contexte, { avecModules: true }).questions.map(enonceAttendu)).not.toEqual(
          sansModules.questions.map(enonceAttendu),
        );
        rendreDansUnCoursVivant(<Examen />, contexte);

        demarrer();

        expect(enonce()).toBe(enonceAttendu(sansModules.questions[0]));
        cleanup();
      }
    });

    it('tailles_duree_et_note_viennent_du_contenu', () => {
      const cours = coursAvecReglages({
        tailles: [10, 25],
        tailleParDefaut: 25,
        secondesParQuestion: 30,
        noteSuffisante: 4.5,
      });
      rendreDansLeCours(<Examen />, contexteDeTest({ evenements: [ficheOuverteDeTest()], cours }));

      const taille = screen.getByRole('combobox', { name: t.examen_fragen }) as HTMLSelectElement;
      expect(Array.from(taille.options).map((o) => o.textContent)).toEqual(['10', '25']);
      expect(taille.value).toBe('25');
      expect(screen.getByRole('checkbox', { name: 'mit Zeitlimit (30 s pro Frage)' })).toBeTruthy();
      expect(screen.getByText(/6 = beste Note, ab 4\.5 bestanden\.$/)).toBeTruthy();
    });

    it('un_choix_sans_question_ne_demarre_pas', () => {
      const servi = coursServiDeTest();
      const cours: CoursServi = {
        ...servi,
        modules: servi.modules.map((module) =>
          module.type === 'cartes' && module.id === CHAPITRE_1 ? { ...module, cartes: [] } : module,
        ),
      };
      const contexte = contexteDe({
        cours,
        examen: { chapitres: [CHAPITRE_1], avecModules: false },
      });
      rendreDansUnCoursVivant(<Examen />, contexte);
      expect(screen.queryByText(t.onglet_vide)).toBeNull();

      demarrer();

      expect(screen.getByText(t.onglet_vide)).toBeTruthy();
      expect(screen.getByRole('button', { name: t.examen_starten })).toBeTruthy();
      expect(screen.queryByText(/beantwortet/)).toBeNull();
      expect(contexte.enregistrerExamen).not.toHaveBeenCalled();
    });

    it('sans_module_examen_rien_n_est_affiche', () => {
      const { container } = rendreDansLeCours(
        <Examen />,
        contexteDeTest({ evenements: [ficheOuverteDeTest()], cours: coursSans('examen') }),
      );

      expect(container.textContent).toBe('');
    });
  });

  describe('questions', () => {
    it('chaque_genre_de_question_a_son_etiquette_et_son_enonce', () => {
      const contexte = contexteDe({ examen: { taille: 30 } });
      const typesDeCarte = contexte.cours.cours.typesDeCarte;
      const attendue = composee(contexte);
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrer();

      const genres = new Set<string>();
      for (const question of attendue.questions) {
        genres.add(question.genre);
        expect(enonce()).toBe(enonceAttendu(question));
        switch (question.genre) {
          case 'carte': {
            const { unite } = question;
            const sens =
              question.options === undefined
                ? t.examen_eintippen
                : unite.sens === 'direct'
                  ? t.sens_direct
                  : t.sens_inverse;
            expect(etiquette()).toBe(
              `${typesDeCarte[unite.type]} · ${sens} · Kap. ${unite.numero}`,
            );
            break;
          }
          case 'mot':
            expect(etiquette()).toBe('Wort zerlegen');
            break;
          case 'schema':
            expect(etiquette()).toBe('Schema');
            // Le dessin du schéma, le point demandé mis en avant.
            expect(document.querySelector('svg.sv')?.getAttribute('aria-label')).toBe(
              question.schema.titre,
            );
            expect(document.querySelectorAll('svg.sv .mk.cur')).toHaveLength(1);
            expect(document.querySelector('svg.sv .mk.cur text')?.textContent).toBe(
              String(question.point + 1),
            );
            break;
          case 'jeton':
            expect(etiquette()).toBe(`Berichte · ${question.texte.titre}`);
            break;
          case 'exercice':
            expect(etiquette()).toBe(question.famille.libelle);
            break;
          case 'feuille':
            expect(etiquette()).toBe(question.feuille.titre);
            break;
        }
        if (question.genre !== 'schema') expect(document.querySelector('svg.sv')).toBeNull();
        // À choix : une option par proposition ; à taper : un champ, pas d'option.
        if (question.options === undefined) {
          expect(champ()).toBeTruthy();
          expect(boutonsDOptions()).toHaveLength(0);
        } else {
          expect(champ()).toBeNull();
          expect(boutonsDOptions().map(texteDe)).toEqual(question.options.map(libelleAttendu));
        }
        sauter();
      }
      // Les six genres, dont une carte à taper, sont posés par ce tirage.
      expect([...genres].sort()).toEqual([
        'carte',
        'exercice',
        'feuille',
        'jeton',
        'mot',
        'schema',
      ]);
    });

    it('phrase_qui_renvoie_a_la_precedente_s_affiche_avec_elle', () => {
      // Un tirage qui ne pose que des fiches ; la phrase qui se tape en suit une à deux trous, que
      // la Prüfung ne pose jamais.
      const servi = coursAvecReglages({
        tirage: {
          schema: 0,
          texte: 0,
          exercice: 0,
          feuille: 1,
          mot: 0,
          direct: 0.45,
          aTaper: 0.72,
        },
      });
      const avant = {
        id: 'fb000031',
        texte: 'Der ___ liegt in der ___.',
        reponses: ['Teig', 'Schüssel'],
        statut: 'source' as const,
      };
      const cours: CoursServi = {
        ...servi,
        modules: servi.modules.map((m) =>
          m.type !== 'feuille'
            ? m
            : {
                ...m,
                parties: m.parties.map((partie) => ({
                  ...partie,
                  taches: partie.taches.map((tache) =>
                    tache.id === 'fa000006' && tache.genre === 'trous'
                      ? {
                          ...tache,
                          phrases: [avant, { ...tache.phrases[0], texte: 'Dort geht er ___.' }],
                        }
                      : tache,
                  ),
                })),
              },
        ),
      };
      const contexte = contexteDe({ cours, examen: { avecModules: true, chrono: false } });
      const attendue = composee(contexte);
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrer();

      const contextes = () =>
        Array.from(document.querySelectorAll('.contexte'), (p) => p.textContent);
      const CONTEXTE = 'Der Teig liegt in der Schüssel.';
      let vues = 0;
      for (const question of attendue.questions) {
        const renvoie = enonceAttendu(question) === 'Dort geht er ___.';
        if (renvoie) vues++;
        expect(contextes()).toEqual(renvoie ? [CONTEXTE] : []);
        // Une réponse au moins, sans quoi l'examen ne compte pas (lot M29).
        repondre(question, renvoie ? 'sauter' : 'fausse');
      }
      expect(vues).toBe(1);
      cliquer(t.examen_abgeben);
      // Sautée, elle est dans la liste des fautes, avec son contexte.
      expect(contextes()).toEqual([CONTEXTE]);
    });

    it('etiquette_et_vrai_faux_dans_l_epreuve', () => {
      // Un tirage qui ne pose que des fiches : les cinq éléments tirables de la feuille.
      const cours = coursAvecReglages({
        tirage: {
          schema: 0,
          texte: 0,
          exercice: 0,
          feuille: 1,
          mot: 0,
          direct: 0.45,
          aTaper: 0.72,
        },
      });
      const contexte = contexteDe({ cours, examen: { avecModules: true, chrono: false } });
      const attendue = composee(contexte);
      expect(attendue.questions.map((q) => q.genre)).toEqual(Array(5).fill('feuille'));
      rendreDansUnCoursVivant(<Examen />, contexte);
      // Les parts des autres modules sont nulles : la case ne les nomme pas.
      expect(
        screen.getByRole('checkbox', { name: 'auch Fragen aus: Arbeitsblätter' }),
      ).toBeTruthy();
      demarrer();

      // Tout est juste, sauf les vrai/faux, où l'on choisit l'autre bouton.
      const plan: Plan = (question) =>
        question.genre === 'feuille' && question.element.genre === 'vrai-faux' ? 'fausse' : 'juste';
      const affirmations: QuestionExamen[] = [];
      for (const question of attendue.questions) {
        if (question.genre !== 'feuille') throw new Error(`genre inattendu : ${question.genre}`);
        // L'étiquette est le titre de la feuille.
        expect(etiquette()).toBe('Unit 1 – Übungsblatt');
        expect(enonce()).toBe(enonceAttendu(question));
        const { genre } = question.element;
        if (genre === 'vrai-faux') {
          // Le domaine parle en codes ; l'écran dit « Richtig » et « Falsch » (F1-D7).
          expect(boutonsDOptions().map(texteDe)).toEqual(['Richtig', 'Falsch']);
          affirmations.push(question);
        }
        // Une phrase sans liste et un mot à corriger se tapent.
        expect(champ() !== null, genre).toBe(genre === 'trous' || genre === 'orthographe');
        repondre(question, plan(question, 0));
      }
      expect(affirmations).toHaveLength(2);
      cliquer(t.examen_abgeben);

      // Les fiches font une ligne, sous le nom de l'onglet.
      expect(lignes(t.examen_nach_kapitel).map((ligne) => ligne.textContent)).toEqual([
        'Arbeitsblätter3 / 5 richtig60 %',
      ]);
      // Les fautes disent « Richtig » et « Falsch », pas les codes.
      expect(
        lignes('Fehler (2)').map((ligne) =>
          Array.from(ligne.children)
            .filter((cellule) => !cellule.classList.contains('signaler'))
            .map((cellule) => cellule.textContent),
        ),
      ).toEqual(
        affirmations.map((q) => [
          enonceAttendu(q),
          libelleAttendu(reponseAttendue(q)),
          libelleAttendu(q.options?.[reponseDe(q, 'fausse') as number]),
        ]),
      );
      expect(screen.queryByText(VRAI)).toBeNull();
      expect(screen.queryByText(FAUX)).toBeNull();
      // Chaque élément reçoit sa réponse sous son propre identifiant (F1-D3).
      const correction = corrigerExamen(contexte.cours, attendue, reponsesDuPlan(attendue, plan));
      expect(correction.reponses.map((r) => r.unite).sort()).toEqual([
        'fb000007',
        'fb000008',
        'fb000009',
        'fb000011',
        'fb000012',
      ]);
      expect(contexte.enregistrerExamen).toHaveBeenCalledWith(
        expect.objectContaining({ points: 3, questions: 5 }),
        correction.reponses,
      );
    });

    it('une_question_longue_est_en_plus_petit', () => {
      const contexte = contexteDe({ examen: { taille: 30 } });
      const attendue = composee(contexte);
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrer();

      const classes = attendue.questions.map(() => {
        const vue = [enonce().length, document.querySelector('.card .front')?.className];
        sauter();
        return vue;
      });

      expect(classes.some(([longueur]) => (longueur as number) > 34)).toBe(true);
      expect(classes.some(([longueur]) => (longueur as number) <= 34)).toBe(true);
      for (const [longueur, classe] of classes) {
        expect(classe).toBe((longueur as number) > 34 ? 'front long' : 'front');
      }
    });

    it('choisir_une_option_passe_a_la_suite_et_zurueck_la_retrouve', () => {
      const contexte = contexteDe();
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrer();
      const premierEnonce = enonce();
      expect(boutonsDOptions()).toHaveLength(4);

      // Une option : la réponse est prise, la question suivante s'affiche.
      fireEvent.click(boutonsDOptions()[2]);

      expect(progression()).toBe('Frage 2 / 20');
      expect(repondues()).toBe('1 / 20 beantwortet');
      expect(enonce()).not.toBe(premierEnonce);
      zurueck();
      expect(progression()).toBe('Frage 1 / 20');
      expect(repondues()).toBe('1 / 20 beantwortet');
      expect(enonce()).toBe(premierEnonce);
      expect(boutonsDOptions().map((bouton) => bouton.className)).toEqual(['', '', 'sel', '']);

      // Une autre option remplace la réponse : elle ne compte pas deux fois.
      fireEvent.click(boutonsDOptions()[0]);
      expect(progression()).toBe('Frage 2 / 20');
      expect(repondues()).toBe('1 / 20 beantwortet');
      zurueck();
      expect(boutonsDOptions().map((bouton) => bouton.className)).toEqual(['sel', '', '', '']);
      // « Überspringen » ne répond à rien et ne défait rien.
      sauter();
      sauter();
      zurueck();
      zurueck();
      expect(progression()).toBe('Frage 1 / 20');
      expect(repondues()).toBe('1 / 20 beantwortet');
      expect(boutonsDOptions().map((bouton) => bouton.className)).toEqual(['sel', '', '', '']);
    });

    it('options_numerotees_et_touches_1_a_4', () => {
      const contexte = contexteDe();
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrer();
      expect(boutonsDOptions().map((b) => b.querySelector('.mono')?.textContent)).toEqual([
        '1',
        '2',
        '3',
        '4',
      ]);
      const premierEnonce = enonce();

      // Une touche qui ne désigne aucune option ne fait rien.
      fireEvent.keyDown(window, { key: 'a' });
      expect(enonce()).toBe(premierEnonce);

      fireEvent.keyDown(window, { key: '2' });

      expect(progression()).toBe('Frage 2 / 20');
      expect(repondues()).toBe('1 / 20 beantwortet');
      zurueck();
      expect(boutonsDOptions().map((bouton) => bouton.className)).toEqual(['', 'sel', '', '']);
    });

    it('une_touche_chiffre_sur_une_question_a_taper_ne_choisit_rien', () => {
      const contexte = contexteDe();
      const attendue = composee(contexte);
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrer();
      const rang = attendue.questions.findIndex((q) => q.options === undefined);
      for (let i = 0; i < rang; i++) sauter();
      expect(champ()).toBeTruthy();

      // Pas d'option sur une question à taper ; et taper un chiffre reste de la saisie.
      fireEvent.keyDown(window, { key: '1' });
      fireEvent.keyDown(champ() as HTMLInputElement, { key: '1' });

      expect(progression()).toBe(`Frage ${rang + 1} / 20`);
      expect(repondues()).toBe('0 / 20 beantwortet');
    });

    it('saisie_vide_reste_sans_reponse', () => {
      const contexte = contexteDe();
      const attendue = composee(contexte);
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrer();
      const rang = attendue.questions.findIndex((q) => q.options === undefined);
      for (let i = 0; i < rang; i++) sauter();
      const question = attendue.questions[rang];

      // Le champ nomme la touche du clavier du téléphone qui passe à la suite (U2-D16).
      expect(screen.getByLabelText(t.examen_antwort).getAttribute('enterkeyhint')).toBe('next');
      // Le clavier n'y corrige rien (U2-D21).
      expect(correctionDe(screen.getByLabelText(t.examen_antwort))).toBe('off');
      // L'examen n'a pas de barre de réponse (U2-D13) : son bouton reste à droite du champ.
      expect(barres()).toHaveLength(0);
      // Rien, puis des espaces : la question reste sans réponse, et l'examen continue.
      saisir('');
      expect(progression()).toBe(`Frage ${rang + 2} / 20`);
      expect(repondues()).toBe('0 / 20 beantwortet');
      zurueck();
      expect(champ()?.value).toBe('');
      saisir('   ');
      expect(progression()).toBe(`Frage ${rang + 2} / 20`);
      expect(repondues()).toBe('0 / 20 beantwortet');

      // Une vraie saisie est rognée, et se retrouve en revenant.
      zurueck();
      saisir(`  ${reponseAttendue(question)}  `);
      expect(progression()).toBe(`Frage ${rang + 2} / 20`);
      expect(repondues()).toBe('1 / 20 beantwortet');
      zurueck();
      expect(champ()?.value).toBe(reponseAttendue(question));
      // Revenir et valider un champ vidé ne défait pas la réponse (comme le prototype, H:2063).
      saisir('');
      expect(progression()).toBe(`Frage ${rang + 2} / 20`);
      expect(repondues()).toBe('1 / 20 beantwortet');
    });

    it('le_champ_d_une_autre_question_ne_reprend_pas_la_saisie_precedente', () => {
      const contexte = contexteDe({ examen: { taille: 30 } });
      // Le premier tirage où deux questions à taper se suivent.
      const rangDesDeux = ({ questions }: ExamenComposee) =>
        questions.findIndex(
          (q, i) =>
            i + 1 < questions.length &&
            q.options === undefined &&
            questions[i + 1].options === undefined,
        );
      let graine = 1;
      while (graine < 50 && rangDesDeux(composee(contexte, {}, graine)) === -1) graine++;
      contexte.hasard = hasardDeterministe(graine);
      const rang = rangDesDeux(composee(contexte, {}, graine));
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrer();
      for (let i = 0; i < rang; i++) sauter();

      saisir('Erste');

      expect(champ()?.value).toBe('');
    });

    it('une_saisie_en_cours_survit_au_chrono_et_aux_redessins', () => {
      vi.useFakeTimers(DEPART);
      const contexte = contexteDe();
      const attendue = composee(contexte);
      const fournir = () => (
        <ContexteDuCours.Provider value={contexte}>
          <Examen />
        </ContexteDuCours.Provider>
      );
      const rendu = rendreDansLeCours(<Examen />, contexte);
      demarrer();
      const rang = attendue.questions.findIndex((q) => q.options === undefined);
      for (let i = 0; i < rang; i++) sauter();

      // Quelques lettres tapées, pas encore envoyées.
      fireEvent.input(champ() as HTMLInputElement, { target: { value: 'Nie' } });
      avancer(3000);
      expect(minuteur()?.textContent).toBe('14:57');
      expect(champ()?.value).toBe('Nie');
      // L'écran se redessine (le journal a changé, les préférences aussi) : la saisie reste.
      rendu.rerender(fournir());

      expect(champ()?.value).toBe('Nie');
    });

    it('un_champ_a_taper_prend_le_focus', () => {
      const contexte = contexteDe();
      const attendue = composee(contexte);
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrer();
      const rang = attendue.questions.findIndex((q) => q.options === undefined);
      for (let i = 0; i < rang; i++) sauter();

      const saisie = champ() as HTMLInputElement;
      expect(document.activeElement).toBe(saisie);
      expect(saisie.getAttribute('aria-label')).toBe('Antwort');
      expect(saisie.getAttribute('placeholder')).toBe('Fachbegriff …');
      expect(within(saisie.closest('form') as HTMLElement).getByRole('button').textContent).toBe(
        'Weiter',
      );
    });
  });

  describe('ouvert_et_quitte', () => {
    it('commencer_ouvre_l_examen_sans_rien_autour', () => {
      const contexte = contexteDe();
      rendreDansUnCoursVivant(<Examen />, contexte);
      // Les réglages gardent l'en-tête et la barre d'onglets.
      expect(contexte.sansRienAutour).not.toHaveBeenCalled();

      demarrer();

      expect(contexte.sansRienAutour).toHaveBeenCalledTimes(1);
      expect(reprise()).toBeNull();
      expect(progression()).toBe('Frage 1 / 20');
      // Une question plus loin, l'écran ne se redit pas.
      sauter();
      expect(contexte.sansRienAutour).toHaveBeenCalledTimes(1);
    });

    it('le_haut_d_une_question_tient_quitter_l_avancement_et_le_temps_dans_cet_ordre', () => {
      vi.useFakeTimers(DEPART);
      rendreDansUnCoursVivant(<Examen />, contexteDe());
      demarrer();

      const haut = document.querySelector('.haut-d-examen') as HTMLElement;
      expect(Array.from(haut.children, (enfant) => enfant.textContent)).toEqual([
        '←',
        'Frage 1 / 20',
        '',
        '15:00',
      ]);
      expect(haut.querySelector('button')?.getAttribute('aria-label')).toBe('Prüfung verlassen');
      // Le haut de la liste : quitter, le compte des réponses, le temps.
      versLaListe();
      const hautDeLaListe = document.querySelector('.haut-d-examen') as HTMLElement;
      expect(Array.from(hautDeLaListe.children, (enfant) => enfant.textContent)).toEqual([
        '←',
        '0 / 20 beantwortet',
        '',
        '15:00',
      ]);
    });

    it('l_ordre_du_focus_d_une_question_puis_de_la_liste', () => {
      const contexte = contexteDe();
      const attendue = composee(contexte);
      const rang = attendue.questions.findIndex((question) => question.options !== undefined);
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrer();
      for (let i = 0; i < rang; i++) sauter();
      sauter();
      zurueck();

      // Quitter, l'avancement, les réponses, puis les deux boutons du bas (U3-D10).
      const question = attendue.questions[rang];
      expect(ordreDuFocus()).toEqual([
        'Prüfung verlassen',
        `Frage ${rang + 1} / 20`,
        ...boutonsDOptions().map((bouton) => bouton.textContent ?? ''),
        ...(rang === 0 ? [] : [t.examen_zurueck]),
        t.examen_ueberspringen,
      ]);
      expect(boutonsDOptions()).toHaveLength(question.options?.length ?? 0);

      // La liste : quitter, les lignes, « Abgeben ».
      versLaListe();
      expect(ordreDuFocus()).toEqual([
        'Prüfung verlassen',
        ...Array.from({ length: 20 }, (_, i) => `Frage ${i + 1}`),
        t.examen_abgeben,
      ]);
    });

    it('une_autre_question_s_ouvre_la_page_en_haut', () => {
      const defiler = vi.fn();
      vi.stubGlobal('scrollTo', defiler);
      rendreDansUnCoursVivant(<Examen />, contexteDe());
      demarrer();
      defiler.mockClear();

      // La question d'avant a pu être défilée jusqu'à son dernier bouton (U3-D8).
      sauter();
      expect(defiler.mock.calls).toEqual([[0, 0]]);
      zurueck();
      expect(defiler.mock.calls).toEqual([
        [0, 0],
        [0, 0],
      ]);
      vi.unstubAllGlobals();
    });

    it('quitter_rend_la_proposition_de_reprise_et_reprendre_la_meme_question', () => {
      vi.useFakeTimers(DEPART);
      const contexte = contexteDe();
      const attendue = composee(contexte);
      const rang = attendue.questions.findIndex((question) => question.options !== undefined);
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrer();
      for (let i = 0; i < rang; i++) sauter();
      repondre(attendue.questions[rang], 'juste');
      sauter();
      zurueck();
      zurueck();
      const defaire = vi.mocked(contexte.sansRienAutour).mock.results[0]?.value;
      expect(defaire).not.toHaveBeenCalled();

      quitter();

      // L'onglet retrouve ce qu'il a autour, et dit où en est l'examen ; son bouton a le focus.
      expect(defaire).toHaveBeenCalledTimes(1);
      expect(document.querySelector('.card')).toBeNull();
      expect(reprise()).toEqual({
        titre: 'Eine Prüfung läuft',
        ligne: `Frage ${rang + 1} / 20 · 1 / 20 beantwortet`,
        bouton: screen.getByRole('button', { name: 'Prüfung fortsetzen' }),
      });
      expect(document.activeElement).toBe(reprise()?.bouton);
      // Le temps court : le chrono est là, et rien n'est remis.
      avancer(60_000);
      expect(minuteur()?.textContent).toBe('14:00');
      expect(contexte.enregistrerExamen).not.toHaveBeenCalled();

      reprendre();

      // La même question, sa réponse choisie, sans rien autour de nouveau.
      expect(reprise()).toBeNull();
      expect(contexte.sansRienAutour).toHaveBeenCalledTimes(2);
      expect(progression()).toBe(`Frage ${rang + 1} / 20`);
      expect(enonce()).toBe(enonceAttendu(attendue.questions[rang]));
      const choisie = reponseDe(attendue.questions[rang], 'juste') as number;
      expect(boutonsDOptions().map((bouton) => bouton.getAttribute('aria-pressed'))).toEqual(
        boutonsDOptions().map((_, i) => String(i === choisie)),
      );
      expect(minuteur()?.textContent).toBe('14:00');
    });

    it('une_saisie_pas_validee_est_la_a_la_reprise', () => {
      const rang = versUneQuestionATaper();

      // Par le bouton : la saisie devient la réponse de sa question, rognée.
      fireEvent.input(champ() as HTMLInputElement, { target: { value: ' Murmelkrat  ' } });
      quitter();
      expect(reprise()?.ligne).toBe(`Frage ${rang + 1} / 20 · 1 / 20 beantwortet`);
      reprendre();
      expect(champ()?.value).toBe('Murmelkrat');

      // Par le « retour » du téléphone, de même.
      fireEvent.input(champ() as HTMLInputElement, { target: { value: 'Zwirbelnuss' } });
      retourDuTelephone();
      expect(reprise()).not.toBeNull();
      reprendre();
      expect(champ()?.value).toBe('Zwirbelnuss');
    });

    it('remonte_l_onglet_propose_la_reprise_sans_prendre_le_focus', () => {
      const contexte = contexteDe();
      const { unmount } = rendreDansUnCoursVivant(<Examen />, contexte);
      demarrer();
      sauter();
      sauter();
      unmount();

      // Un détour par un autre onglet, ou un rechargement : « ouvert » ne se garde nulle part.
      rendreDansUnCoursVivant(<Examen />, contexte);

      expect(contexte.sansRienAutour).toHaveBeenCalledTimes(1);
      expect(reprise()?.ligne).toBe('Frage 3 / 20 · 0 / 20 beantwortet');
      expect(document.activeElement).toBe(document.body);
      reprendre();
      expect(progression()).toBe('Frage 3 / 20');
    });

    it('remonte_sur_sa_liste_l_examen_propose_la_reprise_qui_rend_la_liste', () => {
      const contexte = contexteDe();
      const { unmount } = rendreDansUnCoursVivant(<Examen />, contexte);
      demarrer();
      versLaListe();
      unmount();

      rendreDansUnCoursVivant(<Examen />, contexte);

      expect(document.querySelector('.questions-d-examen')).toBeNull();
      expect(reprise()?.ligne).toBe('Frage 1 / 20 · 0 / 20 beantwortet');
      reprendre();
      expect(lignesDeLaListe()).toHaveLength(20);
    });

    it('une_echeance_passee_a_la_reprise_rend_l_examen', () => {
      vi.useFakeTimers(DEPART);
      const contexte = contexteDe();
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrerParUneFaute(contexte);
      quitter();

      avancer(15 * 60_000);

      expect(contexte.enregistrerExamen).toHaveBeenCalledTimes(1);
      expect(reprise()).toBeNull();
      expect(note()).toBe('1.0');
    });

    it('une_remise_depuis_la_reprise_n_a_pas_d_etape_a_defaire', async () => {
      vi.useFakeTimers(DEPART);
      const reculer = vi.spyOn(history, 'back').mockImplementation(() => {});
      const contexte = contexteDe();
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrerParUneFaute(contexte);
      quitter();
      // Quitter a défait l'étape. Le recul, neutralisé ici, laisse `history.state` sur elle : une
      // remise qui la déferait encore reculerait une seconde fois, hors de l'onglet.
      expect(reculer).toHaveBeenCalledTimes(1);

      await act(async () => avancer(15 * 60_000));

      expect(note()).toBe('1.0');
      expect(contexte.finDeSeance).toHaveBeenCalledTimes(1);
      expect(reculer).toHaveBeenCalledTimes(1);
    });

    it('retour_du_telephone_quitte_l_examen_comme_le_bouton', () => {
      const contexte = contexteDe();
      rendreDansUnCoursVivant(<Examen />, contexte);
      expect(history.state).toBeNull();
      demarrer();
      // Un examen ouvert est une étape de l'historique, sur la même adresse (M17-D3).
      expect(history.state).toEqual({ etape: true });
      sauter();

      retourDuTelephone();

      expect(reprise()?.ligne).toBe('Frage 2 / 20 · 0 / 20 beantwortet');
      expect(document.activeElement).toBe(reprise()?.bouton);
      expect(vi.mocked(contexte.sansRienAutour).mock.results[0]?.value).toHaveBeenCalledTimes(1);
      // La reprise remet l'étape.
      reprendre();
      expect(history.state).toEqual({ etape: true });
    });

    it('le_bouton_pour_quitter_defait_l_etape', () => {
      const reculer = vi.spyOn(history, 'back').mockImplementation(() => {});
      rendreDansUnCoursVivant(<Examen />, contexteDe());
      demarrer();

      quitter();

      expect(reculer).toHaveBeenCalledTimes(1);
    });

    it('la_remise_defait_l_etape_une_fois_apres_le_journal', async () => {
      const reculer = vi.spyOn(history, 'back').mockImplementation(() => {});
      const contexte = contexteDe();
      let recevoir: (range: boolean) => void = () => {};
      vi.mocked(contexte.enregistrerExamen).mockImplementation(
        () => new Promise<boolean>((resoudre) => (recevoir = resoudre)),
      );
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrerParUneFaute(contexte);
      versLaListe();
      cliquer(t.examen_abgeben);

      // La correction est à l'écran, le journal n'a pas encore répondu : l'étape reste.
      expect(note()).toBe('1.0');
      expect(reculer).not.toHaveBeenCalled();

      await act(async () => recevoir(true));

      expect(reculer).toHaveBeenCalledTimes(1);
      expect(contexte.finDeSeance).toHaveBeenCalledTimes(1);
      // Le recul vient avant la fin de séance, qui synchronise.
      expect(reculer.mock.invocationCallOrder[0]).toBeLessThan(
        vi.mocked(contexte.finDeSeance).mock.invocationCallOrder[0] as number,
      );
      expect(note()).toBe('1.0');
    });

    it('une_seule_question_laissee_vide_annonce_un_examen_qui_ne_comptera_pas', () => {
      const contexte = contexteDe();
      contexte.preferences = {
        ...contexte.preferences,
        examen: { ...contexte.preferences.examen, taille: 1 },
      };
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrer();
      expect(progression()).toBe('Frage 1 / 1');
      sauter();
      expect(confirmation()).toBe(t.examen_ohne_jede_antwort);
    });

    it('rendu_sans_une_reponse_l_examen_ne_compte_pas_et_l_onglet_le_dit', async () => {
      const reculer = vi.spyOn(history, 'back').mockImplementation(() => {});
      const contexte = contexteDe();
      rendreDansUnCoursVivant(<Examen />, contexte);
      expect(screen.queryByRole('status')).toBeNull();
      demarrer();
      toutSauter();

      // Deux touchers avant que l'écran ait changé : un seul recul.
      const rendre = screen.getByRole('button', { name: t.examen_abgeben });
      await act(async () => {
        rendre.click();
        rendre.click();
      });

      expect(screen.getByRole('status').textContent).toBe(t.examen_leer);
      expect(note()).toBe('');
      expect(reprise()).toBeNull();
      expect(contexte.enregistrerExamen).not.toHaveBeenCalled();
      // L'étape de l'examen ouvert est défaite, une fois.
      expect(reculer).toHaveBeenCalledTimes(1);

      // Les réglages sont là ; le suivant commence, et la phrase ne revient pas avec lui.
      demarrerParUneFaute(contexteDe());
      expect(screen.queryByRole('status')).toBeNull();
      versLaListe();
      await act(async () => cliquer(t.examen_abgeben));
      expect(contexte.enregistrerExamen).toHaveBeenCalledTimes(1);
      cliquer(t.examen_neue);
      expect(screen.queryByRole('status')).toBeNull();
    });

    it('son_temps_fini_sans_une_reponse_un_examen_quitte_ne_compte_pas', async () => {
      vi.useFakeTimers(DEPART);
      const reculer = vi.spyOn(history, 'back').mockImplementation(() => {});
      const contexte = contexteDe();
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrer();
      quitter();
      expect(reculer).toHaveBeenCalledTimes(1);

      await act(async () => avancer(15 * 60_000));

      expect(contexte.enregistrerExamen).not.toHaveBeenCalled();
      expect(reprise()).toBeNull();
      expect(screen.getByRole('status').textContent).toBe(t.examen_leer);
      expect(screen.getByRole('button', { name: t.examen_starten })).toBeTruthy();
      // Quitter avait déjà défait l'étape : un second recul sortirait de l'onglet.
      expect(reculer).toHaveBeenCalledTimes(1);
    });

    it('une_saisie_en_cours_est_une_reponse_des_espaces_non', () => {
      vi.useFakeTimers(DEPART);
      const taper = (texte: string) =>
        fireEvent.input(champ() as HTMLInputElement, { target: { value: texte } });
      versUneQuestionATaper();
      taper('   ');
      avancer(15 * 60_000);
      expect(screen.getByRole('status').textContent).toBe(t.examen_leer);
      cleanup();

      versUneQuestionATaper();
      taper('xyz');
      avancer(15 * 60_000);
      expect(note()).toBe('1.0');
    });

    it('une_remise_que_le_journal_refuse_garde_l_etape', async () => {
      const reculer = vi.spyOn(history, 'back').mockImplementation(() => {});
      const contexte = contexteDe();
      vi.mocked(contexte.enregistrerExamen).mockResolvedValue(false);
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrerParUneFaute(contexte);
      versLaListe();

      await act(async () => cliquer(t.examen_abgeben));

      expect(note()).toBe('1.0');
      expect(reculer).not.toHaveBeenCalled();
      expect(history.state).toEqual({ etape: true });
    });

    it('un_examen_quitte_reste_une_seance_retenue_sous_les_memes_cles', () => {
      const memoire = new Map<string, unknown>();
      const predicats: PredicatsDeSeance = new Map();
      const contexte = { ...contexteDe(), useEtatDOnglet: etatDOngletSur(memoire, predicats) };
      rendreDansUnCoursVivant(<Examen />, contexte);
      expect(seanceDansLaMemoire(memoire, predicats)).toBeNull();
      demarrer();
      sauter();
      expect(seanceDansLaMemoire(memoire, predicats)).toBe('retenue');

      quitter();

      // Quitté, l'examen retient encore la mise à jour de l'application (U3-D3).
      expect(seanceDansLaMemoire(memoire, predicats)).toBe('retenue');

      // Rien de plus n'est gardé : « ouvert » n'entre pas dans le passage (U3-D3).
      const garde = memoire.get(CLE_EXAMEN) as Passage;
      expect(Object.keys(garde).sort()).toEqual([
        'confirmer',
        'debut',
        'echeance',
        'examen',
        'indice',
        'reponses',
        'resultat',
      ]);
      expect(garde.indice).toBe(1);
      expect(garde.resultat).toBeNull();
    });
  });

  describe('remise', () => {
    it('l_avancement_ouvre_la_liste_des_questions', () => {
      const contexte = contexteDe();
      const attendue = composee(contexte);
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrer();
      repondre(attendue.questions[0], 'juste');
      sauter();
      // Le haut d'une question n'a plus de bouton « Abgeben » (U3-D5).
      expect(screen.queryByRole('button', { name: t.examen_abgeben })).toBeNull();

      versLaListe();

      // Une ligne par question : son numéro, son énoncé, son état. Sautée ou pas encore vue, une
      // question est « offen ».
      expect(screen.getByRole('heading', { name: 'Alle Fragen' })).toBeTruthy();
      expect(lignesDeLaListe()).toEqual(
        attendue.questions.map((question, rang) => ({
          numero: String(rang + 1),
          enonce: enonceAttendu(question),
          etat: rang === 0 ? 'beantwortet' : 'offen',
          couleur: rang === 0 ? 'pill ok' : 'pill offen',
        })),
      );
      // Le haut de la liste dit les réponses données ; la question n'est plus à l'écran.
      expect(document.querySelector('.progressline')?.textContent).toBe('1 / 20 beantwortet');
      expect(document.querySelector('.card')).toBeNull();
      // Rien n'est encore remis.
      expect(confirmation()).toBe(sansReponse(19));
      expect(contexte.enregistrerExamen).not.toHaveBeenCalled();
      expect(note()).toBe('');
    });

    it('abgeben_est_le_dernier_bouton_de_la_liste_et_rend', () => {
      const contexte = contexteDe();
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrerParUneFaute(contexte);
      sauter();
      versLaListe();

      // Le bouton pour quitter, vingt lignes, puis « Abgeben », seul bouton du cadre : plus de
      // second bouton (U3-D5).
      const boutons = screen.getAllByRole('button');
      expect(
        boutons.map((bouton) => bouton.getAttribute('aria-label') ?? bouton.textContent),
      ).toEqual([
        'Prüfung verlassen',
        ...Array.from({ length: 20 }, (_, rang) => `Frage ${rang + 1}`),
        'Abgeben',
      ]);
      const cadre = document.querySelector('.confirm') as HTMLElement;
      expect(within(cadre).getAllByRole('button')).toEqual([boutons[21]]);
      expect(screen.queryByRole('button', { name: t.examen_weiter_beantworten })).toBeNull();

      cliquer(t.examen_abgeben);
      expect(contexte.enregistrerExamen).toHaveBeenCalledTimes(1);
      expect(note()).not.toBe('');
    });

    it('la_question_qui_parait_n_ecoute_pas_d_abord_le_doigt', () => {
      const contexte = contexteDe();
      const attendue = composee(contexte);
      const rang = attendue.questions.findIndex((question) => question.options !== undefined);
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrer();
      for (let i = 0; i < rang; i++) sauter();
      // Une réponse, un retour, un saut : le second de deux touchers ne répond pas à la question
      // d'après (U3-D12).
      const gestes = [
        () => repondre(attendue.questions[rang], 'juste'),
        () => cliquer(t.examen_zurueck),
        sauter,
      ];
      for (const geste of gestes) {
        delete document.body.dataset.coursSourd;
        geste();
        expect(document.body.dataset.coursSourd).toBe('');
      }
    });

    it('toucher_une_ligne_rend_sa_question_et_sa_reponse', () => {
      const contexte = contexteDe();
      const attendue = composee(contexte);
      const rang = attendue.questions.findIndex((question) => question.options !== undefined);
      const defiler = vi.fn();
      vi.stubGlobal('scrollTo', defiler);
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrer();
      for (let i = 0; i < rang; i++) sauter();
      repondre(attendue.questions[rang], 'juste');
      sauter();
      // Ni la liste qui paraît, avec « Abgeben », ni la question n'écoutent d'abord le doigt.
      const oublierLaMarque = () => delete document.body.dataset.coursSourd;
      oublierLaMarque();
      versLaListe();
      expect(document.body.dataset.coursSourd).toBe('');
      oublierLaMarque();
      defiler.mockClear();

      cliquer(`Frage ${rang + 1}`);
      expect(document.body.dataset.coursSourd).toBe('');

      // La question de la ligne, sa réponse choisie, la page en haut ; la liste est refermée.
      expect(progression()).toBe(`Frage ${rang + 1} / 20`);
      expect(enonce()).toBe(enonceAttendu(attendue.questions[rang]));
      const choisie = reponseDe(attendue.questions[rang], 'juste') as number;
      expect(boutonsDOptions().map((bouton) => bouton.getAttribute('aria-pressed'))).toEqual(
        boutonsDOptions().map((_, i) => String(i === choisie)),
      );
      expect(document.querySelector('.questions-d-examen')).toBeNull();
      expect(defiler).toHaveBeenCalledWith(0, 0);
      vi.unstubAllGlobals();
    });

    it('la_liste_s_ouvre_par_son_haut', () => {
      const defiler = vi.fn();
      vi.stubGlobal('scrollTo', defiler);
      rendreDansUnCoursVivant(<Examen />, contexteDe());
      demarrer();
      sauter();
      defiler.mockClear();

      versLaListe();

      // La question pouvait être défilée : la liste, plus longue, se montre par son haut.
      expect(document.querySelector('.questions-d-examen')).not.toBeNull();
      expect(defiler).toHaveBeenCalledTimes(1);
      expect(defiler).toHaveBeenCalledWith(0, 0);
      vi.unstubAllGlobals();
    });

    it('une_saisie_pas_validee_est_gardee_en_ouvrant_la_liste', () => {
      const rang = versUneQuestionATaper();

      // Tapée, pas validée : ouvrir la liste la garde comme la réponse de sa question, rognée.
      fireEvent.input(champ() as HTMLInputElement, { target: { value: '  Murmelkrat ' } });
      versLaListe();

      expect(lignesDeLaListe()[rang]?.etat).toBe('beantwortet');
      expect(document.querySelector('.progressline')?.textContent).toBe('1 / 20 beantwortet');
      cliquer(`Frage ${rang + 1}`);
      expect(champ()?.value).toBe('Murmelkrat');

      // Un champ vidé, ou plein d'espaces, ne défait pas la réponse donnée (comme sa validation).
      fireEvent.input(champ() as HTMLInputElement, { target: { value: '   ' } });
      versLaListe();
      expect(lignesDeLaListe()[rang]?.etat).toBe('beantwortet');
      cliquer(`Frage ${rang + 1}`);
      expect(champ()?.value).toBe('Murmelkrat');
    });

    it('le_temps_qui_finit_pendant_que_l_on_tape_rend_la_saisie', () => {
      vi.useFakeTimers(DEPART);
      const contexte = contexteDe();
      const { questions } = composee(contexte);
      const rang = questions.findIndex((q) => q.options === undefined);
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrer();
      for (let i = 0; i < rang; i++) sauter();
      const juste = String(reponseDe(questions[rang] as (typeof questions)[number], 'juste'));
      fireEvent.input(champ() as HTMLInputElement, { target: { value: juste } });

      avancer(15 * 60_000);

      const [resultat, reponses] = vi.mocked(contexte.enregistrerExamen).mock.calls[0] ?? [];
      expect(resultat?.points).toBe(1);
      expect(reponses?.filter(({ juste: comptee }) => comptee)).toHaveLength(1);
    });

    it('une_page_qui_part_garde_la_saisie_sans_toucher_au_champ', () => {
      versUneQuestionATaper();
      const saisir = (value: string) =>
        fireEvent.input(champ() as HTMLInputElement, { target: { value } });
      const visible = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');

      // Rechargée : `pagehide`. La question reste à l'écran, avec ce qui y est tapé.
      saisir(' Murmelkrat ');
      fireEvent(window, new Event('pagehide'));
      expect(champ()?.value).toBe(' Murmelkrat ');
      quitterSansLaSaisie(() => expect(reprise()?.ligne).toContain('1 / 20 beantwortet'));

      // Cachée, d'où un téléphone peut la décharger sans autre signe ; pas quand elle reparaît.
      saisir('Murmelkrats');
      fireEvent(document, new Event('visibilitychange'));
      quitterSansLaSaisie();
      expect(champ()?.value).toBe('Murmelkrat');
      saisir('Murmelkrats');
      visible.mockReturnValue('hidden');
      fireEvent(document, new Event('visibilitychange'));
      quitterSansLaSaisie();
      expect(champ()?.value).toBe('Murmelkrats');
    });

    it('rendre_montre_la_correction_par_son_haut', () => {
      const defiler = vi.fn();
      vi.stubGlobal('scrollTo', defiler);
      const contexte = contexteDe();
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrerParUneFaute(contexte);
      versLaListe();
      defiler.mockClear();

      cliquer(t.examen_abgeben);

      // « Abgeben » est au bas d'une liste défilée : la note, elle, est en haut de sa page.
      expect(note()).toBe('1.0');
      expect(defiler).toHaveBeenCalledTimes(1);
      expect(defiler).toHaveBeenCalledWith(0, 0);
      vi.unstubAllGlobals();
    });

    it('zur_abgabe_a_la_derniere_question_ouvre_la_liste', () => {
      const contexte = contexteDe();
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrer();
      for (let i = 0; i < 19; i++) sauter();
      expect(lignesDeLaListe()).toEqual([]);

      cliquer(t.examen_zur_abgabe);

      expect(lignesDeLaListe()).toHaveLength(20);
    });

    it('une_saisie_pas_validee_est_gardee_par_zur_abgabe_et_par_zurueck', () => {
      // Un tirage dont la dernière question se tape.
      const contexte = contexteDe();
      const graine = Array.from({ length: 200 }, (_, i) => i + 1).find(
        (candidate) => composee(contexte, {}, candidate).questions[19]?.options === undefined,
      ) as number;
      contexte.hasard = hasardDeterministe(graine);
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrer();
      for (let i = 0; i < 19; i++) sauter();

      // Tapée, pas validée : « Zur Abgabe » mène à la liste, qui la compte.
      fireEvent.input(champ() as HTMLInputElement, { target: { value: ' Murmelkrat ' } });
      cliquer(t.examen_zur_abgabe);
      expect(lignesDeLaListe()[19]?.etat).toBe('beantwortet');
      cliquer('Frage 20');
      expect(champ()?.value).toBe('Murmelkrat');

      // Revenir à la question d'avant la garde de même ; la sauter, ensuite, n'en défait rien.
      fireEvent.input(champ() as HTMLInputElement, { target: { value: 'Zwirbelnuss' } });
      zurueck();
      expect(progression()).toBe('Frage 19 / 20');
      sauter();
      expect(champ()?.value).toBe('Zwirbelnuss');
    });

    it('sauter_une_question_n_y_repond_pas', () => {
      const rang = versUneQuestionATaper();
      fireEvent.input(champ() as HTMLInputElement, { target: { value: 'Murmelkrat' } });
      sauter();
      zurueck();
      expect(progression()).toBe(`Frage ${rang + 1} / 20`);
      expect(champ()?.value).toBe('');
    });

    it('un_chiffre_tape_sur_la_liste_ne_repond_a_rien', () => {
      const contexte = contexteDe();
      const attendue = composee(contexte);
      // La question affichée a des propositions : sur elle, le chiffre répondrait.
      const rang = attendue.questions.findIndex((question) => question.options !== undefined);
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrer();
      for (let i = 0; i < rang; i++) sauter();
      versLaListe();

      fireEvent.keyDown(document, { key: '1' });

      expect(lignesDeLaListe().map(({ etat }) => etat)).toEqual(
        attendue.questions.map(() => 'offen'),
      );
      expect(document.querySelector('.progressline')?.textContent).toBe('0 / 20 beantwortet');
    });

    it('la_liste_garde_le_minuteur_dont_l_echeance_rend_l_examen', () => {
      vi.useFakeTimers(DEPART);
      const contexte = contexteDe();
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrerParUneFaute(contexte);
      sauter();
      versLaListe();
      expect(minuteur()?.textContent).toBe('15:00');
      expect(contexte.enregistrerExamen).not.toHaveBeenCalled();

      avancer(15 * 60_000);

      expect(contexte.enregistrerExamen).toHaveBeenCalledTimes(1);
      expect(note()).toBe('1.0');
    });

    it('en_francais_la_liste_dit_ses_etats_et_son_titre', () => {
      const cours = { ...coursServiDeTest(), langue: 'fr' };
      const contexte = contexteDe({ cours });
      const attendue = composee(contexte);
      rendreDansUnCoursVivant(<Examen />, contexte);
      fireEvent.click(screen.getByRole('button', { name: contexte.t.examen_starten }));
      const premiere = reponseDe(attendue.questions[0], 'juste');
      if (typeof premiere === 'number') fireEvent.click(boutonsDOptions()[premiere]);
      else saisir(premiere as string);
      expect(progression()).toBe('Question 2 / 20');

      versLaListe();

      expect(screen.getByRole('heading', { name: 'Toutes les questions' })).toBeTruthy();
      expect(lignesDeLaListe().map(({ etat }) => etat)).toEqual([
        'répondue',
        ...Array.from({ length: 19 }, () => 'à faire'),
      ]);
      expect(document.querySelector('.progressline')?.textContent).toBe('répondues : 1 / 20');
      expect(screen.getByRole('button', { name: 'Question 3' })).toBeTruthy();
    });

    it('la_derniere_question_demande_la_confirmation', () => {
      const contexte = contexteDe();
      const attendue = composee(contexte);
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrer();
      passer(attendue, (_, rang) => (rang < 19 ? 'sauter' : 'juste'));

      expect(confirmation()).toBe(sansReponse(19));
      expect(contexte.enregistrerExamen).not.toHaveBeenCalled();
    });

    it('la_confirmation_compte_les_questions_sans_reponse', () => {
      // U2-D25 : le nombre, et qu'elles comptent comme fausses ; une seule, le singulier.
      const contexte = contexteDe();
      const attendue = composee(contexte);
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrer();
      passer(attendue, (_, rang) => (rang === 7 ? 'sauter' : 'juste'));

      expect(confirmation()).toBe(
        'Jetzt abgeben? 1 Frage ist ohne Antwort und zählt als falsch. Was falsch ist, kommt in «Heute» wieder.',
      );
      expect(sansReponse(19)).toBe(
        'Jetzt abgeben? 19 Fragen sind ohne Antwort und zählen als falsch. Was falsch ist, kommt in «Heute» wieder.',
      );
    });

    it('sans_question_en_attente_la_confirmation_garde_sa_phrase', () => {
      const contexte = contexteDe();
      const attendue = composee(contexte);
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrer();
      passer(attendue, () => 'fausse');

      expect(confirmation()).toBe('Jetzt abgeben? Was falsch ist, kommt in «Heute» wieder.');
    });

    it('abgeben_presse_tot_compte_aussi_les_questions_pas_encore_vues', () => {
      // La liste des réponses est courte tant que la dernière question n'est pas atteinte : le
      // compte part du nombre de questions de l'examen.
      const contexte = contexteDe();
      const attendue = composee(contexte);
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrer();
      repondre(attendue.questions[0], 'juste');
      repondre(attendue.questions[1], 'fausse');
      sauter();
      expect(progression()).toBe('Frage 4 / 20');

      versLaListe();

      expect(document.querySelector('.progressline')?.textContent).toBe('2 / 20 beantwortet');
      expect(confirmation()).toBe(sansReponse(18));
    });

    it('le_compte_suit_les_reponses_donnees_et_non_la_question_affichee', () => {
      // Huit réponses, six retours en arrière : ce qui manque ne dépend pas de la question affichée.
      const contexte = contexteDe();
      const attendue = composee(contexte);
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrer();
      for (let rang = 0; rang < 8; rang++) repondre(attendue.questions[rang], 'juste');
      for (let i = 0; i < 6; i++) zurueck();
      expect(progression()).toBe('Frage 3 / 20');

      versLaListe();
      expect(confirmation()).toBe(sansReponse(12));

      // Une réponse redonnée depuis la liste ne change pas le compte.
      cliquer('Frage 3');
      repondre(attendue.questions[2], 'fausse');
      expect(progression()).toBe('Frage 4 / 20');
      versLaListe();
      expect(confirmation()).toBe(sansReponse(12));

      // Une question de plus a sa réponse : la liste le compte.
      cliquer('Frage 4');
      for (let rang = 3; rang < 9; rang++) repondre(attendue.questions[rang], 'juste');
      expect(progression()).toBe('Frage 10 / 20');
      versLaListe();
      expect(document.querySelector('.progressline')?.textContent).toBe('9 / 20 beantwortet');
      expect(confirmation()).toBe(sansReponse(11));
    });

    it('un_examen_relu_apres_un_rechargement_compte_de_meme', () => {
      // Un passage gardé revient avec une case par question, vide ou non (`relirePassage`).
      const memoire = new Map<string, unknown>();
      const contexte = { ...contexteDe(), useEtatDOnglet: etatDOngletSur(memoire) };
      const examen = composee(contexte);
      const reponses: ReponseExamen[] = examen.questions.map(() => undefined);
      reponses[0] = reponseDe(examen.questions[0], 'juste');
      reponses[4] = reponseDe(examen.questions[4], 'fausse');
      reponses[9] = reponseDe(examen.questions[9], 'juste');
      const passage: Passage = {
        examen,
        reponses,
        indice: 10,
        debut: Date.now(),
        echeance: null,
        confirmer: true,
        resultat: null,
      };
      memoire.set(CLE_EXAMEN, passage);

      rendreDansUnCoursVivant(<Examen />, contexte);
      // L'onglet propose la reprise, avec la question et le compte que l'appareil garde (U3-D3).
      expect(reprise()?.ligne).toBe('Frage 11 / 20 · 3 / 20 beantwortet');
      reprendre();

      // Gardé sur sa liste, il y revient : ses états, son compte, sa phrase.
      expect(lignesDeLaListe().map(({ etat }) => etat)).toEqual(
        reponses.map((reponse) => (reponse === undefined ? 'offen' : 'beantwortet')),
      );
      expect(document.querySelector('.progressline')?.textContent).toBe('3 / 20 beantwortet');
      expect(confirmation()).toBe(sansReponse(17));
      // Une ligne rend sa question, pas celle où le passage en était.
      cliquer('Frage 5');
      expect(progression()).toBe('Frage 5 / 20');
    });

    it('en_francais_la_liste_compte_ce_qui_manque', () => {
      const cours = { ...coursServiDeTest(), langue: 'fr' };
      const contexte = contexteDe({ cours });
      const attendue = composee(contexte);
      rendreDansUnCoursVivant(<Examen />, contexte);
      fireEvent.click(screen.getByRole('button', { name: contexte.t.examen_starten }));
      const passerEnFrancais = (plan: Plan) =>
        attendue.questions.forEach((question, rang) => {
          const reponse = reponseDe(question, plan(question, rang));
          if (reponse === undefined) {
            fireEvent.click(
              screen.getByRole('button', {
                name: (nom) =>
                  nom === contexte.t.examen_ueberspringen || nom === contexte.t.examen_zur_abgabe,
              }),
            );
          } else if (typeof reponse === 'number') fireEvent.click(boutonsDOptions()[reponse]);
          else saisir(reponse);
        });
      passerEnFrancais((_, rang) => (rang < 2 ? 'sauter' : 'juste'));

      expect(confirmation()).toBe(
        'Rendre maintenant ? 2 questions sont sans réponse et comptent comme fausses. Ce qui est faux revient dans « Aujourd’hui ».',
      );
      expect(contexte.t.examen_ohne_antwort_1).toBe(
        'Rendre maintenant ? 1 question est sans réponse et compte comme fausse. Ce qui est faux revient dans « Aujourd’hui ».',
      );
      const cadre = document.querySelector('.confirm') as HTMLElement;
      expect(
        within(cadre)
          .getAllByRole('button')
          .map((bouton) => bouton.textContent),
      ).toEqual(['Rendre']);
    });

    it('une_faute_se_signale_sous_l_identifiant_de_sa_carte', async () => {
      const contexte = contexteDe();
      const attendue = composee(contexte);
      const ratee = attendue.questions.find(
        (q) => q.genre === 'carte' && q.unite.id !== q.unite.carte,
      );
      if (ratee?.genre !== 'carte') throw new Error('pas de carte inverse dans le tirage');
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrer();
      passer(attendue, (question) => (question === ratee ? 'fausse' : 'juste'));
      expect(document.querySelector('.signaler')).toBeNull();
      cliquer(t.examen_abgeben);

      const boutonsDeSignalement = document.querySelectorAll('.signaler button');
      expect(boutonsDeSignalement).toHaveLength(1);
      fireEvent.click(boutonsDeSignalement[0]);
      await act(async () => cliquer(t.signaler_autre));

      expect(contexte.signalements.signaler).toHaveBeenCalledExactlyOnceWith(
        ratee.unite.carte,
        'autre',
      );
    });

    it('remise_journalise_les_reponses_puis_l_examen', async () => {
      const contexte = contexteDe();
      const attendue = composee(contexte);
      const rangement = enAttente<boolean>();
      contexte.enregistrerExamen = vi.fn(() => rangement.promesse);
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrer();
      // Quinze justes, une fausse, le reste sauté.
      const plan: Plan = (_, rang) => (rang < 15 ? 'juste' : rang === 15 ? 'fausse' : 'sauter');
      passer(attendue, plan);
      const correction = corrigerExamen(contexte.cours, attendue, reponsesDuPlan(attendue, plan));
      expect(correction.points).toBe(15);

      cliquer(t.examen_abgeben);

      // Les réponses d'abord, puis l'examen : un seul appel, avec le résultat et les réponses.
      expect(contexte.enregistrerExamen).toHaveBeenCalledTimes(1);
      expect(contexte.enregistrerExamen).toHaveBeenCalledWith(
        {
          points: 15,
          questions: 20,
          note: correction.note,
          minutes: 1,
          chapitres: correction.chapitres,
        },
        correction.reponses,
      );
      expect(correction.chapitres).toBe(2);
      expect(correction.reponses.length).toBeGreaterThan(15);
      // Le résultat s'affiche sans attendre le rangement ; la synchronisation, elle, l'attend.
      expect(note()).toBe(correction.note.toFixed(1));
      expect(contexte.finDeSeance).not.toHaveBeenCalled();

      rangement.regler(true);

      await waitFor(() => expect(contexte.finDeSeance).toHaveBeenCalledTimes(1));
      const [remise] = vi.mocked(contexte.enregistrerExamen).mock.invocationCallOrder;
      const [fin] = vi.mocked(contexte.finDeSeance).mock.invocationCallOrder;
      expect(remise).toBeLessThan(fin);
    });

    it('un_rangement_refuse_n_empeche_ni_le_resultat_ni_la_synchronisation', async () => {
      const contexte = contexteDe();
      contexte.enregistrerExamen = vi.fn(async () => false);
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrerParUneFaute(contexte);
      toutSauter();

      cliquer(t.examen_abgeben);

      expect(note()).toBe('1.0');
      await waitFor(() => expect(contexte.finDeSeance).toHaveBeenCalledTimes(1));
    });

    it('une_seule_remise_par_examen', () => {
      const contexte = contexteDe();
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrerParUneFaute(contexte);
      toutSauter();

      // Deux clics avant que l'écran ait changé : le second arrive sur le même bouton, qui ne
      // sait rien de la remise du premier.
      const oui = screen.getByRole('button', { name: t.examen_abgeben });
      oui.click();
      oui.click();

      expect(contexte.enregistrerExamen).toHaveBeenCalledTimes(1);
    });

    it('le_chrono_qui_expire_pendant_la_remise_ne_remet_pas_deux_fois', async () => {
      vi.useFakeTimers(DEPART);
      const reculer = vi.spyOn(history, 'back').mockImplementation(() => {});
      const contexte = contexteDe();
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrerParUneFaute(contexte);
      toutSauter();
      avancer(14 * 60_000 + 59_000);

      // La remise part à la seconde où le temps s'écoule : le chrono tombe avant que l'écran ait
      // changé.
      screen.getByRole('button', { name: t.examen_abgeben }).click();
      vi.advanceTimersByTime(1000);
      await act(async () => {});

      // Un seul examen au journal, et un seul recul pour défaire son étape (U3-D4).
      expect(contexte.enregistrerExamen).toHaveBeenCalledTimes(1);
      expect(reculer).toHaveBeenCalledTimes(1);
    });

    it('le_chrono_qui_expire_apres_la_remise_ne_remet_pas_deux_fois', () => {
      vi.useFakeTimers(DEPART);
      const contexte = contexteDe();
      const rangement = enAttente<boolean>();
      contexte.enregistrerExamen = vi.fn(() => rangement.promesse);
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrerParUneFaute(contexte);
      toutSauter();
      avancer(14 * 60_000 + 59_000);

      // La remise est faite, le rangement n'est pas fini : le temps qui passe n'y change rien.
      cliquer(t.examen_abgeben);
      avancer(5000);

      expect(contexte.enregistrerExamen).toHaveBeenCalledTimes(1);
      expect(note()).toBe('1.0');
      expect(minuteur()).toBeNull();
    });

    it('duree_reelle_arrondie_a_la_minute', () => {
      vi.useFakeTimers(DEPART);
      const contexte = contexteDe({ examen: { chrono: false } });
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrerParUneFaute(contexte);
      toutSauter();
      // 3 min 40 s : quatre minutes.
      avancer(220_000);

      cliquer(t.examen_abgeben);

      expect(vi.mocked(contexte.enregistrerExamen).mock.lastCall?.[0].minutes).toBe(4);
      expect(screen.getByText('0 von 20 Punkten (0 %) · 4 Min.')).toBeTruthy();
    });

    it('la_pruefung_ne_montre_aucune_aide', () => {
      const contexte = contexteDe({ cours: coursAvecUneAideParCarte(coursServiDeTest()) });
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrerParUneFaute(contexte);
      expect(document.querySelector('.aide')).toBeNull();
      toutSauter();
      cliquer(t.examen_abgeben);

      expect(screen.getByText('0 von 20 Punkten (0 %) · 1 Min.')).toBeTruthy();
      expect(screen.getByRole('heading', { name: /^Fehler \(\d+\)$/ })).toBeTruthy();
      expect(document.querySelectorAll('.fautes > div').length).toBeGreaterThan(0);
      // Une carte à aide (le recto inversé de la carte Leber) est bien dans la liste :
      // l'absence de l'aide n'est pas celle des fautes.
      expect(
        Array.from(document.querySelectorAll('.fautes > div > b')).map((b) => b.textContent),
      ).toContain('Grosse Drüse im Oberbauch');
      expect(document.querySelector('.aide')).toBeNull();
      expect(screen.queryByText(t.aide_titre)).toBeNull();
      expect(screen.queryByText(/Merkhilfe/)).toBeNull();
    });

    it('la_pruefung_ne_montre_aucune_explication', () => {
      const cours = coursAvecExplications(
        coursAvecReglages({
          tirage: {
            schema: 0,
            texte: 0,
            exercice: 0,
            feuille: 1,
            mot: 0,
            direct: 0.45,
            aTaper: 0.72,
          },
        }),
      );
      const contexte = contexteDe({ cours, examen: { avecModules: true, chrono: false } });
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrerParUneFaute(contexte);
      toutSauter();
      cliquer(t.examen_abgeben);

      // La question expliquée est bien dans la liste des fautes : seule son explication manque.
      const enonces = Array.from(document.querySelectorAll('.fautes > div > b')).map(
        (b) => b.textContent,
      );
      expect(enonces).toContain('Was bedeutet hyper-?');
      expect(document.querySelector('.explication')).toBeNull();
      expect(screen.queryByText(t.explication_titre)).toBeNull();
      expect(screen.queryByText('Der Murmelkrat misst immer zu viel, also darüber.')).toBeNull();
    });

    it('remise_immediate_compte_une_minute', () => {
      const contexte = contexteDe();
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrerParUneFaute(contexte);
      toutSauter();

      cliquer(t.examen_abgeben);

      expect(vi.mocked(contexte.enregistrerExamen).mock.lastCall?.[0].minutes).toBe(1);
      expect(screen.getByText('0 von 20 Punkten (0 %) · 1 Min.')).toBeTruthy();
    });
  });

  describe('chrono', () => {
    it('chrono_ecoule_remet_l_examen', () => {
      vi.useFakeTimers(DEPART);
      const contexte = contexteDe();
      const attendue = composee(contexte);
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrer();
      // Cinq réponses justes, puis le temps passe, la confirmation affichée.
      passer(attendue, lesPremieresJustes(5));
      expect(minuteur()?.textContent).toBe('15:00');

      avancer(1000);
      expect(minuteur()?.textContent).toBe('14:59');
      avancer(14 * 60_000 + 57_000);
      expect(minuteur()?.textContent).toBe('0:02');
      avancer(1000);
      expect(minuteur()?.textContent).toBe('0:01');
      expect(contexte.enregistrerExamen).not.toHaveBeenCalled();
      expect(note()).toBe('');

      avancer(1000);

      // Le temps est écoulé : l'examen est remis tel qu'il était, sans confirmation.
      const correction = corrigerExamen(
        contexte.cours,
        attendue,
        reponsesDuPlan(attendue, lesPremieresJustes(5)),
      );
      expect(correction.points).toBe(5);
      expect(contexte.enregistrerExamen).toHaveBeenCalledTimes(1);
      expect(contexte.enregistrerExamen).toHaveBeenCalledWith(
        { points: 5, questions: 20, note: correction.note, minutes: 15, chapitres: 2 },
        correction.reponses,
      );
      expect(note()).toBe(correction.note.toFixed(1));
      expect(minuteur()).toBeNull();
      expect(screen.getByText('5 von 20 Punkten (25 %) · 15 Min.')).toBeTruthy();
    });

    it('chrono_ecoule_hors_de_la_confirmation_remet_aussi_l_examen', () => {
      vi.useFakeTimers(DEPART);
      const contexte = contexteDe();
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrerParUneFaute(contexte);
      sauter();

      avancer(15 * 60_000);

      expect(contexte.enregistrerExamen).toHaveBeenCalledTimes(1);
      expect(note()).toBe('1.0');
    });

    it('chrono_sous_soixante_secondes_en_rouge', () => {
      vi.useFakeTimers(DEPART);
      rendreDansUnCoursVivant(<Examen />, contexteDe());
      demarrer();
      expect(minuteur()?.className).toBe('timer');

      avancer(14 * 60_000);
      // Encore une minute : pas encore en rouge.
      expect(minuteur()?.textContent).toBe('1:00');
      expect(minuteur()?.className).toBe('timer');

      avancer(1000);
      expect(minuteur()?.textContent).toBe('0:59');
      expect(minuteur()?.className).toBe('timer low');
    });

    it('la_duree_suit_les_reglages_du_contenu', () => {
      // 20 questions à 10 s ne font que 3 minutes : le minimum du contenu, 5, l'emporte.
      const rapide = contexteDe({
        cours: coursAvecReglages({ secondesParQuestion: 10, minutesMinimum: 5 }),
      });
      rendreDansUnCoursVivant(<Examen />, rapide);
      demarrer();
      expect(minuteur()?.textContent).toBe('5:00');
      cleanup();

      // Et un minimum plus haut que les 15 minutes des questions l'emporte aussi.
      const long = contexteDe({ cours: coursAvecReglages({ minutesMinimum: 20 }) });
      rendreDansUnCoursVivant(<Examen />, long);
      demarrer();
      expect(minuteur()?.textContent).toBe('20:00');
    });

    it('sans_chrono_pas_de_minuteur_et_pas_de_remise_automatique', () => {
      vi.useFakeTimers(DEPART);
      const contexte = contexteDe({ examen: { chrono: false } });
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrer();

      expect(minuteur()).toBeNull();
      avancer(3 * 3600_000);

      expect(progression()).toBe('Frage 1 / 20');
      expect(contexte.enregistrerExamen).not.toHaveBeenCalled();
    });

    it('examen_en_cours_survit_au_changement_d_onglet', () => {
      vi.useFakeTimers(DEPART);
      const contexte = contexteDe();
      const attendue = composee(contexte);
      rendreDansUnCoursVivant(
        <AllerRetour>
          <Examen />
        </AllerRetour>,
        contexte,
      );
      demarrer();
      repondre(attendue.questions[0], 'juste');
      sauter();
      const enonceAvant = enonce();
      avancer(60_000);
      expect(minuteur()?.textContent).toBe('14:00');

      // Un détour par un autre onglet : l'examen n'est pas recommencé, le temps a passé.
      fireEvent.click(screen.getByTestId('ailleurs'));
      expect(minuteur()).toBeNull();
      avancer(5 * 60_000);
      fireEvent.click(screen.getByTestId('retour'));

      // Remonté, l'onglet propose la reprise ; le temps a couru (U3-D3).
      expect(reprise()?.ligne).toBe('Frage 3 / 20 · 1 / 20 beantwortet');
      expect(minuteur()?.textContent).toBe('9:00');
      reprendre();
      expect(progression()).toBe('Frage 3 / 20');
      expect(repondues()).toBe('1 / 20 beantwortet');
      expect(enonce()).toBe(enonceAvant);
      expect(minuteur()?.textContent).toBe('9:00');
      expect(contexte.enregistrerExamen).not.toHaveBeenCalled();
      // Les réponses sont gardées, et le temps continue de s'écouler.
      zurueck();
      zurueck();
      expect(boutonsDOptions().filter((bouton) => bouton.className === 'sel')).toHaveLength(1);
      avancer(1000);
      expect(minuteur()?.textContent).toBe('8:59');
    });

    it('temps_ecoule_pendant_un_detour_remet_l_examen_au_retour_avec_la_duree_accordee', async () => {
      vi.useFakeTimers(DEPART);
      const contexte = contexteDe();
      rendreDansUnCoursVivant(
        <AllerRetour>
          <Examen />
        </AllerRetour>,
        contexte,
      );
      demarrerParUneFaute(contexte);
      fireEvent.click(screen.getByTestId('ailleurs'));

      // Une heure plus tard : rien n'a été remis pendant l'absence.
      avancer(3600_000);
      expect(contexte.enregistrerExamen).not.toHaveBeenCalled();
      fireEvent.click(screen.getByTestId('retour'));

      // Au retour, le temps est écoulé : l'examen est remis, pour les 15 minutes accordées.
      expect(contexte.enregistrerExamen).toHaveBeenCalledTimes(1);
      expect(vi.mocked(contexte.enregistrerExamen).mock.lastCall?.[0].minutes).toBe(15);
      expect(note()).toBe('1.0');
      expect(minuteur()).toBeNull();
      await vi.waitFor(() => expect(contexte.finDeSeance).toHaveBeenCalledTimes(1));

      // Et il ne l'est qu'une fois, même en revenant encore.
      fireEvent.click(screen.getByTestId('ailleurs'));
      fireEvent.click(screen.getByTestId('retour'));
      expect(contexte.enregistrerExamen).toHaveBeenCalledTimes(1);
      expect(note()).toBe('1.0');
    });
  });

  describe('resultat', () => {
    it('bestanden_a_partir_de_la_note_suffisante', () => {
      // Vingt questions : 11 justes font 4.0 (bestanden), 10 font 3.5.
      const bestanden = contexteDe();
      const attendue = composee(bestanden);
      expect(
        corrigerExamen(bestanden.cours, attendue, reponsesDuPlan(attendue, lesPremieresJustes(11)))
          .note,
      ).toBe(4);
      rendreDansUnCoursVivant(<Examen />, bestanden);
      demarrer();
      passer(attendue, lesPremieresJustes(11));
      cliquer(t.examen_abgeben);

      expect(note()).toBe('4.0');
      expect(verdict()).toBe('bestanden');
      expect(document.querySelector('.pill')?.className).toBe('pill ok');
      expect(screen.getByText('11 von 20 Punkten (55 %) · 1 Min.')).toBeTruthy();
      expect(screen.getByText(t.examen_resultat)).toBeTruthy();
      cleanup();

      const knapp = contexteDe();
      rendreDansUnCoursVivant(<Examen />, knapp);
      demarrer();
      passer(attendue, lesPremieresJustes(10));
      cliquer(t.examen_abgeben);

      expect(note()).toBe('3.5');
      expect(verdict()).toBe('nicht bestanden');
      expect(document.querySelector('.pill')?.className).toBe('pill ko');
      expect(screen.getByText('10 von 20 Punkten (50 %) · 1 Min.')).toBeTruthy();
    });

    it('la_note_suffisante_vient_du_contenu', () => {
      const contexte = contexteDe({ cours: coursAvecReglages({ noteSuffisante: 4.5 }) });
      const attendue = composee(contexte);
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrer();
      passer(attendue, lesPremieresJustes(11));
      cliquer(t.examen_abgeben);

      // 4.0 suffisait avec la note de 4 ; avec 4,5 il manque un demi-point.
      expect(note()).toBe('4.0');
      expect(verdict()).toBe('nicht bestanden');
      cleanup();

      const exigeant = contexteDe({ cours: coursAvecReglages({ noteSuffisante: 3.5 }) });
      rendreDansUnCoursVivant(<Examen />, exigeant);
      demarrer();
      passer(attendue, lesPremieresJustes(10));
      cliquer(t.examen_abgeben);

      expect(note()).toBe('3.5');
      expect(verdict()).toBe('bestanden');
    });

    it('groupes_colores_selon_le_seuil_du_chapitre', () => {
      // Chapitre 1 : 3 sur 4. Chapitre 2 : 3 sur 4. Baukasten : 0 sur 2. Schemata : 2 sur 3.
      // Berichte : 0 sur 3. Grammatik : 0 sur 2. Arbeitsblätter : 1 sur 2.
      const reussites = new Map([
        [CHAPITRE_1, 3],
        [CHAPITRE_2, 3],
        ['schemas', 2],
        ['feuilles', 1],
      ]);
      const vues = new Map<string, number>();
      const plan: Plan = (question) => {
        const groupe = groupeDeQuestion(question);
        const n = vues.get(groupe) ?? 0;
        vues.set(groupe, n + 1);
        return n < (reussites.get(groupe) ?? 0) ? 'juste' : 'fausse';
      };
      const contexte = contexteDe();
      const attendue = composee(contexte);
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrer();
      passer(attendue, plan);
      cliquer(t.examen_abgeben);

      const resume = lignes(t.examen_nach_kapitel).map((ligne) => ({
        groupe: ligne.querySelector('b')?.textContent,
        compte: ligne.querySelector('span')?.textContent,
        pourcent: ligne.querySelector('em')?.textContent,
        couleur: (ligne.querySelector('em') as HTMLElement).style.color,
      }));
      // Les chapitres dans l'ordre du cours, puis les modules ; seuil du chapitre : 60 %.
      // Les fiches viennent en dernier, sous le nom de leur onglet.
      expect(resume).toEqual([
        {
          groupe: '1 · Anfangskapitel',
          compte: '3 / 4 richtig',
          pourcent: '75 %',
          couleur: 'var(--good)',
        },
        {
          groupe: '2 · Vorsilben',
          compte: '3 / 4 richtig',
          pourcent: '75 %',
          couleur: 'var(--good)',
        },
        { groupe: 'Baukasten', compte: '0 / 2 richtig', pourcent: '0 %', couleur: 'var(--bad)' },
        { groupe: 'Schemata', compte: '2 / 3 richtig', pourcent: '67 %', couleur: 'var(--good)' },
        { groupe: 'Berichte', compte: '0 / 3 richtig', pourcent: '0 %', couleur: 'var(--bad)' },
        { groupe: 'Grammatik', compte: '0 / 2 richtig', pourcent: '0 %', couleur: 'var(--bad)' },
        {
          groupe: 'Arbeitsblätter',
          compte: '1 / 2 richtig',
          pourcent: '50 %',
          couleur: 'var(--bad)',
        },
      ]);
    });

    it('le_seuil_du_chapitre_vient_du_contenu', () => {
      const couleurs: string[] = [];

      // 3 justes sur 4 au chapitre 1 : 75 %, rien de juste ailleurs.
      for (const seuilChapitre of [0.75, 0.76, 0.5]) {
        let justes = 0;
        const plan: Plan = (question) => {
          if (question.genre !== 'carte' || question.chapitre !== CHAPITRE_1) return 'fausse';
          return ++justes <= 3 ? 'juste' : 'fausse';
        };
        const contexte = contexteDe({ cours: coursAvecReglages({ seuilChapitre }) });
        rendreDansUnCoursVivant(<Examen />, contexte);
        demarrer();
        passer(composee(contexte), plan);
        cliquer(t.examen_abgeben);
        const ligne = lignes(t.examen_nach_kapitel).find(
          (chacune) => chacune.querySelector('b')?.textContent === '1 · Anfangskapitel',
        );
        expect(ligne?.querySelector('span')?.textContent).toBe('3 / 4 richtig');
        couleurs.push((ligne?.querySelector('em') as HTMLElement | undefined)?.style.color ?? '');
        cleanup();
      }

      // 75 % atteint le seuil de 0,75 (inclus) mais pas celui de 0,76.
      expect(couleurs).toEqual(['var(--good)', 'var(--bad)', 'var(--good)']);
    });

    it('fautes_avec_la_reponse_attendue_et_la_reponse_donnee', () => {
      const contexte = contexteDe();
      const attendue = composee(contexte);
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrer();
      // Tout est juste, sauf : la question 0 (une option fausse), la question 1 (sautée) et la
      // première à taper (« xyz »).
      const taper = attendue.questions.findIndex((q) => q.options === undefined);
      const plan: Plan = (_, rang) =>
        rang === 0 || rang === taper ? 'fausse' : rang === 1 ? 'sauter' : 'juste';
      passer(attendue, plan);
      cliquer(t.examen_abgeben);

      expect(screen.getByRole('heading', { name: 'Fehler (3)' })).toBeTruthy();
      expect(screen.queryByText(t.examen_keine_fehler)).toBeNull();
      const fautes = lignes('Fehler (3)').map((ligne) => [
        ligne.querySelector('b')?.textContent,
        ligne.querySelector('span')?.textContent,
        ligne.querySelector('em')?.textContent,
      ]);
      const [q0, q1, qt] = [0, 1, taper].map((rang) => attendue.questions[rang]);
      // Rangées par groupe (U5-D1) : l'ordre des groupes est gardé par un autre test, et ces trois
      // fautes se comparent sans ordre.
      const triees = (liste: unknown[]) => liste.map((ligne) => JSON.stringify(ligne)).sort();
      expect(triees(fautes)).toEqual(
        triees([
          [enonceAttendu(q0), reponseAttendue(q0), q0.options?.[reponseDe(q0, 'fausse') as number]],
          [enonceAttendu(q1), reponseAttendue(q1), '—'],
          [enonceAttendu(qt), reponseAttendue(qt), 'xyz'],
        ]),
      );
      // Les fautes ont leur mise en page, l'une sous l'autre (`.table.fautes`, `styles.css`) : une
      // réponse donnée peut être plus large que l'écran.
      expect(lignes('Fehler (3)')[0]?.parentElement?.classList.contains('fautes')).toBe(true);
    });

    it('sans_faute_le_resultat_le_dit', () => {
      const contexte = contexteDe();
      const attendue = composee(contexte);
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrer();
      passer(attendue, () => 'juste');
      cliquer(t.examen_abgeben);

      expect(note()).toBe('6.0');
      expect(screen.getByText(t.examen_keine_fehler)).toBeTruthy();
      expect(screen.queryByRole('heading', { name: /^Fehler/ })).toBeNull();
      expect(screen.getByText('20 von 20 Punkten (100 %) · 1 Min.')).toBeTruthy();
      // Rien à réviser en cartes.
      expect(screen.queryByRole('button', { name: t.examen_fehler_ueben })).toBeNull();
      expect(screen.getByRole('button', { name: t.examen_neue })).toBeTruthy();
    });

    it('fehler_als_karteikarten_ueben', () => {
      const contexte = contexteDe();
      const attendue = composee(contexte);
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrer();
      // Une carte sur deux est fausse, les autres justes ; tout schéma est faux, et n'a pas sa
      // place dans les cartes.
      const plan: Plan = (question, rang) =>
        question.genre === 'schema' || rang % 2 === 0 ? 'fausse' : 'juste';
      passer(attendue, plan);
      cliquer(t.examen_abgeben);
      const fausses = attendue.questions.flatMap((question, rang) =>
        question.genre === 'carte' && plan(question, rang) === 'fausse' ? [question.unite] : [],
      );
      const cartesJustes = attendue.questions.filter(
        (question, rang) => question.genre === 'carte' && plan(question, rang) === 'juste',
      );
      expect(fausses.length).toBeGreaterThan(0);
      expect(cartesJustes.length).toBeGreaterThan(0);
      expect(attendue.questions.some((q) => q.genre === 'schema')).toBe(true);

      cliquer(t.examen_fehler_ueben);

      // L'onglet des cartes s'ouvre sur une séance qui ne contient que ces cartes, dans l'ordre
      // de l'examen, et qui se reconnaît comme venant de l'examen.
      expect(contexte.aller).toHaveBeenCalledExactlyOnceWith('cartes');
      const imposee = seanceImposee(contexte) as SeanceCartes;
      expect(imposee.file).toEqual(fausses);
      expect(imposee).toMatchObject({ faites: 0, justes: 0, deLExamen: true });
      // Le même objet à chaque lecture : les cartes la reconnaissent à sa référence.
      expect(seanceImposee(contexte)).toBe(imposee);
    });

    it('les_deux_actions_suivent_la_note_avant_tout_tableau', () => {
      const contexte = contexteDe();
      const attendue = composee(contexte);
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrer();
      passer(attendue, () => 'fausse');
      cliquer(t.examen_abgeben);

      const apres = (avant: Element, suivant: Element) =>
        (avant.compareDocumentPosition(suivant) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
      const resultat = document.querySelector('.done') as HTMLElement;
      const tableau = screen.getByRole('heading', { name: t.examen_nach_kapitel });
      for (const nom of [t.examen_fehler_ueben, t.examen_neue]) {
        const bouton = screen.getByRole('button', { name: nom });
        expect(apres(resultat, bouton), nom).toBe(true);
        expect(apres(bouton, tableau), nom).toBe(true);
        expect(resultat.contains(bouton), nom).toBe(false);
      }
    });

    it('les_fautes_se_rangent_par_groupe_replie_dans_l_ordre_du_tableau', () => {
      const contexte = contexteDe();
      const attendue = composee(contexte);
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrer();
      passer(attendue, () => 'fausse');
      cliquer(t.examen_abgeben);

      // Tout est faux : chaque ligne du tableau a son groupe de fautes, au même rang et du même
      // nombre, et aucun n'est ouvert.
      const tableau = lignes(t.examen_nach_kapitel).map((ligne) => ({
        nom: ligne.querySelector('b')?.textContent,
        total: /\/ (\d+)/.exec(ligne.querySelector('span')?.textContent ?? '')?.[1],
      }));
      expect(tableau.length).toBeGreaterThan(1);
      expect(groupesDeFautes()).toEqual(
        tableau.map(({ nom, total }) => ({ resume: `${nom} · ${total} Fehler`, ouvert: false })),
      );
      // Chaque faute est dans le groupe de sa question, avec son signalement.
      const groupes = Array.from(document.querySelectorAll('details.groupe-de-fautes'));
      expect(groupes.map((groupe) => groupe.querySelectorAll('.fautes > div').length)).toEqual(
        tableau.map(({ total }) => Number(total)),
      );
      // Les fautes d'un groupe sont celles de ses questions, dans l'ordre de l'examen.
      const parGroupe = new Map<string, (string | undefined)[]>();
      for (const question of attendue.questions) {
        const groupe = groupeDeQuestion(question);
        parGroupe.set(groupe, [...(parGroupe.get(groupe) ?? []), enonceAttendu(question)]);
      }
      const enonces = groupes.map((groupe) =>
        Array.from(groupe.querySelectorAll('.fautes > div > b')).map((b) => b.textContent),
      );
      const rangees = (listes: unknown[]) => listes.map((liste) => JSON.stringify(liste)).sort();
      expect(rangees(enonces)).toEqual(rangees([...parGroupe.values()]));
      expect(document.querySelectorAll('.fautes > div .signaler').length).toBe(
        attendue.questions.length,
      );
    });

    it('un_groupe_sans_faute_n_a_pas_de_ligne_et_un_seul_groupe_s_ouvre', () => {
      const contexte = contexteDe();
      const attendue = composee(contexte);
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrer();
      passer(attendue, (_, rang) => (rang === 0 ? 'fausse' : 'juste'));
      cliquer(t.examen_abgeben);

      expect(lignes(t.examen_nach_kapitel).length).toBeGreaterThan(1);
      const groupes = groupesDeFautes();
      expect(groupes).toHaveLength(1);
      expect(groupes[0]?.ouvert).toBe(true);
      expect(groupes[0]?.resume).toMatch(/ · 1 Fehler$/);
    });

    it('fehler_als_karteikarten_ueben_absent_sans_carte_fausse', () => {
      const contexte = contexteDe();
      const attendue = composee(contexte);
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrer();
      // Toutes les cartes sont justes ; le reste est faux.
      passer(attendue, (question) => (question.genre === 'carte' ? 'juste' : 'fausse'));
      cliquer(t.examen_abgeben);

      expect(screen.getByRole('heading', { name: /^Fehler \(/ })).toBeTruthy();
      expect(screen.queryByRole('button', { name: t.examen_fehler_ueben })).toBeNull();
    });

    it('une_nouvelle_demande_construit_une_nouvelle_seance', () => {
      const contexte = contexteDe();
      const attendue = composee(contexte);
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrer();
      passer(attendue, () => 'fausse');
      cliquer(t.examen_abgeben);

      cliquer(t.examen_fehler_ueben);
      const premiere = seanceImposee(contexte);
      cliquer(t.examen_fehler_ueben);
      const seconde = seanceImposee(contexte);

      expect(contexte.aller).toHaveBeenCalledTimes(2);
      expect(seconde).not.toBe(premiere);
      expect(seconde).toEqual(premiere);
    });

    it('neue_pruefung_revient_aux_reglages', () => {
      const contexte = contexteDe();
      rendreDansUnCoursVivant(<Examen />, contexte);
      demarrerParUneFaute(contexte);
      toutSauter();
      cliquer(t.examen_abgeben);
      expect(note()).toBe('1.0');

      cliquer(t.examen_neue);

      expect(screen.getByRole('button', { name: t.examen_starten })).toBeTruthy();
      expect(note()).toBe('');
      // Une autre épreuve repart de zéro.
      demarrer();
      expect(progression()).toBe('Frage 1 / 20');
      expect(minuteur()?.textContent).toBe('15:00');
    });

    it('le_resultat_survit_au_changement_d_onglet', () => {
      const contexte = contexteDe();
      rendreDansUnCoursVivant(
        <AllerRetour>
          <Examen />
        </AllerRetour>,
        contexte,
      );
      demarrerParUneFaute(contexte);
      toutSauter();
      cliquer(t.examen_abgeben);

      fireEvent.click(screen.getByTestId('ailleurs'));
      fireEvent.click(screen.getByTestId('retour'));

      expect(note()).toBe('1.0');
      expect(contexte.enregistrerExamen).toHaveBeenCalledTimes(1);
    });
  });
});

describe('Examen par manuel', () => {
  /** Les cases d'un `fieldset` : leur texte et leur état. */
  function casesDe(groupe: Element): [string, boolean][] {
    return Array.from(groupe.querySelectorAll('label')).map((label) => [
      (label.textContent ?? '').trim(),
      (label.querySelector('input') as HTMLInputElement).checked,
    ]);
  }

  it('examen_sans_manuel_les_cases_sont_celles_d_aujourd_hui', () => {
    rendreDansUnCoursVivant(<Examen />, contexteDeTest({ evenements: [ficheOuverteDeTest()] }));

    expect(document.querySelector('fieldset')).toBeNull();
    // Le DOM des cases, figé tel qu'il était avant les manuels.
    expect((document.querySelector('.checks') as HTMLElement).outerHTML).toBe(
      '<div class="checks"><label class="inline"><input type="checkbox"> 1 · Anfangskapitel</label>' +
        '<label class="inline"><input type="checkbox"> 2 · Vorsilben</label></div>',
    );
  });

  it('examen_par_manuel_un_fieldset_par_division_qui_a_des_chapitres', () => {
    const contexte = contexteDeTest({
      evenements: [ficheOuverteDeTest()],
      cours: coursAvecManuels(),
    });
    rendreDansUnCoursVivant(<Examen />, contexte);

    const groupes = Array.from(document.querySelectorAll('fieldset'));
    // Alpha n'a pas de chapitre : pas de groupe ; Beta range le chapitre 1 avant le 2.
    expect(groupes.map((g) => g.querySelector('legend')?.textContent)).toEqual(['Lehrbuch Beta']);
    expect(groupes[0].querySelectorAll('.checks')).toHaveLength(1);
    expect(casesDe(groupes[0])).toEqual([
      ['1 · Vorsilben', true],
      ['2 · Anfangskapitel', true],
    ]);

    fireEvent.click(screen.getByRole('checkbox', { name: '1 · Vorsilben' }));
    expect(casesDe(groupes[0])).toEqual([
      ['1 · Vorsilben', false],
      ['2 · Anfangskapitel', true],
    ]);
    expect(contexte.changerPreferences).toHaveBeenLastCalledWith({
      ...contexte.preferences,
      examen: { ...contexte.preferences.examen, chapitres: [CHAPITRE_1], chapitresChoisis: true },
    });

    fireEvent.click(screen.getByRole('button', { name: t.examen_keine }));
    expect(casesDe(groupes[0]).map(([, coche]) => coche)).toEqual([false, false]);
    fireEvent.click(screen.getByRole('button', { name: t.examen_alle }));
    expect(casesDe(groupes[0]).map(([, coche]) => coche)).toEqual([true, true]);
  });

  it('examen_par_manuel_un_chapitre_au_manuel_inconnu_est_dans_les_uebungen', () => {
    rendreDansUnCoursVivant(
      <Examen />,
      contexteDeTest({
        evenements: [ficheOuverteDeTest()],
        cours: coursAvecChapitreAuManuelInconnu(),
      }),
    );

    const groupes = Array.from(document.querySelectorAll('fieldset'));
    expect(groupes.map((g) => g.querySelector('legend')?.textContent)).toEqual([
      'Lehrbuch Beta',
      t.division_uebungen,
    ]);
    expect(casesDe(groupes[1])).toEqual([['2 · Vorsilben', true]]);

    const coches = () => groupes.map((g) => casesDe(g).map(([, coche]) => coche));
    const avant = coches();
    expect(avant.flat().length).toBeGreaterThan(1);
    fireEvent.click(screen.getByRole('button', { name: t.examen_keine }));
    expect(
      coches()
        .flat()
        .every((coche) => !coche),
    ).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: t.examen_alle }));
    expect(coches()).toEqual(groupes.map((_, i) => avant[i].map(() => true)));
  });

  it('examen_par_manuel_les_cartes_et_le_resultat_disent_le_numero_dans_le_manuel', () => {
    const contexte = contexteDe({ cours: coursAvecManuels() });
    const attendue = composee(contexte);
    const rang = attendue.questions.findIndex(
      (question) => question.genre === 'carte' && question.unite.module === CHAPITRE_2,
    );
    expect(rang).toBeGreaterThanOrEqual(0);
    rendreDansUnCoursVivant(<Examen />, contexte);
    demarrer();
    for (let i = 0; i < rang; i++) sauter();

    // `CHAPITRE_2` est le chapitre 1 de son manuel, et son `numero` est 2.
    expect(etiquette()).toMatch(/ · Kap\. 1$/);
    repondre(attendue.questions[rang], 'fausse');
    for (let i = rang + 1; i < attendue.questions.length; i++) sauter();
    cliquer(t.examen_abgeben);

    const groupes = lignes(t.examen_nach_kapitel).map(
      (ligne) => ligne.querySelector('b')?.textContent,
    );
    expect(groupes.slice(0, 2)).toEqual([
      '2 · Anfangskapitel · Lehrbuch Beta',
      '1 · Vorsilben · Lehrbuch Beta',
    ]);
  });
});
