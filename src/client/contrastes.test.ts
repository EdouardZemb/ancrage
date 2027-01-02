/*
 * Le contraste des textes (L1-D2) : ce test lit `styles.css` et mesure chaque texte sur son fond,
 * dans les deux modes, au seuil AA de WCAG 1.4.3 (4,5:1). Une règle qui pose le texte et le fond se
 * mesure sur sa paire ; une règle qui ne pose que le texte, sur le fond de page et sur la surface ;
 * une règle qui ne pose que le fond est dans `TEXTES_PORTES`, avec les textes qu'elle porte.
 * Un contrôle désactivé, pâli par `opacity`, n'est pas tenu au seuil.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ICI = dirname(fileURLToPath(import.meta.url));
const CSS = readFileSync(join(ICI, 'styles.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

const SEUIL = 4.5;

interface Regle {
  selecteur: string;
  declarations: Map<string, string>;
}

/** Les règles sans bloc imbriqué ; celles d'un `@media` y sont, avec leur seul sélecteur. */
const REGLES: Regle[] = [...CSS.matchAll(/([^{};]+)\{([^{}]*)\}/g)].map(([, selecteur, corps]) => ({
  selecteur: selecteur.trim().replace(/\s+/g, ' '),
  declarations: new Map(
    corps
      .split(';')
      .filter((ligne) => ligne.includes(':'))
      .map((ligne) => {
        const [nom, ...valeur] = ligne.split(':');
        return [nom.trim(), valeur.join(':').trim()];
      }),
  ),
}));

