// @vitest-environment happy-dom
import { afterEach, expect, test, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllGlobals();
});

// Le vrai `fetch` de happy-dom chercherait un serveur sur le port 3000.
test('un_test_du_client_n_atteint_aucun_serveur', async () => {
  await expect(fetch('/api/moi')).rejects.toThrow(new TypeError('Failed to fetch'));
});

test('le_retrait_d_un_faux_serveur_ne_rend_pas_le_reseau', async () => {
  vi.stubGlobal('fetch', async () => new Response('faux'));
  expect(await (await fetch('/api/moi')).text()).toBe('faux');
  vi.unstubAllGlobals();
  await expect(fetch('/api/moi')).rejects.toThrow(new TypeError('Failed to fetch'));
});
