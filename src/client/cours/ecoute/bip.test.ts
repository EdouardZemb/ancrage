import { createHash } from 'node:crypto';
import { expect, it } from 'vitest';
import { bip, NOTES_SU } from './bip.js';

it('le_bip_est_le_meme_fichier_qu_avant_le_partage_de_l_ecriture_wav', async () => {
  const fichier = bip(NOTES_SU);
  const octets = Buffer.from(await fichier.arrayBuffer());
  expect(fichier.type).toBe('audio/wav');
  expect(octets.length).toBe(7724);
  // L'empreinte du fichier d'avant le lot MU1, calculée sur le code d'alors.
  expect(createHash('sha256').update(octets).digest('hex')).toBe(
    'a5ac5a0ac6a470971c5c715e08df5b96ffd3d38a233762be0fcbd991c69408ea',
  );
});
