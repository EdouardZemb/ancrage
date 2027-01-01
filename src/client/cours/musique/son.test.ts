// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import {
  ECHANTILLONS_PAR_S,
  echantillons,
  fichierDuSon,
  frequence,
  jouer,
  NOIRES_PAR_MINUTE,
  taire,
} from './son.js';

afterEach(() => vi.restoreAllMocks());

const noire = (60 / NOIRES_PAR_MINUTE) * ECHANTILLONS_PAR_S;

/** Le nombre de fois où le signal passe de négatif à positif dans `[de, a[`. */
function montees(signal: Int16Array, de: number, a: number): number {
  let n = 0;
  for (let i = Math.max(1, Math.round(de)); i < Math.round(a); i++) {
    if (signal[i - 1] < 0 && signal[i] >= 0) n++;
  }
  return n;
}

it('une_hauteur_a_sa_frequence_le_la_a_440', () => {
  expect(frequence(69)).toBe(440);
  expect(frequence(81)).toBeCloseTo(880);
  expect(frequence(57)).toBeCloseTo(220);
  expect(frequence(60)).toBeCloseTo(261.63, 1);
});

it('une_note_dure_sa_duree_au_tempo_fixe_plus_une_resonance', () => {
  expect(NOIRES_PAR_MINUTE).toBe(72);
  const une = echantillons([{ debut: 0, duree: 1, hauteur: 69 }]);
  expect(une.length).toBe(Math.ceil(noire + 0.25 * ECHANTILLONS_PAR_S));
  const deux = echantillons([{ debut: 0, duree: 2, hauteur: 69 }]);
  expect(deux.length).toBe(Math.ceil(2 * noire + 0.25 * ECHANTILLONS_PAR_S));
});

it('une_note_sonne_a_sa_hauteur', () => {
  // Un la de 440 Hz pendant une noire : 440 montées par seconde, à une près par tranche.
  const la = echantillons([{ debut: 0, duree: 1, hauteur: 69 }]);
  expect(montees(la, 0.1 * noire, 0.1 * noire + ECHANTILLONS_PAR_S / 2)).toBeGreaterThanOrEqual(
    219,
  );
  expect(montees(la, 0.1 * noire, 0.1 * noire + ECHANTILLONS_PAR_S / 2)).toBeLessThanOrEqual(221);
  // Une octave plus bas : deux fois moins.
  const grave = echantillons([{ debut: 0, duree: 1, hauteur: 57 }]);
  expect(montees(grave, 0.1 * noire, 0.1 * noire + ECHANTILLONS_PAR_S / 2)).toBeGreaterThanOrEqual(
    109,
  );
  expect(montees(grave, 0.1 * noire, 0.1 * noire + ECHANTILLONS_PAR_S / 2)).toBeLessThanOrEqual(
    111,
  );
});

it('une_note_commence_a_sa_place_sans_claquer_et_s_eteint', () => {
  const signal = echantillons([
    { debut: 0, duree: 1, hauteur: 60 },
    { debut: 2, duree: 1, hauteur: 64 },
  ]);
  const sommet = (de: number, a: number) =>
    signal.slice(Math.round(de), Math.round(a)).reduce((max, x) => Math.max(max, Math.abs(x)), 0);
  expect(signal[0]).toBe(0);
  expect(Math.abs(signal[1])).toBeLessThan(600);
  expect(sommet(0, noire)).toBeGreaterThan(20000);
  // Entre les deux notes, passé la résonance de la première : le silence.
  expect(sommet(1.5 * noire, 2 * noire - 1)).toBe(0);
  expect(sommet(2 * noire, 3 * noire)).toBeGreaterThan(20000);
  expect(Math.abs(signal[signal.length - 1])).toBeLessThan(200);
});

it('un_accord_ne_sature_pas_et_une_note_seule_s_entend_autant', () => {
  const sommet = (signal: Int16Array) => signal.reduce((max, x) => Math.max(max, Math.abs(x)), 0);
  const accord = [48, 52, 55, 60, 64].map((hauteur) => ({ debut: 0, duree: 2, hauteur }));
  expect(sommet(echantillons(accord))).toBe(Math.round(0.8 * 32767));
  expect(sommet(echantillons([{ debut: 0, duree: 2, hauteur: 60 }]))).toBe(Math.round(0.8 * 32767));
});

it('sans_son_le_fichier_est_un_court_silence', () => {
  const rien = echantillons([]);
  expect(rien.length).toBe(Math.ceil(0.25 * ECHANTILLONS_PAR_S));
  expect(rien.every((x) => x === 0)).toBe(true);
});

it('le_fichier_est_un_wav_mono_a_la_cadence_du_calcul', async () => {
  const fichier = fichierDuSon([{ debut: 0, duree: 1, hauteur: 69 }]);
  expect(fichier.type).toBe('audio/wav');
  const vue = new DataView(await fichier.arrayBuffer());
  expect(vue.getUint32(24, true)).toBe(ECHANTILLONS_PAR_S);
  expect(vue.getUint16(22, true)).toBe(1);
  expect(vue.byteLength).toBe(44 + 2 * Math.ceil(noire + 0.25 * ECHANTILLONS_PAR_S));
});

it('un_seul_lecteur_joue_tous_les_extraits_et_dit_si_le_navigateur_refuse', async () => {
  const lecteurs: HTMLAudioElement[] = [];
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(function (
    this: HTMLAudioElement,
  ) {
    lecteurs.push(this);
    return Promise.resolve();
  });
  const pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  const revoquer = vi.spyOn(URL, 'revokeObjectURL');
  const fichier = fichierDuSon([{ debut: 0, duree: 1, hauteur: 69 }]);

  expect(await jouer(fichier)).toBe(true);
  const premiere = lecteurs[0].src;
  expect(premiere).toMatch(/^blob:/);
  expect(await jouer(fichier)).toBe(true);
  expect(lecteurs[1]).toBe(lecteurs[0]);
  expect(lecteurs[1].src).not.toBe(premiere);
  expect(revoquer).toHaveBeenCalledWith(premiere);

  play.mockImplementation(() => Promise.reject(new DOMException('refusé', 'NotAllowedError')));
  expect(await jouer(fichier)).toBe(false);

  taire();
  expect(pause).toHaveBeenCalledTimes(1);
});
