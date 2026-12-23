// @vitest-environment happy-dom
import { act, cleanup, render, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fermerLesBasesDeTest, ouvrirBaseDeTest } from '../stockage/base-locale.fixture.js';
import type { BaseLocale } from '../stockage/base-locale.js';
import { ALICE, BERTHE } from '../stockage/evenements.fixture.js';
import { ecrireLaSaisie, lireLesSaisies, retirerLaSaisie } from '../stockage/saisies-locales.js';
import { type SaisiesDuCours, useSaisies } from './useSaisies.js';

/*
 * Les saisies des fiches remplies avant leur correction, pour l'écran d'un cours (F4-E8). La base
 * de la page est celle du test ; le cours d'essai est inventé.
 */

const page = vi.hoisted(() => ({ base: undefined as BaseLocale | undefined }));
vi.mock('../stockage/base-de-la-page.js', () => ({
  baseDeLaPage: async () => {
    if (page.base === undefined) throw new Error('base de test absente');
    return page.base;
  },
}));

const COURS = 'cs000001';
const FICHE = 'fe000001';
const A = '2026-12-01T09:00:00.000+01:00';

let courantes: SaisiesDuCours | undefined;
function Sonde(props: { personne: string; relecture: number }) {
  courantes = useSaisies(props.personne, COURS, props.relecture);
  return null;
}
function saisies(): SaisiesDuCours {
  if (courantes === undefined) throw new Error('la sonde n’est pas affichée');
  return courantes;
}

beforeEach(async () => {
  page.base = await ouvrirBaseDeTest();
});

afterEach(() => {
  cleanup();
  courantes = undefined;
  fermerLesBasesDeTest();
});

it('lit_les_saisies_de_la_personne_au_montage', async () => {
  const base = page.base as BaseLocale;
  await ecrireLaSaisie(base, ALICE, COURS, FICHE, 'fb000008', true, A);
  await ecrireLaSaisie(base, BERTHE, COURS, 'fe000002', 'fb000008', false, A);

  render(<Sonde personne={ALICE} relecture={0} />);

  await waitFor(() => expect([...saisies().fiches.keys()]).toEqual([FICHE]));
  expect(saisies().fiches.get(FICHE)).toStrictEqual({
    rendue: false,
    elements: { fb000008: { valeur: true, saisiA: A } },
  });
});

it('lues_dit_que_les_saisies_de_la_personne_sont_lues', async () => {
  const base = page.base as BaseLocale;
  await ecrireLaSaisie(base, ALICE, COURS, FICHE, 'fb000008', true, A);
  const { rerender } = render(<Sonde personne={ALICE} relecture={0} />);
  // Avant la lecture, l'écran ne doit rien ouvrir : un champ vide remplacerait la saisie.
  expect(saisies().lues).toBe(false);
  await waitFor(() => expect(saisies().lues).toBe(true));
  expect(saisies().fiches.size).toBe(1);

  // Une relecture du même cours les garde lues ; une autre personne repart de zéro.
  rerender(<Sonde personne={ALICE} relecture={1} />);
  expect(saisies().lues).toBe(true);
  rerender(<Sonde personne={BERTHE} relecture={1} />);
  expect(saisies().lues).toBe(false);
  await waitFor(() => expect(saisies().lues).toBe(true));
  expect(saisies().fiches.size).toBe(0);
});

it('des_saisies_illisibles_comptent_pour_lues', async () => {
  page.base = undefined;
  render(<Sonde personne={ALICE} relecture={0} />);
  await waitFor(() => expect(saisies().lues).toBe(true));
  expect(saisies().fiches.size).toBe(0);
});

it('les_gestes_rangent_et_se_voient_aussitot', async () => {
  const base = page.base as BaseLocale;
  render(<Sonde personne={ALICE} relecture={0} />);
  await waitFor(() => expect(saisies().fiches.size).toBe(0));

  let rangee = false;
  await act(async () => {
    rangee = await saisies().ecrire(FICHE, 'fb000007', 'schnell');
  });
  expect(rangee).toBe(true);
  const ecrite = saisies().fiches.get(FICHE)?.elements.fb000007;
  expect(ecrite?.valeur).toBe('schnell');
  expect(await lireLesSaisies(base, ALICE, COURS, FICHE)).toStrictEqual(
    saisies().fiches.get(FICHE),
  );

  await act(async () => {
    await saisies().rendre(FICHE);
  });
  expect(saisies().fiches.get(FICHE)?.rendue).toBe(true);
  // Rendue, elle ne change plus ; le retrait passe (la question ouverte jugée).
  await act(async () => {
    await saisies().ecrire(FICHE, 'fb000008', true);
  });
  expect(Object.keys(saisies().fiches.get(FICHE)?.elements ?? {})).toEqual(['fb000007']);
  await act(async () => {
    await saisies().retirer(FICHE, 'fb000007');
  });
  expect(saisies().fiches.get(FICHE)).toStrictEqual({ rendue: true, elements: {} });
});

it('une_fiche_sans_saisie_ni_rendu_quitte_la_liste', async () => {
  render(<Sonde personne={ALICE} relecture={0} />);
  await act(async () => {
    await saisies().ecrire(FICHE, 'fb000007', 'schnell');
  });
  await act(async () => {
    await saisies().ecrire(FICHE, 'fb000007', '  ');
  });
  expect(saisies().fiches.has(FICHE)).toBe(false);
});

it('une_relecture_suit_ce_que_le_jugement_a_retire', async () => {
  const base = page.base as BaseLocale;
  await ecrireLaSaisie(base, ALICE, COURS, FICHE, 'fb000008', true, A);
  await ecrireLaSaisie(base, ALICE, COURS, FICHE, 'fb000013', 'Sie entgiftet.', A);
  const { rerender } = render(<Sonde personne={ALICE} relecture={0} />);
  await waitFor(() => expect(saisies().fiches.size).toBe(1));

  await retirerLaSaisie(base, ALICE, COURS, FICHE, 'fb000008');
  rerender(<Sonde personne={ALICE} relecture={1} />);
  // Pendant la relecture, les saisies tenues restent affichées : rien ne clignote à vide.
  expect(saisies().fiches.size).toBe(1);

  await waitFor(() =>
    expect(Object.keys(saisies().fiches.get(FICHE)?.elements ?? {})).toEqual(['fb000013']),
  );
});

it('un_geste_qui_echoue_rend_faux', async () => {
  render(<Sonde personne={ALICE} relecture={0} />);
  await waitFor(() => expect(saisies().fiches.size).toBe(0));
  page.base = undefined;
  let rangee = true;
  await act(async () => {
    rangee = await saisies().ecrire(FICHE, 'fb000007', 'schnell');
  });
  expect(rangee).toBe(false);
  expect(saisies().fiches.size).toBe(0);
});
