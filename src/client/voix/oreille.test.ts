// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cachesFactices } from './caches.fixture.js';
import type { Reponse } from './messages.js';
import { MicroRefuse, ouvrirLOreille } from './oreille.js';

const A_DIRE = { attendues: ['Gabel'], voisines: ['Kabel'] };

/** Ce que le worker factice répond, demande par demande. */
let repondre: (demande: { genre: string }) => object;
let arretes: number;
const pisteArretee = vi.fn();
let enregistreurs: { state: string; stop(): void }[];

beforeEach(async () => {
  repondre = ({ genre }) => (genre === 'juger' ? { entendu: 'juste' } : {});
  arretes = 0;
  enregistreurs = [];
  pisteArretee.mockClear();
  const caches = cachesFactices();
  vi.stubGlobal('caches', caches);
  const cache = await caches.open('ancrage-voix');
  await cache.put('/api/voix', Response.json({ taille: 1, empreinte: 'e', jetons: 'a 0' }));
  await cache.put('/api/voix/modele', new Response(new Uint8Array(1)));
  vi.stubGlobal(
    'Worker',
    class {
      onmessage?: (message: { data: Reponse }) => void;
      onerror?: () => void;
      postMessage({ rang, demande }: { rang: number; demande: { genre: string } }) {
        queueMicrotask(() => {
          const reponse = repondre(demande);
          if ('mort' in reponse) this.onerror?.();
          else this.onmessage?.({ data: { rang, ...reponse } });
        });
      }
      terminate() {
        arretes++;
      }
    },
  );
  vi.stubGlobal(
    'MediaRecorder',
    class {
      state = 'inactive';
      ondataavailable?: (evenement: { data: Blob }) => void;
      onstop?: () => void;
      constructor() {
        enregistreurs.push(this);
      }
      start() {
        this.state = 'recording';
      }
      stop() {
        this.state = 'inactive';
        this.ondataavailable?.({ data: new Blob(['son']) });
        this.onstop?.();
      }
    },
  );
  vi.stubGlobal(
    'OfflineAudioContext',
    class {
      constructor(_canaux: number, _duree: number, frequence: number) {
        expect(frequence).toBe(16000);
      }
      decodeAudioData = async () => ({ getChannelData: () => new Float32Array(3) });
    },
  );
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: { getUserMedia: vi.fn(async () => ({ getTracks: () => [{ stop: pisteArretee }] })) },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'mediaDevices');
});

it('chaque_reponse_a_son_enregistreur_et_le_micro_se_rend_a_la_fin', async () => {
  const oreille = await ouvrirLOreille();
  expect(await oreille.ecouter().juger(A_DIRE)).toBe('juste');
  const abandonnee = oreille.ecouter();
  abandonnee.abandonner();
  abandonnee.abandonner();
  expect(enregistreurs.map(({ state }) => state)).toEqual(['inactive', 'inactive']);
  expect(pisteArretee).not.toHaveBeenCalled();
  oreille.fermer();
  expect(pisteArretee).toHaveBeenCalledTimes(1);
  expect(arretes).toBe(1);
});

it('un_micro_refuse_se_distingue', async () => {
  vi.mocked(navigator.mediaDevices.getUserMedia).mockRejectedValue(new Error('refusé'));
  await expect(ouvrirLOreille()).rejects.toThrow(MicroRefuse);
});

it('un_modele_qui_ne_se_charge_pas_rend_le_micro', async () => {
  repondre = () => ({ erreur: 'mémoire' });
  await expect(ouvrirLOreille()).rejects.toThrow('mémoire');
  expect([pisteArretee.mock.calls.length, arretes]).toEqual([1, 1]);
  await caches.delete('ancrage-voix');
  await expect(ouvrirLOreille()).rejects.toThrow('modèle absent');
  expect(pisteArretee).toHaveBeenCalledTimes(2);
});

it('un_worker_qui_meurt_ne_laisse_aucune_reponse_en_attente', async () => {
  const oreille = await ouvrirLOreille();
  repondre = () => ({ mort: true });
  await expect(oreille.ecouter().juger(A_DIRE)).rejects.toThrow('arrêté');
});