/** Les couleurs d'un bloc de jetons : `--accent` donne `#0a7280`. */
function jetonsDe(selecteur: string): Map<string, string> {
  const regle = REGLES.find((r) => r.selecteur === selecteur);
  if (regle === undefined) throw new Error(`Bloc de jetons absent : ${selecteur}`);
  return new Map([...regle.declarations].filter(([, valeur]) => /^#[0-9a-f]{6}$/.test(valeur)));
}

const CLAIR = jetonsDe(':root');
const SOMBRE = jetonsDe(':root[data-theme="dark"]');
const MODES = [
  ['clair', CLAIR],
  ['sombre', SOMBRE],
] as const;

/** La luminance relative d'une couleur `#rrggbb` (WCAG 2.2). */
function luminance(couleur: string): number {
  const [r, v, b] = [1, 3, 5]
    .map((i) => Number.parseInt(couleur.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * v + 0.0722 * b;
}

function contraste(a: string, b: string): number {
  const [claire, foncee] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (claire + 0.05) / (foncee + 0.05);
}

/** Le jeton d'une valeur `var(--…)`, ou `undefined`. */
const jeton = (valeur: string | undefined): string | undefined =>
  /^var\((--[a-z0-9-]+)\)$/.exec(valeur ?? '')?.[1];

const fondDe = ({ declarations }: Regle): string | undefined =>
  declarations.get('background') ?? declarations.get('background-color');

/** Les fonds sans texte à eux : une barre, un trait, un état désactivé que `opacity` pâlit. */
const SANS_TEXTE = [
  '.chap .bar',
  '.vient .dues',
  '.vient .neuves',
  '.days div',
  '.days div.zero',
  '.piste',
  '.projection .a-l-examen',
  '.projection .en-plus',
  '.projection :is(.sues, .tient)',
];

const TOUS_LES_TEXTES = ['--ink', '--muted', '--accent'];

/** Ce qu'une règle qui ne pose que son fond porte comme textes, par héritage ou imbrication. */
const TEXTES_PORTES: Record<string, string[]> = {
  '.menu a': ['--accent', '--muted'],
  '.nouveautes': ['--ink', '--accent'],
  '.accole[aria-pressed="true"]': ['--ink'],
  '.lien-genere': ['--ink'],
  '.stat': ['--ink', '--muted'],
  // La barre de réponse, sur le fond de la page : le texte d'un bouton sans fond (« Nochmals »).
  '.barre-reponse.au-bas': ['--ink'],
  '.card': [...TOUS_LES_TEXTES, '--good', '--bad'],
  '.pretest, .done': [...TOUS_LES_TEXTES, '--good', '--bad'],
  '.options button.right': ['--ink', '--muted'],
  '.options button.wrong': ['--ink', '--muted'],
  '.options button.sel': ['--ink', '--muted'],
  '.options.sansfaute button.sel': ['--ink', '--muted'],
  '.etapes .faite': ['--ink'],
  '.seg.cur': ['--ink', '--muted'],
  '.confirm': ['--ink'],
  // Corriger une carte (ADR-0024) : ses deux textes en conflit, son en-tête, ses corrections.
  '.conflit': ['--ink'],
  '.corriger > header': ['--ink'],
  '.mots > header': ['--ink'],
  '.siennes > li': ['--ink', '--muted'],
  '.report': ['--ink', '--muted'],
  '.report .tk.cur': ['--ink'],
  '.tache': [...TOUS_LES_TEXTES, '--good', '--bad'],
  '.pastille': ['--ink'],
  '.trou[aria-pressed="true"]': ['--ink'],
  '.phrase.right': TOUS_LES_TEXTES,
  '.phrase.wrong': TOUS_LES_TEXTES,
  '.terme.ok': ['--ink'],
  '.terme.ko': ['--ink'],
  '.zone.ok': TOUS_LES_TEXTES,
  '.zone.ko': TOUS_LES_TEXTES,
};

/** Les textes posés sur le fond d'une autre règle : un verdict, un repère de schéma. */
const IMBRIQUES: [texte: string, fond: string, ou: string][] = [
  ...['--good-soft', '--warn-soft', '--bad-soft'].flatMap((fond): [string, string, string][] =>
    TOUS_LES_TEXTES.map((texte) => [texte, fond, '.verdict']),
  ),
  ['--ink', '--accent-soft', '.clickable .mk:hover'],
  // Les couleurs écrites en ligne : les groupes d'une Prüfung, la note de Fortschritt.
  ...['--good', '--bad'].map((texte): [string, string, string] => [texte, '--bg', 'en ligne']),
];

const avecTexte = REGLES.filter(({ declarations }) => declarations.has('color'));
const fondSeul = REGLES.filter((regle) => {
  const fond = jeton(fondDe(regle));
  return fond !== undefined && !regle.declarations.has('color');
}).filter(({ selecteur }) => !SANS_TEXTE.includes(selecteur));

/** Un repère de schéma, dans chacun de ses états : son numéro (`fill` du texte) sur son disque. */
const REPERES = ['.mk', '.mk.cur', '.mk.ok', '.mk.ko'].map((etat): [string, string, string] => {
  const remplissage = (forme: string) =>
    jeton(
      REGLES.find(({ selecteur }) => selecteur === `${etat} ${forme}`)?.declarations.get('fill'),
    ) ?? `${etat} ${forme} sans fill`;
  return [remplissage('text'), remplissage('circle'), etat];
});

/** Toutes les paires à mesurer, chacune avec la règle d'où elle vient. */
function paires(): [texte: string, fond: string, ou: string][] {
  const posees = avecTexte.flatMap((regle): [string, string, string][] => {
    const texte = jeton(regle.declarations.get('color'));
    if (texte === undefined) return [];
    const fond = jeton(fondDe(regle));
    const fonds = fond === undefined ? ['--bg', '--surface'] : [fond];
    return fonds.map((f) => [texte, f, regle.selecteur]);
  });
  const portees = fondSeul.flatMap((regle) =>
    (TEXTES_PORTES[regle.selecteur] ?? []).map((texte): [string, string, string] => [
      texte,
      jeton(fondDe(regle)) as string,
      regle.selecteur,
    ]),
  );
  return [...posees, ...portees, ...REPERES, ...IMBRIQUES];
}

describe('contrastes', () => {
  it('le_calcul_est_celui_de_wcag', () => {
    expect(contraste('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contraste('#777777', '#ffffff')).toBeCloseTo(4.48, 2);
  });

  it.each(MODES)('chaque_texte_est_a_4_5_au_moins_en_mode_%s', (_mode, jetons) => {
    const trouvees = paires();
    expect(trouvees.length).toBeGreaterThan(80);
    const trop_pales = trouvees.flatMap(([texte, fond, ou]) => {
      const [a, b] = [jetons.get(texte), jetons.get(fond)];
      if (a === undefined || b === undefined) return [`${ou} : jeton inconnu, ${texte} ou ${fond}`];
      const mesure = contraste(a, b);
      return mesure < SEUIL ? [`${ou} : ${texte} sur ${fond}, ${mesure.toFixed(2)}`] : [];
    });
    expect([...new Set(trop_pales)]).toEqual([]);
  });

  it('une_couleur_de_texte_est_un_jeton_ou_heritee', () => {
    const autres = avecTexte.filter(({ declarations }) => {
      const couleur = declarations.get('color');
      return couleur !== 'inherit' && jeton(couleur) === undefined;
    });
    expect(autres.map(({ selecteur }) => selecteur)).toEqual([]);
  });

  it('un_fond_en_couleur_est_un_jeton', () => {
    const autres = REGLES.filter((regle) => {
      const fond = fondDe(regle);
      return fond !== undefined && fond !== 'none' && jeton(fond) === undefined;
    });
    expect(autres.map(({ selecteur }) => selecteur)).toEqual([]);
  });

  it('une_couleur_de_texte_en_ligne_est_connue_de_la_liste', () => {
    const fichiers = readdirSync(ICI, { recursive: true, encoding: 'utf8' })
      .filter((nom) => nom.endsWith('.tsx') && !nom.endsWith('.test.tsx'))
      .filter((nom) => /[{\s,]color:/.test(readFileSync(join(ICI, nom), 'utf8')))
      .map((nom) => nom.replaceAll('\\', '/'));
    expect(fichiers.sort()).toEqual(['cours/onglets/Examen.tsx', 'cours/onglets/Progression.tsx']);
  });

  it('un_fond_sans_texte_dit_les_textes_qu_il_porte', () => {
    expect([...new Set(fondSeul.map(({ selecteur }) => selecteur))].sort()).toEqual(
      Object.keys(TEXTES_PORTES).sort(),
    );
  });

  it('les_deux_blocs_du_mode_sombre_sont_les_memes', () => {
    expect(jetonsDe(':root:not([data-theme="light"])')).toEqual(SOMBRE);
    expect(SOMBRE.size).toBe(CLAIR.size);
  });

  it('le_texte_d_invite_d_un_champ_n_est_pas_celui_du_navigateur', () => {
    const invite = REGLES.find(({ selecteur }) => selecteur === '::placeholder');
    expect(invite?.declarations.get('color')).toBe('var(--muted)');
    // Firefox pâlit le texte d'invite tant que l'opacité n'est pas dite.
    expect(invite?.declarations.get('opacity')).toBe('1');
  });
});
