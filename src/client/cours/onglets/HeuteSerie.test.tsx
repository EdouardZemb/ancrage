// @vitest-environment happy-dom
/*
 * La carte tirée dans « Heute » (lot MU2, MU2-D7 et D10) : elle se pose en série de notes, sa réponse
 * part avec sa vitesse, elle ne revient pas le jour même, et la série en cours ne vit pas dans l'état
 * gardé de l'onglet. La série elle-même est éprouvée dans `SerieDeNotes.test.tsx`.
 */
import { act, cleanup, fireEvent, screen } from '@testing-library/preact';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { coursServiDeTest } from '../../../domaine/cours/cours.fixture.js';
import type { CoursServi } from '../../../domaine/cours/servi.js';
import { rendreDansLeCours, rendreDansUnCoursVivant } from '../contexte-cours.fixture.js';
import type { ContexteCours } from '../contexte-cours.js';
import { formater, TEXTES_COURS } from '../textes-cours.js';
import { Heute } from './Heute.js';
import { cliquer, contexteVu } from './onglets.fixture.js';

vi.mock('../musique/gravure.js', () => ({ graver: () => {} }));

const t = TEXTES_COURS.de;
const HERZ = 'c1000001';
const TIRAGE = { portee: 'sol', de: 'C', a: 'G', secondes: 30, seuil: 20 } as const;

/** Le cours de test, dont « Herz » est une carte tirée. */
function coursATirage(): Partial<CoursServi> {
  const servi = coursServiDeTest();
  return {
    modules: servi.modules.map((module) =>
      module.type === 'cartes'
        ? {
            ...module,
            cartes: module.cartes.map((carte) =>
              carte.id === HERZ ? { ...carte, musique: { tirage: TIRAGE } } : carte,
            ),
          }
        : module,
    ),
  };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/** Laisse passer les promesses, et le chargement de la série à la première carte tirée. */
const souffler = () =>
  act(async () => {
    await vi.dynamicImportSettled();
    await vi.advanceTimersByTimeAsync(0);
  });
const attendre = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

/** « Herz », seule vue et due, est la tête de la séance. */
async function monter(): Promise<ContexteCours> {
  const contexte = contexteVu(1, coursATirage());
  rendreDansUnCoursVivant(<Heute />, contexte);
  await souffler();
  return contexte;
}

const commencer = async () => {
  cliquer(t.serie_commencer);
  await souffler();
};
/** Le hasard nul du contexte tire do, puis ré, puis do… : on répond juste à chacune. */
const repondre = async (fois: number) => {
  for (let i = 0; i < fois; i++) {
    fireEvent.click(screen.getByRole('button', { name: i % 2 === 0 ? 'C' : 'D' }));
    await souffler();
  }
};

it('la_carte_tiree_se_pose_en_serie_pas_en_carte_a_retourner', async () => {
  await monter();
  expect(screen.getByRole('button', { name: t.serie_commencer })).toBeTruthy();
  expect(screen.queryByRole('button', { name: t.cartes_retourner })).toBeNull();
});

it('la_serie_finie_part_avec_sa_vitesse_puis_la_seance_avance', async () => {
  const contexte = await monter();
  await commencer();
  await repondre(12);
  expect(contexte.enregistrer).not.toHaveBeenCalled();
  await attendre(30_000);
  // Douze justes en trente secondes.
  expect(contexte.enregistrer).toHaveBeenCalledExactlyOnceWith(HERZ, true, 'choix', undefined, 24);
  expect(screen.getByText('24 richtige Noten pro Minute')).toBeTruthy();
  cliquer(t.suivante);
  await souffler();
  expect(screen.queryByText('24 richtige Noten pro Minute')).toBeNull();
  expect(screen.queryByRole('button', { name: t.serie_commencer })).toBeNull();
  expect(contexte.enregistrer).toHaveBeenCalledTimes(1);
});

it('manquee_elle_ne_revient_pas_le_jour_meme_et_compte_parmi_les_faites', async () => {
  const contexte = await monter();
  await commencer();
  await repondre(3);
  await attendre(30_000);
  expect(contexte.enregistrer).toHaveBeenCalledExactlyOnceWith(HERZ, false, 'choix', undefined, 6);
  expect(screen.getByText(t.serie_manquee.replace('{seuil}', '20'))).toBeTruthy();
  cliquer(t.suivante);
  await souffler();
  // Toute la séance passe sans que la série revienne.
  for (let i = 0; i < 40; i++) {
    expect(screen.queryByRole('button', { name: t.serie_commencer })).toBeNull();
    if (screen.queryByRole('button', { name: t.cartes_retourner }) === null) break;
    cliquer(t.cartes_retourner);
    cliquer(t.cartes_su);
    await souffler();
  }
  expect(screen.getByRole('heading', { name: t.heute_fin })).toBeTruthy();
  const series = vi.mocked(contexte.enregistrer).mock.calls.filter(([id]) => id === HERZ);
  expect(series).toHaveLength(1);
});

it('la_serie_finie_s_annule_et_se_repose', async () => {
  const contexte = await monter();
  await commencer();
  await repondre(12);
  await attendre(30_000);
  cliquer(t.annuler_nom);
  await souffler();
  expect(contexte.annuler).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('button', { name: t.serie_commencer })).toBeTruthy();
  expect(screen.queryByText('24 richtige Noten pro Minute')).toBeNull();
});

