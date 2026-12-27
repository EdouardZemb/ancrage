import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

const PAGE = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'index.html'), 'utf8');

it('la_page_dit_que_le_clavier_du_telephone_la_redimensionne', () => {
  // Sous `interactive-widget=resizes-content`, un navigateur qui connaît la déclaration réduit la
  // page à ce que laisse le clavier : ce qui tient au bas de l'écran reste au-dessus de lui
  // (U2-D16). `viewport-fit=cover` étend toujours la page sous les bords de l'écran.
  const declaration = /<meta\s+name="viewport"\s+content="([^"]*)"/.exec(PAGE)?.[1] ?? '';
  expect(declaration.split(',').map((morceau) => morceau.trim())).toStrictEqual([
    'width=device-width',
    'initial-scale=1',
    'viewport-fit=cover',
    'interactive-widget=resizes-content',
  ]);
});
