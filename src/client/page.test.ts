import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { BORD_ESTOMPE } from './cours/barre-d-onglets.js';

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

/** Les déclarations d'une règle, sans les retours à la ligne du formateur. */
function declarations(selecteur: string): string[] {
  const debut = STYLES.indexOf(`\n${selecteur} {\n`);
  expect(debut, selecteur).toBeGreaterThan(-1);
  return STYLES.slice(STYLES.indexOf('{', debut) + 1, STYLES.indexOf('\n}', debut))
    .split(';')
    .map((declaration) =>
      declaration.replace(/\s+/g, ' ').replace(/\( /g, '(').replace(/ \)/g, ')').trim(),
    )
    .filter((declaration) => declaration !== '');
}

const BORD_FIN = `#000 calc(100% - ${BORD_ESTOMPE}px), transparent`;
const BORD_DEBUT = `transparent, #000 ${BORD_ESTOMPE}px`;

// Le bord estompé de la barre d'onglets (U2-D24) : le masque a la largeur que compte le défilement
// qui arrête l'onglet choisi avant lui. Son préfixe d'abord : la règle sans préfixe gagne là où le
// navigateur la connaît.
it.each([
  ['fin', BORD_FIN],
  ['debut', BORD_DEBUT],
  ['debut fin', `${BORD_DEBUT}, ${BORD_FIN}`],
])(
  'le_masque_du_bord_%s_de_la_barre_d_onglets_a_la_largeur_que_compte_son_defilement',
  (etat, degrade) => {
    expect(declarations(`.tabs[data-estompe="${etat}"]`)).toStrictEqual([
      `-webkit-mask-image: linear-gradient(to right, ${degrade})`,
      `mask-image: linear-gradient(to right, ${degrade})`,
    ]);
  },
);

it('pendant_le_focus_du_clavier_la_barre_d_onglets_n_a_plus_de_masque', () => {
  expect(declarations('.tabs:has(:focus-visible)')).toStrictEqual([
    '-webkit-mask-image: none',
    'mask-image: none',
  ]);
  // Elle vient après les masques, de même poids qu'elle : c'est elle qui gagne.
  expect(STYLES.indexOf('.tabs:has(:focus-visible) {')).toBeGreaterThan(
    STYLES.indexOf('.tabs[data-estompe="debut fin"] {'),
  );
});

it('aucune_taille_de_texte_ne_descend_sous_12_px', () => {
  // Chaque taille qu'écrit la feuille, par `font` ou par `font-size`, en `rem` (16 px) ou en
  // pixels ; d'un `clamp`, toutes ses bornes (U2-D22). Le numéro d'un repère de schéma se compte
  // en unités de son dessin, pas en pixels de l'écran : il en fait 14 (U2-D23).
  const declarations = [...STYLES.matchAll(/^\s*(font(?:-size)?:[^;]*;)/gm)].map(([, d]) => d);
  expect(declarations.length).toBeGreaterThan(70);
  const petites = declarations.filter((declaration) =>
    [...declaration.matchAll(/(\d*\.?\d+)(rem|px)/g)].some(
      ([, nombre, unite]) => Number(nombre) * (unite === 'rem' ? 16 : 1) < 12,
    ),
  );
  expect(petites).toStrictEqual([]);
  expect(/\n\.mk text \{([^}]*)\}/.exec(STYLES)?.[1]).toContain('font: 700 14px var(--f-mono);');
  // Une taille écrite autrement échapperait à ce compte : la feuille n'emploie que `rem` et `px`,
  // et `vw` entre les deux bornes d'un `clamp`. Ni `em`, ni `pt`, ni `%`, ni mot-clé.
  const horsMesure = declarations.filter((declaration) => {
    const sansVariables = declaration.replace(/var\([^)]*\)/g, '');
    const unites = [...sansVariables.matchAll(/\d([a-z%]+)/g)].map(([, unite]) => unite);
    return (
      /\b(?:x{1,2}-small|small|smaller)\b/.test(sansVariables) ||
      unites.some(
        (unite) =>
          unite !== 'rem' && unite !== 'px' && !(unite === 'vw' && declaration.includes('clamp(')),
      )
    );
  });
  expect(horsMesure).toStrictEqual([]);
});

it('un_compteur_n_a_qu_une_taille_et_elle_fait_14_px', () => {
  // Onze écrans portent `.progressline` : une seule règle lui donne sa taille, 0,875 rem, avec la
  // ligne de l'examen ; les nombres de l'aperçu ont la leur, de même taille (U2-D22).
  const sansCommentaires = STYLES.replace(/\/\*[\s\S]*?\*\//g, '');
  const regles = [...sansCommentaires.matchAll(/\n([^{}\n][^{}]*?)\s*\{([^}]*)\}/g)]
    .map(([, selecteur, corps]) => ({ selecteur: selecteur.replace(/\s+/g, ' '), corps }))
    .filter(({ corps }) => /^\s*font(?:-size)?:/m.test(corps));
  const tailles = (nom: string) =>
    regles
      .filter(({ selecteur }) => selecteur.includes(nom))
      .map(({ selecteur, corps }) => [selecteur, /^\s*(font(?:-size)?:[^;]*;)/m.exec(corps)?.[1]]);
  expect(tailles('.progressline')).toStrictEqual([
    ['.progressline, .examenline', 'font: 500 0.875rem var(--f-mono);'],
  ]);
  expect(tailles('.examenline')).toStrictEqual(tailles('.progressline'));
  expect(tailles('.nombres')).toStrictEqual([['.meta.nombres', 'font-size: 0.875rem;']]);
});

it('aucun_moteur_de_recherche_n_est_invite_a_parcourir_l_application', () => {
  // Sans ce fichier, le serveur rendrait la page de l'application à `/robots.txt`.
  const regles = readFileSync(join(DOSSIER, 'public/robots.txt'), 'utf8')
    .split('\n')
    .filter((ligne) => ligne !== '' && !ligne.startsWith('#'));
  expect(regles).toStrictEqual(['User-agent: *', 'Disallow: /']);
});
