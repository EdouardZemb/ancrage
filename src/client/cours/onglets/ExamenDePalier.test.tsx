// @vitest-environment happy-dom
import { cleanup, fireEvent, screen } from '@testing-library/preact';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CHAPITRE_1, CHAPITRE_2, coursServiDeTest } from '../../../domaine/cours/cours.fixture.js';
import type { CoursServi } from '../../../domaine/cours/servi.js';
import type { Evenement } from '../../../domaine/journal/evenement.js';
import { reponseAttendue } from '../../../domaine/seances/examen.js';
import type { Passage } from '../../../domaine/seances/examen-garde.js';
import {
  contexteDeTest,
  examenDeTest,
  ficheOuverteDeTest,
  rendreDansUnCoursNavigable,
  reponseDeTest,
} from '../contexte-cours.fixture.js';
import { CLE_EXAMEN } from '../contexte-cours.js';
import { TEXTES_COURS } from '../textes-cours.js';
import { Examen } from './Examen.js';
import { Heute } from './Heute.js';
import { cliquer, repondreALaQuestion, repondreJuste } from './onglets.fixture.js';
import { Planning } from './Planning.js';

/*
 * L'examen d'un palier à l'écran (M26-D13 à M26-D17). Données factices, écrites à la main (invariant
 * 7). Le jour de test est le samedi 17 octobre 2026.
 */

beforeEach(() => {
  history.replaceState(null, '');
});
afterEach(cleanup);

const t = TEXTES_COURS.de;
const page = () => document.body.textContent ?? '';
const bouton = (name: string) => screen.queryByRole('button', { name });

const VERS = 'Zur Prüfung «Backstube»';

/** Deux paliers datés ; l'examen du premier s'ouvre à `un`, celui du second à `deux`. */
function planning(un: string, deux: string, modules = [CHAPITRE_1]) {
  const examen = (date: string) => ({ date, taille: 5, barre: 0.6 });
  return {
    paliers: [
      { id: 'palier01', titre: 'Backstube', but: 'Ein Rezept lesen', examen: examen(un) },
      { id: 'palier02', titre: 'Konditorei', but: 'Eine Torte backen', examen: examen(deux) },
    ],
    etapes: [
      { titre: 'Woche 1', seance: '2026-10-07', modules, palier: 'palier01' },
      { titre: 'Woche 2', seance: '2026-10-14', modules: [CHAPITRE_2], palier: 'palier02' },
    ],
  };
}

/** Un passage du premier palier, remis à `points` sur cinq. */
function remis(points: number): Evenement {
  const examen = examenDeTest(900, 4, '2026-10-16');
  if (examen.type !== 'examen') throw new Error('attendu un examen');
  return {
    ...examen,
    resultat: { ...examen.resultat, points, questions: 5, palier: 'palier01' },
  };
}

function ouvrir(
  depart: 'heute' | 'planning' | 'examen',
  options: { un?: string; deux?: string; evenements?: Evenement[]; modules?: string[] } = {},
) {
  const { un = '2026-10-15', deux = '2026-12-01', evenements = [], modules } = options;
  const memoire = new Map<string, unknown>();
  const contexte = contexteDeTest({
    cours: { ...coursServiDeTest(), planning: planning(un, deux, modules) } as CoursServi,
    evenements: [reponseDeTest(1, 'zz000000', true, '2026-10-10'), ...evenements],
    memoire,
  });
  const rendu = rendreDansUnCoursNavigable(
    { heute: () => <Heute />, planning: () => <Planning />, examen: () => <Examen /> },
    depart,
    contexte,
  );
  const passage = () => memoire.get(CLE_EXAMEN) as Passage;
  return { ...rendu, contexte, passage };
}

