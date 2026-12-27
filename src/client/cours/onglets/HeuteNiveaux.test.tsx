// @vitest-environment happy-dom
/*
 * La carte qui grandit dans « Heute » (lot N3) : la question du cran, les points à cocher, la sortie
 * d'une question manquée, la descente et l'écran de fin. Le cran lui-même est éprouvé au domaine
 * (`niveaux.test.ts`).
 */
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/preact';
import { afterEach, expect, it } from 'vitest';
import type { QuestionDeCarte } from '../../../domaine/contenu/modele.js';
import { coursServiDeTest } from '../../../domaine/cours/cours.fixture.js';
import type { CoursServi } from '../../../domaine/cours/servi.js';
import type { Evenement } from '../../../domaine/journal/evenement.js';
import type { NiveauHaut } from '../../../domaine/niveaux.js';
import { boutonsDeLaBarre } from '../barre-de-reponse.fixture.js';
import {
  contexteDeTest,
  rendreDansUnCoursNavigable,
  reponseDeTest,
} from '../contexte-cours.fixture.js';
import { useCours } from '../contexte-cours.js';
import { heuteEnCours } from '../seances-en-cours.js';
import { formater, TEXTES_COURS } from '../textes-cours.js';
import { type EtatDeHeute, Heute } from './Heute.js';
import { cliquer, descriptionDe, progression, touche } from './onglets.fixture.js';

afterEach(cleanup);

const t = TEXTES_COURS.de;
const HERZ = 'c1000001';
const LEBER = 'c1000002';
const NIERE = 'c1000003';

const CAS: QuestionDeCarte = {
  id: 'qherz001',
  niveau: 'discerner',
  question: 'Ein Muskel ohne Pause: welcher?',
  reponse: 'Das Herz, es schlägt immer',
  aide: 'Denk an den Schlaf.',
};
const POURQUOI: QuestionDeCarte = {
  id: 'qherz002',
  niveau: 'expliquer',
  question: 'Warum hat es Klappen?',
  points: ['Das Blut fliesst in eine Richtung', 'Es staut sich nicht', 'Der Druck bleibt'],
  emploie: [NIERE],
};

/** Le cours de test, dont « Herz » porte ces questions et emploie « Leber ». */
function coursAQuestions(questions: QuestionDeCarte[] = [CAS, POURQUOI]): CoursServi {
  const servi = coursServiDeTest();
  return {
    ...servi,
    modules: servi.modules.map((module) =>
      module.type === 'cartes'
        ? {
            ...module,
            cartes: module.cartes.map((carte) =>
              carte.id === HERZ ? { ...carte, emploie: [LEBER], questions } : carte,
            ),
          }
        : module,
    ),
  };
}

let numero = 0;
function reponse(unite: string, jour: string, niveau?: NiveauHaut, juste = true): Evenement {
  numero += 1;
  const donnee = reponseDeTest(numero, unite, juste, jour);
  return niveau === undefined
    ? donnee
    : { ...donnee, type: 'reponse', resultat: { juste, niveau } };
}
/** Une définition sue à chaque échéance de Leitner : solide le 27, elle monte à « discerner ». */
const solide = (unite: string) =>
  ['2026-08-20', '2026-08-21', '2026-08-23', '2026-08-27'].map((jour) => reponse(unite, jour));
const auCas = () => solide(HERZ);
const auPourquoi = () => [...solide(HERZ), reponse(HERZ, '2026-09-04', 'discerner')];

/** Un autre onglet, où la définition de « Herz » est manquée. */
function Ailleurs() {
  const { enregistrer } = useCours();
  return (
    <button type="button" onClick={() => void enregistrer(HERZ, false, 'choix')}>
      manquer
    </button>
  );
}

function poser(evenements: Evenement[], questions?: QuestionDeCarte[]) {
  const memoire = new Map<string, unknown>();
  const contexte = contexteDeTest({ cours: coursAQuestions(questions), evenements, memoire });
  // Aucune carte neuve : la file ne porte que ce qui est dû.
  contexte.cours.cours.leitner = { ...contexte.cours.cours.leitner, nouvellesParSeance: 0 };
  const rendu = rendreDansUnCoursNavigable(
    { heute: () => <Heute />, apercu: () => <Ailleurs /> },
    'heute',
    contexte,
  );
  return { contexte, ...rendu, etat: () => memoire.get('heute') as EtatDeHeute };
}

const enonce = () => document.querySelector('.card .front')?.textContent ?? '';
const etiquette = () => document.querySelector('.card .kind')?.textContent ?? '';
const compte = () => document.querySelector('.compte')?.textContent ?? '';
const point = (texte: string) => screen.getByRole('checkbox', { name: texte });
const [P1, P2, P3] = (POURQUOI as { points: string[] }).points as [string, string, string];
const dit = (n: number, su: boolean) =>
  formater(su ? t.niveau_compte_su : t.niveau_compte_pas_su, { n, total: 3 });

