// @vitest-environment happy-dom
/*
 * L'essai du micro (EdouardZemb/ancrage-donnees#301) : l'écran sépare ce que le micro a donné écran
 * allumé et écran verrouillé, et rend le micro à la fin, quoi qu'il arrive.
 */
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { seanceEnCours } from '../seance.js';
import { EssaiMicro, mesurer } from './EssaiMicro.js';

const PAR_S = 16000;
/** `duree` secondes d'un signal carré de hauteur `force`. */
const signal = (duree: number, force: number) =>
  Float32Array.from({ length: duree * PAR_S }, (_, i) => (i % 2 === 0 ? force : -force));
const suite = (...morceaux: Float32Array[]) =>
  Float32Array.from(morceaux.flatMap((m) => Array.from(m)));

class FausseVoie extends EventTarget {
  stop = vi.fn();
}
class FauxMagneto extends EventTarget {
  mimeType = 'audio/webm';
  start = vi.fn();
  stop() {
    this.dispatchEvent(Object.assign(new Event('dataavailable'), { data: new Blob(['voix']) }));
    this.dispatchEvent(new Event('stop'));
  }
}

let piste: FausseVoie;
let magneto: FauxMagneto;
let entendu: Float32Array;
let visibilite: DocumentVisibilityState;
const pause = vi.fn();
const demander = vi.fn();

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  piste = new FausseVoie();
  entendu = suite(signal(10, 0.1), signal(20, 0));
  visibilite = 'visible';
  pause.mockClear();
  demander.mockReset();
  demander.mockResolvedValue({ getTracks: () => [piste], getAudioTracks: () => [piste] });
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibilite);
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:essai');
  vi.spyOn(URL, 'revokeObjectURL').mockReturnValue(undefined);
  vi.stubGlobal(
    'Audio',
    class {
      play = async () => undefined;
      pause = pause;
    },
  );
  vi.stubGlobal(
    'MediaRecorder',
    class {
      constructor() {
        magneto = new FauxMagneto();
        // biome-ignore lint/correctness/noConstructorReturn: le test garde la main sur l'objet
        return magneto;
      }
    },
  );
  vi.stubGlobal(
    'OfflineAudioContext',
    class {
      decodeAudioData = async () => ({ getChannelData: () => entendu });
    },
  );
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: { getUserMedia: demander },
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  Reflect.deleteProperty(navigator, 'mediaDevices');
});

function passerA(etat: DocumentVisibilityState, apres: number) {
  vi.setSystemTime(Date.now() + apres * 1000);
  visibilite = etat;
  fireEvent(document, new Event('visibilitychange'));
}

async function commencer() {
  const rendu = render(<EssaiMicro />);
  fireEvent.click(screen.getByRole('button', { name: 'Commencer' }));
  await screen.findByText(/Le micro écoute/);
  return rendu;
}

it('une_voix_un_silence_et_un_micro_muet_se_distinguent', () => {
  const sons = suite(signal(2, 0.1), signal(3, 0.002), signal(4, 0), signal(1, 0.1));
  expect(mesurer(sons, PAR_S, [{ debut: 5, fin: 10 }])).toEqual({
    allume: { duree: 5, voix: 2, muet: 0 },
    cache: { duree: 5, voix: 1, muet: 4 },
  });
});

it('le_resultat_separe_l_ecran_allume_du_verrouille_et_rend_le_micro', async () => {
  await commencer();
  expect(seanceEnCours()).toBe('retenue');
  passerA('hidden', 10);
  passerA('visible', 20);
  fireEvent.click(screen.getByRole('button', { name: 'Arrêter' }));

  expect(await screen.findByText(/Écran allumé : 10 s reçues, dont 10 s de voix/)).toBeTruthy();
  expect(
    screen.getByText('Écran verrouillé : 20 s reçues, dont 0 s de voix et 20 s de micro muet.'),
  ).toBeTruthy();
  expect(screen.queryByText(/Il manque/)).toBeNull();
  expect(piste.stop).toHaveBeenCalled();
  expect(pause).toHaveBeenCalled();
});

it('un_micro_repris_ecran_verrouille_compte_comme_cache_et_dit_ce_qui_manque', async () => {
  entendu = signal(12, 0.1);
  await commencer();
  passerA('hidden', 10);
  vi.setSystemTime(Date.now() + 20_000);
  act(() => magneto.stop());

  expect(await screen.findByText(/Écran verrouillé : 2 s reçues, dont 2 s de voix/)).toBeTruthy();
  expect(screen.getByText(/Il manque 18 s sur 30 s/)).toBeTruthy();
});

it('un_micro_refuse_le_dit_et_arrete_le_bip', async () => {
  demander.mockRejectedValue(new DOMException('non', 'NotAllowedError'));
  render(<EssaiMicro />);
  fireEvent.click(screen.getByRole('button', { name: 'Commencer' }));

  expect((await screen.findByRole('alert')).textContent).toContain("n'est pas ouvert");
  expect(pause).toHaveBeenCalled();
});

it('quitter_l_ecran_rend_le_micro', async () => {
  const { unmount } = await commencer();
  unmount();
  await waitFor(() => expect(piste.stop).toHaveBeenCalled());
  expect(pause).toHaveBeenCalled();
});