/** Répond aux cinq questions, les `justes` premières justes et les autres passées, puis rend. */
function repondre(passage: () => Passage, justes: number): void {
  cliquer(t.examen_starten);
  const { questions } = passage().examen;
  expect(questions).toHaveLength(5);
  questions.forEach((question, rang) => {
    if (rang >= justes) {
      cliquer(rang === 4 ? t.examen_zur_abgabe : t.examen_ueberspringen);
      return;
    }
    const attendue = reponseAttendue(question);
    if (question.options === undefined) {
      const champ = document.querySelector('form.typed input') as HTMLInputElement;
      fireEvent.input(champ, { target: { value: attendue } });
      fireEvent.submit(champ.closest('form') as HTMLFormElement);
    } else {
      const options = document.querySelectorAll('.options button');
      fireEvent.click(options[question.options.indexOf(attendue)]);
    }
  });
  cliquer(t.examen_abgeben);
}

it('heute_annonce_l_examen_qui_vient_et_offre_celui_qui_est_ouvert', () => {
  const { unmount } = ouvrir('heute', { un: '2026-10-24' });
  expect(page()).toContain('In 7 Tagen: Prüfung «Backstube»');
  expect(bouton(VERS)).toBeNull();
  unmount();

  ouvrir('heute', { un: '2026-10-17', deux: '2026-10-18' });
  expect(page()).toContain('Morgen: Prüfung «Konditorei»');
  expect(bouton(VERS)?.className).toBe('ghost');
});

it('heute_se_tait_trop_tot_une_fois_valide_et_apres_la_premiere_reponse', () => {
  const { unmount } = ouvrir('heute', { un: '2026-10-25' });
  expect(page()).not.toContain('Prüfung «');
  unmount();

  const valide = ouvrir('heute', { evenements: [remis(3)] });
  expect(page()).not.toContain('Prüfung «');
  valide.unmount();

  ouvrir('heute');
  expect(bouton(VERS)).not.toBeNull();
  repondreJuste();
  expect(bouton(VERS)).toBeNull();
});

it('l_examen_vise_a_ses_reglages_figes_manque_repasse_puis_valide', async () => {
  const { contexte, passage } = ouvrir('heute');
  cliquer(VERS);
  expect(contexte.aller).toHaveBeenCalledWith('examen');
  expect(screen.getByRole('heading', { name: 'Backstube' })).toBeDefined();
  expect(page()).toContain('Fragen: 5 · 5 Min. · geschafft ab 60 %');
  expect(document.querySelector('select')).toBeNull();

  repondre(passage, 2);
  expect(page()).toContain(t.palier_pas_valide);
  expect(page()).toContain('Nochmal ansehen: ');
  expect(vi.mocked(contexte.enregistrerExamen).mock.calls[0][0]).toMatchObject({
    points: 2,
    questions: 5,
    palier: 'palier01',
  });

  // Le résultat propose de repasser ce palier-là.
  expect(bouton(t.examen_neue)).toBeNull();
  cliquer(t.palier_nochmal);
  repondre(passage, 3);
  expect(document.querySelector('.pill.ok')?.textContent).toBe(t.palier_valide);
  expect(page()).not.toContain('Nochmal ansehen');
});

it('un_passage_moins_bon_ne_retire_pas_la_validation', () => {
  const { passage } = ouvrir('planning', { evenements: [remis(4)] });
  expect(page()).toContain('Prüfung geschafft');
  cliquer(VERS);
  repondre(passage, 1);
  expect(document.querySelector('.pill.ok')?.textContent).toBe(t.palier_deja_valide);
  expect(page()).not.toContain('Nochmal ansehen');
});

it('le_programme_dit_la_date_puis_offre_l_examen_et_ce_qu_il_faut_revoir', () => {
  const manque = [reponseDeTest(899, 'q0000001', false, '2026-10-16'), remis(1)].map(
    (evenement, n) => ({ ...evenement, repondu_a: `2026-10-16T08:00:00.00${n}+02:00` }),
  );
  ouvrir('planning', { evenements: manque });
  const [un, deux] = document.querySelectorAll('details.palier');
  expect(un.querySelector('summary')?.textContent).toContain(t.palier_examen_a_repasser);
  expect(un.textContent).toContain('Nochmal ansehen: Das Musterorgan');
  expect(deux.querySelector('summary')?.textContent).toContain('Prüfung ab 01.12.2026');
  expect(deux.querySelector('.examen-de-palier')).toBeNull();
});