it('une_notion_solide_pose_un_cas_et_note_son_niveau', () => {
  const { contexte } = poser(auCas());
  expect(enonce()).toBe(CAS.question);
  expect(etiquette()).toContain(t.niveau_discerner);
  cliquer(t.cartes_retourner);
  expect(screen.getAllByText('Das Herz, es schlägt immer', { exact: false })).not.toHaveLength(0);
  expect(screen.getByText('Denk an den Schlaf.')).toBeTruthy();
  touche('2');
  expect(contexte.enregistrer).toHaveBeenCalledExactlyOnceWith(
    HERZ,
    true,
    'retournee',
    'discerner',
  );
  expect(screen.getByText(t.niveau_montee_1)).toBeTruthy();
});

it('une_notion_pas_encore_solide_pose_sa_definition_et_le_dit', () => {
  const { contexte } = poser([reponse(HERZ, '2026-10-10'), reponse(LEBER, '2026-10-10')]);
  const vues: Record<string, string> = {};
  for (let rang = 0; rang < 2; rang++) {
    vues[enonce()] = etiquette();
    cliquer(t.cartes_retourner);
    cliquer(t.cartes_su);
  }
  expect(Object.keys(vues).sort()).toEqual(['Herz', 'Leber']);
  expect(vues.Herz).toContain(t.niveau_retenir);
  // Une carte sans question garde son étiquette d'avant.
  expect(vues.Leber).toContain(t.sens_direct);
  expect(contexte.enregistrer).toHaveBeenCalledWith(HERZ, true, 'retournee');
  expect(screen.queryByText(t.niveau_montee_1)).toBeNull();
});

it('les_points_se_cochent_le_verdict_suit_et_un_seul_bouton_range', () => {
  const { contexte } = poser(auPourquoi());
  expect(enonce()).toBe(POURQUOI.question);
  expect(etiquette()).toContain(t.niveau_expliquer);
  // Rien ne juge avant les points : ni touche, ni bouton.
  touche('2');
  cliquer(t.cartes_retourner);
  expect(boutonsDeLaBarre()).toEqual([t.niveau_continuer]);
  expect(screen.getByRole('group', { name: t.niveau_points })).toBeTruthy();
  expect(document.activeElement).toBe(point(P1));
  expect(compte()).toBe(dit(0, false));

  fireEvent.click(point(P1));
  expect(compte()).toBe(dit(1, false));
  fireEvent.click(point(P3));
  expect(compte()).toBe(dit(2, true));
  fireEvent.click(point(P1));
  expect(compte()).toBe(dit(1, false));
  fireEvent.click(point(P2));
  expect(screen.getByRole('status', { name: '' }).textContent).toBe(dit(2, true));
  const continuer = screen.getByRole('button', { name: t.niveau_continuer });
  expect(descriptionDe(continuer)).toBe(dit(2, true));
  expect(contexte.enregistrer).not.toHaveBeenCalled();

  fireEvent.click(continuer);
  expect(contexte.enregistrer).toHaveBeenCalledExactlyOnceWith(HERZ, true, 'montree', 'expliquer');
});

it('une_question_haute_manquee_sort_descend_vers_ses_notions_et_se_relit_a_la_fin', async () => {
  const { contexte, etat } = poser(auPourquoi());
  cliquer(t.cartes_retourner);
  fireEvent.click(point(P2));
  cliquer(t.niveau_continuer);
  expect(contexte.enregistrer).toHaveBeenLastCalledWith(HERZ, false, 'montree', 'expliquer');
  // La file ne la repose pas, et la halte montre ce qui a été demandé.
  expect(etat().seance.file).toEqual([]);
  const halte = document.querySelector('.card.halte') as HTMLElement;
  expect(halte.textContent).toContain(POURQUOI.question);
  expect(
    within(halte)
      .getAllByRole('listitem')
      .map((li) => li.textContent),
  ).toEqual([P1, P2, P3]);
  const notions = screen.getByRole('list', { name: t.descente_titre });
  expect(
    within(notions)
      .getAllByRole('button')
      .map((b) => b.textContent),
  ).toEqual(['Niere']);

  // En bas, le retour nomme la carte par son terme, et non par sa question.
  cliquer('Niere');
  expect(
    screen.getByRole('button', { name: formater(t.descente_zurueck, { carte: 'Herz' }) }),
  ).toBeTruthy();
  cliquer(t.cartes_retourner);
  cliquer(t.cartes_su);
  cliquer(t.descente_weiter);

  // Redescendue d'un cran, elle attend demain : rien ne reste pour aujourd'hui.
  await waitFor(() => expect(screen.getByRole('heading', { name: t.heute_fin })).toBeTruthy());
  const manques = screen.getByRole('heading', { name: t.heute_manques }).nextElementSibling;
  expect(manques?.textContent).toContain(POURQUOI.question);
  expect(manques?.textContent).toContain(P1);
  expect(screen.queryByText(t.niveau_montee_1)).toBeNull();
  expect(screen.getByText(t.heute_fertig)).toBeTruthy();
});

