// @vitest-environment happy-dom
import { act, cleanup, render, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { schemaSignalement } from '../../domaine/signalements.js';
import { json } from '../reponse.fixture.js';
import { fermerLesBasesDeTest, ouvrirBaseDeTest } from '../stockage/base-locale.fixture.js';
import type { BaseLocale } from '../stockage/base-locale.js';
import { ALICE, COURS_DE_TEST } from '../stockage/evenements.fixture.js';
import { signalementsEnAttente } from '../stockage/signalements-locaux.js';
import { type SignalementsDuCours, useSignalements } from './useSignalements.js';

/* Les signalements d'un cours ouvert (ADR-0016), sur la base du test et un `fetch` simulé. */

const page = vi.hoisted(() => ({ base: undefined as BaseLocale | undefined }));
vi.mock('../stockage/base-de-la-page.js', () => ({
  baseDeLaPage: async () => {
    if (page.base === undefined) throw new Error('base de test absente');
    return page.base;
  },
}));

let courants: SignalementsDuCours;
function Sonde(props: { cours?: string }) {
  courants = useSignalements(ALICE, props.cours ?? COURS_DE_TEST);
  return null;
}

let enLigne: boolean;
let recus: { url: string; init: RequestInit }[];
/** Les envois restés sans réseau. */
let rates: number;

beforeEach(async () => {
  page.base = await ouvrirBaseDeTest();
  enLigne = true;
  recus = [];
  rates = 0;
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    if (!enLigne) {
      rates += 1;
      throw new TypeError('hors ligne');
    }
    recus.push({ url, init });
    return new Response(null, { status: 204 });
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  fermerLesBasesDeTest();
});

const enAttente = () => signalementsEnAttente(page.base as BaseLocale, ALICE, COURS_DE_TEST);

async function signaler(element: string): Promise<boolean> {
  let range = false;
  await act(async () => {
    range = await courants.signaler(element, 'faute_de_frappe');
  });
  return range;
}

it('un_signalement_part_aussitot_au_nom_de_la_personne', async () => {
  render(<Sonde />);

  expect(await signaler('c1000001')).toBe(true);

  expect([...courants.faits]).toEqual(['c1000001']);
  await waitFor(() => expect(recus).toHaveLength(1));
  const [{ url, init }] = recus;
  expect(url).toBe(`/api/cours/${COURS_DE_TEST}/signalements`);
  expect(init.method).toBe('POST');
  expect(init.headers).toMatchObject({ 'x-ancrage-personne': ALICE });
  // Le schéma du serveur : un UUID version 4, l'élément, le motif, et rien d'autre.
  const corps = schemaSignalement.parse(JSON.parse(init.body as string));
  expect(corps).toMatchObject({ element: 'c1000001', motif: 'faute_de_frappe' });
  await waitFor(async () => expect(await enAttente()).toEqual([]));
});

it('sans_reseau_il_attend_puis_part_au_retour_du_reseau', async () => {
  enLigne = false;
  render(<Sonde />);
  expect(await signaler('c1000001')).toBe(true);
  // L'envoi raté est fini avant que le réseau revienne : c'est bien le retour qui fait partir.
  await waitFor(() => expect(rates).toBeGreaterThan(0));
  expect(await enAttente()).toHaveLength(1);

  enLigne = true;
  await waitFor(() => {
    window.dispatchEvent(new Event('online'));
    expect(recus).toHaveLength(1);
  });
  await waitFor(async () => expect(await enAttente()).toEqual([]));
});

it('ce_qui_attendait_part_a_l_ouverture_du_cours', async () => {
  enLigne = false;
  const { unmount } = render(<Sonde />);
  await signaler('c1000001');
  await waitFor(() => expect(rates).toBeGreaterThan(0));
  unmount();

  enLigne = true;
  render(<Sonde />);

  await waitFor(() => expect(recus).toHaveLength(1));
});

it('un_appareil_qui_ne_range_pas_le_dit', async () => {
  page.base = undefined;
  render(<Sonde />);

  expect(await signaler('c1000001')).toBe(false);

  expect(courants.faits.size).toBe(0);
});

it('un_autre_cours_repart_sans_element_signale', async () => {
  vi.stubGlobal('fetch', async () => json({ erreur: 'introuvable' }, 404));
  const { rerender } = render(<Sonde />);
  await signaler('c1000001');

  rerender(<Sonde cours="cs000002" />);

  await waitFor(() => expect(courants.faits.size).toBe(0));
});