it('la_serie_en_cours_ne_vit_pas_dans_l_etat_garde_de_l_onglet', async () => {
  const contexte = contexteVu(1, coursATirage());
  const rendu = rendreDansUnCoursVivant(<Heute />, contexte);
  await souffler();
  await commencer();
  await repondre(5);
  // L'onglet quitté puis rouvert : la série repart de son début, et rien n'est écrit.
  rendu.unmount();
  rendreDansUnCoursVivant(<Heute />, contexte);
  await souffler();
  expect(screen.getByRole('button', { name: t.serie_commencer })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'C' })).toBeNull();
  await attendre(60_000);
  expect(contexte.enregistrer).not.toHaveBeenCalled();
});

it('le_bilan_d_une_serie_rangee_survit_au_changement_d_onglet', async () => {
  const contexte = contexteVu(1, coursATirage());
  const rendu = rendreDansUnCoursVivant(<Heute />, contexte);
  await souffler();
  await commencer();
  await repondre(12);
  await attendre(30_000);
  rendu.unmount();
  rendreDansUnCoursVivant(<Heute />, contexte);
  await souffler();
  // Rangée une fois : l'écran du bilan revient, pas une série de plus.
  expect(screen.getByText('24 richtige Noten pro Minute')).toBeTruthy();
  expect(screen.queryByRole('button', { name: t.serie_commencer })).toBeNull();
  expect(contexte.enregistrer).toHaveBeenCalledTimes(1);
});

it('manquee_elle_ne_reste_pas_a_faire_a_l_ecran_de_fin_meme_si_le_journal_tarde', async () => {
  // Le journal ne bouge pas ici : seule la séance sait que la série est faite.
  const contexte = contexteVu(1, coursATirage());
  rendreDansLeCours(<Heute />, contexte);
  await souffler();
  await commencer();
  await repondre(3);
  await attendre(30_000);
  cliquer(t.suivante);
  await souffler();
  for (let i = 0; i < 40 && screen.queryByRole('button', { name: t.cartes_retourner }); i++) {
    cliquer(t.cartes_retourner);
    cliquer(t.cartes_su);
    await souffler();
  }
  expect(screen.getByRole('heading', { name: t.heute_fin })).toBeTruthy();
  expect(screen.queryByText(formater(t.heute_reste, { n: 1 }), { exact: false })).toBeNull();
});

it('arretee_sur_le_bilan_la_serie_manquee_ne_compte_pas_parmi_les_laissees', async () => {
  await monter();
  await commencer();
  await repondre(3);
  await attendre(30_000);
  cliquer(t.heute_arreter);
  await souffler();
  // Les quinze cartes neuves restent ; la série, rangée, n'est pas la seizième.
  expect(screen.getByText(t.heute_laisses_n.replace('{n}', '15'), { exact: false })).toBeTruthy();
});
