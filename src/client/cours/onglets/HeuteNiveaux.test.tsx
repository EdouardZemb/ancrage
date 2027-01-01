// @vitest-environment happy-dom
/*
 * La carte qui grandit dans « Heute » (lot N3) : la question du cran, les points à cocher, la sortie
 * d'une question manquée, la descente et l'écran de fin. Le cran lui-même est éprouvé au domaine
 * (`niveaux.test.ts`).
 */
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/preact';
import { afterEach, expect, it } from 'vitest';
import type { UniteDeCarte } from '../../../domaine/cartes/unites.js';
import type { QuestionDeCarte } from '../../../domaine/contenu/modele.js';
import { coursServiDeTest } from '../../../domaine/cours/cours.fixture.js';
import type { CoursServi } from '../../../domaine/cours/servi.js';
import type { Evenement } from '../../../domaine/journal/evenement.js';
import type { NiveauHaut } from '../../../domaine/niveaux.js';
import { boutonsDeLaBarre } from '../barre-de-reponse.fixture.js';
import {
  contexteDeTest,
  rendreDansLeCours,
  rendreDansUnCoursNavigable,
  reponseDeTest,
} from '../contexte-cours.fixture.js';
import { useCours } from '../contexte-cours.js';
import { ETAT_DE_CARTE_NEUF } from '../questions/QuestionCarte.js';
import { QuestionHaute, uniteDeLaQuestion } from '../questions/QuestionHaute.js';
import { heuteEnCours } from '../seances-en-cours.js';
import { formater, TEXTES_COURS } from '../textes-cours.js';
import { Cartes } from './Cartes.js';
import { type EtatDeHeute, Heute } from './Heute.js';
import { cliquer, descriptionDe, progression, touche } from './onglets.fixture.js';
import { Quiz } from './Quiz.js';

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

/** Un autre onglet, où l'on répond à la définition de « Herz » ou de « Leber ». */
function Ailleurs() {
  const { enregistrer } = useCours();
  const bouton = (nom: string, unite: string, juste: boolean) => (
    <button type="button" onClick={() => void enregistrer(unite, juste, 'choix')}>
      {nom}
    </button>
  );
  return (
    <>
      {bouton('manquer Herz', HERZ, false)}
      {bouton('savoir Herz', HERZ, true)}
      {bouton('savoir Leber', LEBER, true)}
    </>
  );
}
/** Un détour par cet autre onglet, le temps d'un geste. */
function ailleurs(aller: (onglet: 'heute' | 'apercu') => void, geste: string): void {
  aller('apercu');
  cliquer(geste);
  aller('heute');
}