it('un_cas_manque_propose_les_notions_de_la_carte_a_defaut_des_siennes', () => {
  poser(auCas());
  cliquer(t.cartes_retourner);
  cliquer(t.cartes_pas_su);
  expect(document.querySelector('.card.halte')?.textContent).toContain('es schlägt immer');
  const notions = screen.getByRole('list', { name: t.descente_titre });
  expect(
    within(notions)
      .getAllByRole('button')
      .map((b) => b.textContent),
  ).toEqual(['Leber']);
});

it('une_definition_manquee_en_descendant_remplace_la_question_haute', () => {
  // En descendant : « Leber » est manquée d'abord, sa notion « Herz » l'est ensuite.
  const servi = coursAQuestions();
  const cours: CoursServi = {
    ...servi,
    modules: servi.modules.map((module) =>
      module.type === 'cartes'
        ? {
            ...module,
            cartes: module.cartes.map((carte) =>
              carte.id === LEBER ? { ...carte, emploie: [HERZ] } : { ...carte, emploie: undefined },
            ),
          }
        : module,
    ),
  };
  const contexte = contexteDeTest({
    cours,
    evenements: [reponse(LEBER, '2026-08-01'), ...auCas()],
  });
  contexte.cours.cours.leitner = { ...contexte.cours.cours.leitner, nouvellesParSeance: 0 };
  contexte.hasard = () => 0.99;
  rendreDansUnCoursNavigable({ heute: () => <Heute /> }, 'heute', contexte);
  expect(enonce()).toBe('Leber');
  cliquer(t.cartes_retourner);
  cliquer(t.cartes_pas_su);
  cliquer('Herz');
  // Une notion s'y révise par sa définition, sans niveau.
  expect(enonce()).toBe('Herz');
  cliquer(t.cartes_retourner);
  cliquer(t.cartes_pas_su);
  expect(contexte.enregistrer).toHaveBeenLastCalledWith(HERZ, false, 'retournee');
  cliquer(t.descente_weiter);
  expect(enonce()).toBe('Herz');
  expect(etiquette()).toContain(t.niveau_retenir);
});

it('des_points_montres_sont_un_geste_et_l_arret_ne_les_range_pas', () => {
  const { contexte, etat, aller } = poser(auPourquoi());
  expect(heuteEnCours(etat())).toBe(false);
  cliquer(t.cartes_retourner);
  expect(heuteEnCours(etat())).toBe(true);
  fireEvent.click(point(P1));
  // Un détour par un autre onglet retrouve la question et ses points.
  aller('apercu');
  aller('heute');
  expect((point(P1) as HTMLInputElement).checked).toBe(true);
  expect((point(P2) as HTMLInputElement).checked).toBe(false);
  act(() => cliquer(t.heute_arreter));
  expect(contexte.enregistrer).not.toHaveBeenCalled();
  expect(progression()).toBe('');
  expect(screen.getByText(t.heute_laisses_1, { exact: false })).toBeTruthy();
});

it('une_definition_manquee_dans_un_autre_onglet_change_la_question_sauf_apres_un_geste', () => {
  const manquerAilleurs = (aller: ReturnType<typeof poser>['aller']) => {
    aller('apercu');
    cliquer('manquer');
    aller('heute');
  };
  const avant = poser(auPourquoi());
  expect(enonce()).toBe(POURQUOI.question);
  manquerAilleurs(avant.aller);
  expect(enonce()).toBe('Herz');
  cleanup();

  // Les points sont montrés : la réponse est lue, la question reste jusqu'à son verdict.
  const apres = poser(auPourquoi());
  cliquer(t.cartes_retourner);
  manquerAilleurs(apres.aller);
  expect(enonce()).toBe(POURQUOI.question);
  expect(point(P1)).toBeTruthy();
});

it('le_signalement_vise_la_question_posee', () => {
  const { contexte } = poser(auCas());
  cliquer(t.cartes_retourner);
  cliquer(t.signaler);
  cliquer(t.signaler_faute_de_frappe);
  expect(contexte.signalements.signaler).toHaveBeenCalledWith(CAS.id, 'faute_de_frappe');
});
