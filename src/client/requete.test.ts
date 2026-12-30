import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { requeteLimitee, SILENCE_MAX_MS, SilenceDuServeur } from './requete.js';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

/** Un corps dont chaque morceau arrive `ecart` ms après le précédent ; il ne finit que si `fini`. */
function corpsLent(morceaux: readonly string[], ecart: number, fini: boolean): ReadableStream {
  return new ReadableStream({
    async start(flux) {
      for (const morceau of morceaux) {
        await new Promise((resolve) => setTimeout(resolve, ecart));
        flux.enqueue(new TextEncoder().encode(morceau));
      }
      if (fini) flux.close();
    },
  });
}

const texte = (octets: Uint8Array) => new TextDecoder().decode(octets);

/** Une réponse qui ne vient jamais, et le signal que la requête a reçu. */
function muet() {
  const vu: { signal?: AbortSignal | null } = {};
  const recuperer = (_: unknown, init?: RequestInit) => {
    vu.signal = init?.signal;
    // Il ignore le signal : l'attente ne doit pas dépendre de lui.
    return new Promise<Response>(() => {});
  };
  return { recuperer: recuperer as typeof fetch, vu };
}

it('abandonne_une_requete_sans_reponse_au_bout_de_la_limite_et_pas_avant', async () => {
  const { recuperer, vu } = muet();
  const issue = vi.fn();
  requeteLimitee(recuperer, '/api/moi').then(issue, issue);
  await vi.advanceTimersByTimeAsync(SILENCE_MAX_MS - 1);
  expect(issue).not.toHaveBeenCalled();
  expect(vu.signal?.aborted).toBe(false);
  await vi.advanceTimersByTimeAsync(1);
  expect(issue).toHaveBeenCalledWith(expect.any(SilenceDuServeur));
  expect(vu.signal?.aborted).toBe(true);
});

it('prend_la_limite_de_l_appelant', async () => {
  const issue = vi.fn();
  requeteLimitee(muet().recuperer, '/api/moi', {}, 8000).then(issue, issue);
  await vi.advanceTimersByTimeAsync(7999);
  expect(issue).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(issue).toHaveBeenCalledWith(expect.any(SilenceDuServeur));
});

it('laisse_a_un_envoi_le_temps_de_monter_ses_octets', async () => {
  const issue = vi.fn();
  const body = 'x'.repeat(40_000);
  requeteLimitee(muet().recuperer, '/api/x', { method: 'POST', body }).then(issue, issue);
  await vi.advanceTimersByTimeAsync(SILENCE_MAX_MS + 9999);
  expect(issue).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(issue).toHaveBeenCalledWith(expect.any(SilenceDuServeur));
});

it('lit_jusqu_au_bout_un_corps_lent_mais_qui_arrive', async () => {
  const morceaux = ['un ', 'cours ', 'qui ', 'arrive'];
  const reponse = new Response(corpsLent(morceaux, SILENCE_MAX_MS - 1, true));
  const { lire } = await requeteLimitee(async () => reponse, '/api/cours/x');
  const lu = lire();
  await vi.advanceTimersByTimeAsync(4 * SILENCE_MAX_MS);
  expect(texte(await lu)).toBe('un cours qui arrive');
  expect(vi.getTimerCount()).toBe(0);
});

it('abandonne_un_corps_qui_s_arrete_en_route', async () => {
  const reponse = new Response(corpsLent(['un '], 10, false));
  const { lire } = await requeteLimitee(async () => reponse, '/api/cours/x');
  const issue = vi.fn();
  lire().then(issue, issue);
  await vi.advanceTimersByTimeAsync(10 + SILENCE_MAX_MS - 1);
  expect(issue).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(issue).toHaveBeenCalledWith(expect.any(SilenceDuServeur));
});

it('rend_une_reponse_sans_corps_et_ne_laisse_aucun_minuteur', async () => {
  const { reponse, lire } = await requeteLimitee(
    async () => new Response(null, { status: 204 }),
    '/api/cours/x',
  );
  expect(vi.getTimerCount()).toBe(0);
  expect(reponse.status).toBe(204);
  expect((await lire()).length).toBe(0);
});

it('laisse_passer_l_echec_du_reseau_sans_minuteur', async () => {
  const echec = new TypeError('Failed to fetch');
  await expect(
    requeteLimitee(async () => {
      throw echec;
    }, '/api/moi'),
  ).rejects.toBe(echec);
  expect(vi.getTimerCount()).toBe(0);
});
