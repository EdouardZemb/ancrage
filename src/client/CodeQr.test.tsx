// @vitest-environment happy-dom
import { render, screen } from '@testing-library/preact';
import { encode } from 'uqr';
import { expect, it } from 'vitest';
import { CodeQr } from './CodeQr.js';

const LIEN = 'https://ancrage.test/lien/Zm9vYmFyLWV4ZW1wbGUtaW52ZW50ZQ';

it('le_code_qr_dessine_chaque_module_noir_du_lien_et_garde_sa_marge', () => {
  render(<CodeQr texte={LIEN} nom="Code" />);
  const image = screen.getByRole('img', { name: 'Code' });

  // Le dessin, relu module par module.
  const { data } = encode(LIEN, { ecc: 'M', border: 0 });
  const cote = data.length + 8;
  expect(image.getAttribute('viewBox')).toBe(`0 0 ${cote} ${cote}`);
  const lu = Array.from({ length: cote }, () => Array<boolean>(cote).fill(false));
  for (const [, x, y, n] of (image.querySelector('path')?.getAttribute('d') ?? '').matchAll(
    /M(\d+) (\d+)h(\d+)v1h-\d+z/g,
  )) {
    for (let i = 0; i < Number(n); i++) (lu[Number(y)] as boolean[])[Number(x) + i] = true;
  }
  const attendu = lu.map((ligne, y) => ligne.map((_, x) => data[y - 4]?.[x - 4] ?? false));
  expect(lu).toEqual(attendu);
});
