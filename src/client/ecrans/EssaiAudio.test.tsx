// @vitest-environment happy-dom
/*
 * L'essai audio (EdouardZemb/ancrage-donnees#301) : le son se garde en mémoire, les boutons du casque
 * mènent d'une carte à l'autre, et l'écran dit ce que le son a fait pendant qu'il était caché.
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { seanceEnCours } from '../seance.js';
import {
  ADRESSE_DU_SON,
  carteA,
  DEBUTS,
  debutPrecedent,
  debutSuivant,
  EssaiAudio,
} from './EssaiAudio.js';

const commandes = new Map<string, (() => void) | null>();
let visibilite: DocumentVisibilityState;

beforeEach(() => {
  commandes.clear();
  visibilite = 'visible';
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibilite);
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(new Blob(['son']))),
  );
  vi.stubGlobal('MediaMetadata', class {});
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:essai');
  vi.spyOn(URL, 'revokeObjectURL').mockReturnValue(undefined);
  Object.defineProperty(navigator, 'mediaSession', {
    configurable: true,
    value: {
      metadata: null,
      setActionHandler: (nom: string, suite: (() => void) | null) => commandes.set(nom, suite),
    },
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  Reflect.deleteProperty(navigator, 'mediaSession');
});

/** L'écran, son chargé, et une lecture que le test place où il veut. */
async function ouvrir() {
  const rendu = render(<EssaiAudio />);
  await screen.findByText(/Son chargé/);
  const audio = rendu.container.querySelector('audio') as HTMLAudioElement;
  const lecture = { currentTime: 0, paused: false };
  for (const cle of ['currentTime', 'paused'] as const) {
    Object.defineProperty(audio, cle, {
      get: () => lecture[cle],
      set: (valeur) => Object.assign(lecture, { [cle]: valeur }),
    });
  }
  return { ...rendu, audio, lecture };
}

function passerA(etat: DocumentVisibilityState) {
  visibilite = etat;
  fireEvent(document, new Event('visibilitychange'));
}

describe('essai audio', () => {
  it('la_carte_suit_la_position', () => {
    expect(carteA(0)).toBe(0);
    expect(carteA(DEBUTS[1] - 0.1)).toBe(0);
    expect(carteA(DEBUTS[1])).toBe(1);
    expect(carteA(500)).toBe(DEBUTS.length - 1);
  });

  it('suivant_et_precedent_menent_au_debut_d_une_carte', () => {
    expect(debutSuivant(0)).toBe(DEBUTS[1]);
    expect(debutSuivant(500)).toBeUndefined();
    expect(debutPrecedent(DEBUTS[2] + 5)).toBe(DEBUTS[2]);
    expect(debutPrecedent(DEBUTS[2] + 1)).toBe(DEBUTS[1]);
    expect(debutPrecedent(1)).toBe(0);
  });

  it('le_son_est_lu_en_memoire_et_rendu_a_la_fermeture', async () => {
    const { audio, unmount } = await ouvrir();

    expect(fetch).toHaveBeenCalledExactlyOnceWith(ADRESSE_DU_SON);
    expect(audio.getAttribute('src')).toBe('blob:essai');
    expect(seanceEnCours()).toBe('retenue');
    unmount();
    await waitFor(() => expect(seanceEnCours()).toBeNull());
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:essai');
  });

  it('un_son_absent_est_dit', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(null, { status: 404 })),
    );
    render(<EssaiAudio />);

    expect((await screen.findByRole('alert')).textContent).toContain("n'a pas pu être chargé");
  });

  it('les_boutons_du_casque_changent_de_carte', async () => {
    const { audio, lecture, unmount } = await ouvrir();
    fireEvent(audio, new Event('playing'));

    commandes.get('nexttrack')?.();
    expect(lecture.currentTime).toBe(DEBUTS[1]);
    commandes.get('previoustrack')?.();
    expect(lecture.currentTime).toBe(0);
    expect(await screen.findByText(/Bouton « suivant » reçu/)).toBeTruthy();
    expect(screen.getByText(/Bouton « précédent » reçu/)).toBeTruthy();

    unmount();
    await waitFor(() => expect(commandes.get('nexttrack')).toBeNull());
    expect(commandes.get('previoustrack')).toBeNull();
  });

  it('dit_de_combien_le_son_a_avance_ecran_cache', async () => {
    const { lecture } = await ouvrir();
    vi.useFakeTimers({ toFake: ['Date'] });
    lecture.currentTime = 10;
    passerA('hidden');
    vi.setSystemTime(Date.now() + 60_000);
    lecture.currentTime = 25;
    passerA('visible');

    expect(await screen.findByText(/Écran caché 60 s : le son a avancé de 15 s/)).toBeTruthy();
  });

  it('un_son_en_pause_ne_dit_rien_ecran_cache', async () => {
    const { lecture } = await ouvrir();
    lecture.paused = true;
    passerA('hidden');
    passerA('visible');
    fireEvent(window, new Event('offline'));

    expect(await screen.findByText(/Réseau coupé/)).toBeTruthy();
    expect(screen.queryByText(/Écran caché/)).toBeNull();
  });
});