function poser(
  evenements: Evenement[],
  options: { cours?: CoursServi; hasard?: () => number } = {},
) {
  const memoire = new Map<string, unknown>();
  const { cours = coursAQuestions(), hasard } = options;
  const contexte = contexteDeTest({ cours, evenements, memoire });
  if (hasard !== undefined) contexte.hasard = hasard;
  // Aucune carte neuve : la file ne porte que ce qui est dû.
  contexte.cours.cours.leitner = { ...contexte.cours.cours.leitner, nouvellesParSeance: 0 };
  const rendu = rendreDansUnCoursNavigable(
    { heute: () => <Heute />, apercu: () => <Ailleurs /> },
    'heute',
    contexte,
  );
  return { contexte, memoire, ...rendu, etat: () => memoire.get('heute') as EtatDeHeute };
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

it('les_cartes_et_le_quiz_demandent_la_definition_d_une_notion_montee', () => {
  for (const [onglet, Onglet] of [
    ['karten', Cartes],
    ['quiz', Quiz],
  ] as const) {
    const vues = new Set<string>();
    for (let tirage = 0; tirage < 20; tirage++) {
      const contexte = contexteDeTest({ cours: coursAQuestions(), evenements: auPourquoi() });
      contexte.hasard = () => tirage / 20;
      const { unmount } = rendreDansLeCours(<Onglet />, contexte);
      vues.add(enonce());
      unmount();
    }
    expect(vues, onglet).toContain('Herz');
    expect(vues, onglet).not.toContain(CAS.question);
    expect(vues, onglet).not.toContain(POURQUOI.question);
  }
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

/** Le cours où c'est « Leber » qui emploie « Herz », et un hasard qui la pose en premier. */
function versHerz() {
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
  return { cours, hasard: () => 0.99 };
}

it('une_definition_manquee_en_descendant_remplace_la_question_haute', () => {
  const { contexte } = poser([reponse(LEBER, '2026-08-01'), ...auCas()], versHerz());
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

it('une_notion_sue_en_descendant_sort_de_la_file_sans_monter', () => {
  const { contexte, etat } = poser([reponse(LEBER, '2026-08-01'), ...auCas()], versHerz());
  cliquer(t.cartes_retourner);
  cliquer(t.cartes_pas_su);
  cliquer('Herz');
  cliquer(t.cartes_retourner);
  cliquer(t.cartes_su);
  expect(contexte.enregistrer).toHaveBeenLastCalledWith(HERZ, true, 'retournee');
  cliquer(t.descente_weiter);
  expect(etat().seance.file.map(({ id }) => id)).toEqual([LEBER]);
  cliquer(t.cartes_retourner);
  cliquer(t.cartes_su);
  expect(screen.getByRole('heading', { name: t.heute_fin })).toBeTruthy();
  expect(screen.queryByText(t.niveau_montee_1)).toBeNull();
});

it('une_notion_hors_de_la_file_qui_monte_en_descendant_se_compte_a_la_fin', () => {
  // « Herz » est sur le point d'être solide, et la file composée ne la porte pas.
  const { contexte, memoire, etat, aller } = poser(
    [reponse(LEBER, '2026-08-01'), ...solide(HERZ).slice(0, 3)],
    versHerz(),
  );
  const { crans, seance, ...reste } = etat();
  expect(crans).toEqual({ [HERZ]: 'retenir' });
  aller('apercu');
  memoire.set('heute', {
    ...reste,
    seance: { ...seance, file: seance.file.filter(({ id }) => id !== HERZ), faites: 1 },
  } satisfies EtatDeHeute);
  aller('heute');
  cliquer(t.cartes_retourner);
  cliquer(t.cartes_pas_su);
  cliquer('Herz');
  cliquer(t.cartes_retourner);
  cliquer(t.cartes_su);
  expect(contexte.enregistrer).toHaveBeenLastCalledWith(HERZ, true, 'retournee');
  cliquer(t.descente_weiter);
  cliquer(t.cartes_retourner);
  cliquer(t.cartes_su);
  expect(screen.getByText(t.niveau_montee_1)).toBeTruthy();
});

it('une_notion_montee_ailleurs_pendant_la_seance_garde_sa_definition_ce_jour_la', () => {
  const { aller, etat } = poser(
    [reponse(LEBER, '2026-08-01'), ...solide(HERZ).slice(0, 3)],
    versHerz(),
  );
  expect(enonce()).toBe('Leber');
  cliquer(t.cartes_retourner);
  cliquer(t.cartes_su);
  expect(enonce()).toBe('Herz');
  ailleurs(aller, 'savoir Herz');
  // Elle est montée : le cas attend le rendez-vous suivant, jamais dans la foulée.
  expect(etat().seance.faites).toBe(1);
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
  const avant = poser(auPourquoi());
  expect(enonce()).toBe(POURQUOI.question);
  ailleurs(avant.aller, 'manquer Herz');
  expect(enonce()).toBe('Herz');
  cleanup();

  // Les points sont montrés : la réponse est lue, la question reste jusqu'à son verdict.
  const apres = poser(auPourquoi());
  cliquer(t.cartes_retourner);
  ailleurs(apres.aller, 'manquer Herz');
  expect(enonce()).toBe(POURQUOI.question);
  expect(point(P1)).toBeTruthy();
});

it('une_autre_carte_sue_ailleurs_laisse_la_question_et_ses_points', () => {
  // « Leber » n'est plus due : avant tout geste, la séance se recomposerait.
  const { aller, etat } = poser([...auPourquoi(), reponse(LEBER, '2026-08-01')], {
    hasard: () => 0,
  });
  expect(enonce()).toBe(POURQUOI.question);
  cliquer(t.cartes_retourner);
  fireEvent.click(point(P2));
  const { cle } = etat();
  ailleurs(aller, 'savoir Leber');
  expect(etat().cle).toBe(cle);
  expect(enonce()).toBe(POURQUOI.question);
  expect((point(P2) as HTMLInputElement).checked).toBe(true);
});

it('l_arret_sur_les_points_de_la_premiere_question_tient_et_ne_dit_aucun_resultat', () => {
  const { aller } = poser([...auPourquoi(), reponse(LEBER, '2026-08-01')], { hasard: () => 0 });
  cliquer(t.cartes_retourner);
  cliquer(t.heute_arreter);
  const zero = formater(t.heute_resultat, { justes: 0, faites: 0 });
  expect(document.body.textContent).toContain(formater(t.heute_laisses_n, { n: 2 }));
  expect(document.body.textContent).not.toContain(zero);
  ailleurs(aller, 'savoir Leber');
  expect(screen.getByRole('heading', { name: t.heute_arretee })).toBeTruthy();
});

it('les_points_d_une_notion_rebelle_gardent_son_etiquette', () => {
  const contexte = contexteDeTest({ cours: coursAQuestions() });
  const unite = contexte.cours.unites.find(({ id }) => id === HERZ) as UniteDeCarte;
  for (const rebelle of [true, false]) {
    rendreDansLeCours(
      <QuestionHaute
        unite={unite}
        question={POURQUOI}
        etat={{ ...ETAT_DE_CARTE_NEUF, retournee: true }}
        onEtat={() => {}}
        onReponse={() => {}}
        rebelle={rebelle}
      />,
      contexte,
    );
    expect(screen.queryByText(t.rebelle_marque) !== null).toBe(rebelle);
    cleanup();
  }
});

it('la_question_d_un_niveau_ne_porte_pas_les_points_de_la_definition', () => {
  const [herz] = contexteDeTest({ cours: coursAQuestions() }).cours.unites;
  const unite = { ...herz, definition: { indispensables: ['a', 'b'] } };
  expect(uniteDeLaQuestion(unite, CAS)).not.toHaveProperty('definition');
});

it('la_question_d_un_niveau_garde_les_extraits_de_musique_de_sa_carte', () => {
  const [herz] = contexteDeTest({ cours: coursAQuestions() }).cours.unites;
  const musique = { question: { portee: 'sol', notes: 'C' } } as const;
  // Elle porte sur les mêmes notes (lot MU1).
  expect(uniteDeLaQuestion({ ...herz, musique }, CAS).musique).toBe(musique);
});

it('le_signalement_vise_la_question_posee', () => {
  const { contexte } = poser(auCas());
  cliquer(t.cartes_retourner);
  cliquer(t.signaler);
  cliquer(t.signaler_faute_de_frappe);
  expect(contexte.signalements.signaler).toHaveBeenCalledWith(CAS.id, 'faute_de_frappe');
});