it('un_examen_commence_passe_d_abord_et_un_examen_remis_s_efface', () => {
  const { aller, passage } = ouvrir('examen');
  expect(screen.getByRole('heading', { name: t.examen_titre })).toBeDefined();
  cliquer(t.examen_starten);
  const libre = passage().examen;
  repondreALaQuestion();
  aller('planning');
  cliquer(VERS);
  expect(screen.getByRole('heading', { name: t.examen_laeuft })).toBeDefined();
  cliquer(t.examen_weiter_beantworten);
  fireEvent.click(document.querySelector('.avancement') as HTMLElement);
  cliquer(t.examen_abgeben);
  // Remis, l'examen libre montre son résultat ; le palier visé avant lui est oublié.
  expect(passage().examen).toBe(libre);
  expect(document.querySelector('.grade')).not.toBeNull();
  expect(bouton(t.examen_neue)).not.toBeNull();

  aller('planning');
  cliquer(VERS);
  expect(screen.getByRole('heading', { name: 'Backstube' })).toBeDefined();
  // Et de là, vers l'examen libre.
  cliquer(t.palier_freie);
  expect(screen.getByRole('heading', { name: t.examen_titre })).toBeDefined();
});

it('un_examen_expire_se_rend_et_laisse_la_place_au_palier_vise', () => {
  const { aller, passage } = ouvrir('examen');
  cliquer(t.examen_starten);
  const { echeance } = passage();
  repondreALaQuestion();
  aller('planning');
  vi.useFakeTimers({ now: (echeance ?? 0) + 1000, toFake: ['Date'] });
  try {
    cliquer(VERS);
    expect(passage().resultat).not.toBeNull();
    expect(screen.getByRole('heading', { name: 'Backstube' })).toBeDefined();
  } finally {
    vi.useRealTimers();
  }
});

it('un_palier_laisse_vide_n_est_pas_juge_et_se_propose_encore', () => {
  const { contexte, passage } = ouvrir('planning');
  cliquer(VERS);
  repondre(passage, 0);
  expect(contexte.enregistrerExamen).not.toHaveBeenCalled();
  expect(screen.getByRole('status').textContent).toBe(t.examen_leer);
  expect(screen.getByRole('heading', { name: 'Backstube' })).toBeDefined();
  expect(bouton(t.examen_starten)).not.toBeNull();
});

it('un_examen_expire_et_vide_laisse_la_place_au_palier_vise', () => {
  const { aller, passage } = ouvrir('examen');
  cliquer(t.examen_starten);
  const { echeance } = passage();
  aller('planning');
  vi.useFakeTimers({ now: (echeance ?? 0) + 1000, toFake: ['Date'] });
  try {
    cliquer(VERS);
    expect(passage()).toBeNull();
    expect(screen.getByRole('status').textContent).toBe(t.examen_leer);
    expect(screen.getByRole('heading', { name: 'Backstube' })).toBeDefined();
  } finally {
    vi.useRealTimers();
  }
});

it('une_fiche_pas_encore_rendue_garde_ses_questions', () => {
  const FICHE = 'fe000001';
  const { unmount } = ouvrir('planning', { modules: [FICHE] });
  cliquer(VERS);
  expect(page()).toContain(t.onglet_vide);
  expect(bouton(t.examen_starten)).toBeNull();
  unmount();

  const { passage } = ouvrir('planning', { modules: [FICHE], evenements: [ficheOuverteDeTest()] });
  cliquer(VERS);
  cliquer(t.examen_starten);
  expect(passage().examen.questions.map(({ genre }) => genre)).toContain('feuille');
});

it('heute_offre_l_examen_aussi_quand_la_seance_est_arretee', () => {
  ouvrir('heute');
  repondreJuste();
  expect(bouton(VERS)).toBeNull();
  cliquer(t.heute_arreter);
  expect(bouton(VERS)).not.toBeNull();
});
