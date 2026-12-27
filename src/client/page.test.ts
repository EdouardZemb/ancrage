import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

const DOSSIER = dirname(fileURLToPath(import.meta.url));
const PAGE = readFileSync(join(DOSSIER, 'index.html'), 'utf8');
const STYLES = readFileSync(join(DOSSIER, 'styles.css'), 'utf8');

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

it('la_page_n_ecrit_que_sa_marge_de_defilement_du_bas', () => {
  // La marge de défilement du haut est au relais du staging, qui la pose pour sa bande fixe : la
  // page n'écrit que celle du bas, la place gardée à la barre de réponse (U2-D14). Le raccourci
  // `scroll-padding` écraserait celle du haut.
  const marges = [...STYLES.matchAll(/scroll-padding[a-z-]*\s*:[^;]*;/g)].map(([regle]) => regle);
  expect(marges).toStrictEqual(['scroll-padding-bottom: var(--place-barre, 0px);']);
});

it('un_lien_ecrit_comme_un_bouton_ne_recoit_pas_de_hauteur_a_lui', () => {
  // La cible de 44 px est donnée lien par lien, là où il est seul sur sa ligne : dans une phrase,
  // un lien de 44 px écarterait les lignes (U2-D19). Le lien qui conteste une réponse refusée a sa
  // règle, sous un verdict.
  const regle = /\n\.linkbtn \{([^}]*)\}/.exec(STYLES)?.[1] ?? 'absente';
  expect(regle).toContain('padding: 2px;');
  expect(regle).not.toContain('height');
  expect(STYLES).toContain('.verdict > .linkbtn {\n  min-height: 2.75rem;\n}');
});
