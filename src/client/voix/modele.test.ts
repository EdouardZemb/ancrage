// @vitest-environment happy-dom
import { createHash } from 'node:crypto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cachesFactices } from './caches.fixture.js';
import {
  descriptionGardee,
  effacerLeModele,
  ModeleAbime,
  modeleGarde,
  prendreLeModele,
} from './modele.js';

const OCTETS = new Uint8Array(3000).map((_, i) => i % 251);
const DESCRIPTION = {
  taille: OCTETS.length,
  empreinte: createHash('sha256').update(OCTETS).digest('hex'),
  jetons: '▁ 0\n',
};
/** Un serveur qui rend `octets`, en deux morceaux. */
const rendant = (octets: Uint8Array<ArrayBuffer>, status = 200) =>
  vi.fn(
    async () =>
      new Response(
        new ReadableStream({
          start(flux) {
            flux.enqueue(octets.slice(0, 1000));
            flux.enqueue(octets.slice(1000));
            flux.close();
          },
        }),
        { status },
      ),
  );

beforeEach(() => {
  vi.stubGlobal('caches', cachesFactices());
});
afterEach(() => {
  vi.unstubAllGlobals();
});

it('le_modele_se_prend_se_garde_et_s_efface', async () => {
  expect(await modeleGarde()).toBeUndefined();
  const parts: number[] = [];
  await prendreLeModele(DESCRIPTION, (part) => parts.push(part), rendant(OCTETS));
  expect(parts).toEqual([1 / 3, 1]);
  expect(await descriptionGardee()).toEqual(DESCRIPTION);
  const garde = await modeleGarde();
  expect(garde?.jetons).toBe(DESCRIPTION.jetons);
  expect(new Uint8Array(garde?.octets ?? new ArrayBuffer())).toEqual(OCTETS);
  await effacerLeModele();
  expect(await modeleGarde()).toBeUndefined();
});

it('un_modele_abime_ou_absent_n_est_pas_garde', async () => {
  const autre = OCTETS.slice().fill(7, 0, 1);
  const trop = new Uint8Array(3001);
  for (const recu of [autre, trop, OCTETS.slice(0, 2000)]) {
    await expect(prendreLeModele(DESCRIPTION, () => undefined, rendant(recu))).rejects.toThrow(
      ModeleAbime,
    );
  }
  await expect(prendreLeModele(DESCRIPTION, () => undefined, rendant(OCTETS, 404))).rejects.toThrow(
    '404',
  );
  expect(await modeleGarde()).toBeUndefined();
});
