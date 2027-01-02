// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

/* Le lecteur des sons courts (LG3-D11), sur une interface audio factice : le test finit chaque son. */

class Source {
  buffer: unknown;
  onended?: () => void;
  connect = vi.fn();
  start = vi.fn();
  stop = vi.fn(() => this.onended?.());
}

const sources: Source[] = [];
const audio = {
  state: 'running',
  destination: {},
  resume: vi.fn(async () => {}),
  suspend: vi.fn(async () => {}),
  // Le navigateur vide le tampon qu'il décode.
  decodeAudioData: vi.fn(async (tampon: ArrayBuffer) => ({
    octets: [...new Uint8Array(structuredClone(tampon, { transfer: [tampon] }))],
  })),
  createBufferSource: () => {
    const source = new Source();
    sources.push(source);
    return source;
  },
  createBuffer: (_: number, longueur: number) => {
    const valeurs = new Float32Array(longueur);
    return { getChannelData: () => valeurs };
  },
};

let lecteur: typeof import('./lecteur.js');
const SON = Uint8Array.of(1, 2, 3);
const partie = async (rang: number) => {
  await vi.waitFor(() => expect(sources[rang]?.start).toHaveBeenCalled());
  return sources[rang];
};

beforeEach(async () => {
  sources.length = 0;
  audio.state = 'running';
  vi.stubGlobal(
    'AudioContext',
    class {
      constructor() {
        // biome-ignore lint/correctness/noConstructorReturn: chaque page a la même interface factice.
        return audio;
      }
    },
  );
  vi.resetModules();
  lecteur = await import('./lecteur.js');
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('le_meme_son_se_joue_deux_fois', async () => {
  for (const rang of [0, 1]) {
    const joue = lecteur.jouer(SON.subarray(1));
    const source = await partie(rang);
    expect(source.buffer).toEqual({ octets: [2, 3] });
    source.onended?.();
    expect(await joue).toBe(true);
  }
});

it('un_son_en_arrete_un_autre_et_taire_arrete_celui_qui_se_charge', async () => {
  const premier = lecteur.jouer(SON);
  await partie(0);
  const second = lecteur.jouer(SON);
  expect(await premier).toBe(false);
  lecteur.taire();
  expect(await second).toBe(false);
  expect(sources).toHaveLength(1);
});

it('un_son_attendu_se_joue_une_fois_charge_sauf_si_on_l_a_fait_taire', async () => {
  const charge = Promise.withResolvers<Uint8Array | undefined>();
  const joue = lecteur.jouer(charge.promise);
  const plusTard = Promise.withResolvers<Uint8Array | undefined>();
  charge.resolve(SON);
  (await partie(0)).onended?.();
  expect(await joue).toBe(true);
  const annule = lecteur.jouer(plusTard.promise);
  // La personne quitte l'écran, ou commence un examen, pendant le chargement.
  lecteur.taire();
  plusTard.resolve(SON);
  expect(await annule).toBe(false);
  expect(await lecteur.jouer(Promise.resolve(undefined))).toBe(false);
  expect(sources).toHaveLength(1);
});

it('sans_geste_le_son_ne_part_ni_maintenant_ni_plus_tard', async () => {
  vi.useFakeTimers();
  audio.state = 'suspended';
  audio.resume.mockReturnValueOnce(new Promise(() => {}));
  const joue = lecteur.jouer(SON);
  await vi.advanceTimersByTimeAsync(1000);
  expect(await joue).toBe(false);
  expect(sources).toHaveLength(0);
});

it('un_son_illisible_ou_une_page_sans_interface_audio_se_taisent', async () => {
  audio.decodeAudioData.mockRejectedValueOnce(new Error('illisible'));
  expect(await lecteur.jouer(SON)).toBe(false);
  vi.unstubAllGlobals();
  vi.resetModules();
  lecteur = await import('./lecteur.js');
  lecteur.reveiller();
  expect(await lecteur.jouer(SON)).toBe(false);
});

it('une_voix_faible_remonte_un_souffle_non', async () => {
  const niveau = async (rang: number, voix: number[]) => {
    void lecteur.jouerLaVoix(Float32Array.from(voix));
    const { buffer } = await partie(rang);
    return Math.max(...(buffer as AudioBuffer).getChannelData(0));
  };
  expect(await niveau(0, [0.1, -0.2])).toBeCloseTo(0.4);
  expect(await niveau(1, [0.01, 0])).toBeCloseTo(0.01);
});

it('l_interface_se_rendort_quand_rien_ne_joue_et_jamais_pendant_un_son', async () => {
  vi.useFakeTimers();
  audio.suspend.mockClear();
  lecteur.reveiller();
  await vi.advanceTimersByTimeAsync(3000);
  expect(audio.suspend).toHaveBeenCalledOnce();
  const joue = lecteur.jouer(SON);
  await vi.advanceTimersByTimeAsync(10);
  lecteur.reveiller();
  await vi.advanceTimersByTimeAsync(3000);
  expect(audio.suspend).toHaveBeenCalledOnce();
  sources[0].onended?.();
  await joue;
  await vi.advanceTimersByTimeAsync(3000);
  expect(audio.suspend).toHaveBeenCalledTimes(2);
});
