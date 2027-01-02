import { expect, it } from 'vitest';
import type { Cours, ModuleCartes } from '../contenu/modele.js';
import {
  cheminDuSon,
  cleDuChemin,
  cleDuSon,
  sonsDuCours,
  sonsParTexte,
  sonsParUnite,
  themeDit,
} from './sons.js';

const carte = (id: string, recto: string, verso: string) => ({
  id,
  type: 'k',
  recto,
  verso,
  statut: 'source' as const,
});

const MODULE: ModuleCartes = {
  type: 'cartes',
  id: 'm1',
  numero: 1,
  titre: 'Geräte / Werkzeug · Teil 1',
  fichier: 'essai/cartes.yaml',
  cartes: [carte('c1', 'Kelle', 'Löffel für Suppe'), carte('c2', 'Kd.', 'Topf ohne Deckel')],
};

function cours(sons?: readonly string[], langue = 'de'): Cours {
  return {
    id: 'x1',
    dossier: 'essai',
    titre: 'Essai',
    langue,
    typesDeCarte: { k: 'Gerät' },
    leitner: { intervalles: [0, 1, 2, 4, 8, 16], nouvellesParSeance: 5 },
    modules: [MODULE],
    ...(sons === undefined ? {} : { sons: new Set(sons) }),
  };
}

const ALLEMANDE = 'de_DE-thorsten-high';
const FRANCAISE = 'fr_FR-siwis-medium';
const KELLE = cleDuSon('Kelle.');
const GERAETE = cleDuSon('Geräte.');
const SUPPE = cleDuSon('Löffel für Suppe.');

it('la clé ne change que si le texte dit change', () => {
  // Des valeurs figées : une empreinte modifiée orphelinerait tous les sons déjà fabriqués.
  expect(KELLE).toBe('b0d7f2b6b25049f3');
  expect(cleDuSon('')).toBe('a4f94610d32873fb');
  expect(new Set([KELLE, SUPPE, cleDuSon('Kelle'), cleDuSon('kelle.')]).size).toBe(4);
});

it('un son se range par sa clé, et seul ce nom est celui d’un son', () => {
  const chemin = cheminDuSon('essai', KELLE);
  expect(chemin).toBe(`essai/sons/${KELLE}.mp3`);
  expect(cleDuChemin(chemin)).toBe(KELLE);
  for (const autre of [
    `sons/${KELLE}.mp3`,
    `a/essai/sons/${KELLE}.mp3`,
    `essai/${KELLE}.mp3`,
    `essai/sons/${KELLE}.mp3.yaml`,
    `essai/sons/${KELLE}xmp3`,
    `essai/sons/${KELLE}0.mp3`,
    `essai/sons/${KELLE.slice(1)}.mp3`,
    `essai/sons/${KELLE.toUpperCase().replace(/\d/g, 'A')}.mp3`,
  ]) {
    expect(cleDuChemin(autre)).toBeUndefined();
  }
});

it('le cours dit les sons à fabriquer et ceux en trop', () => {
  const neuf = sonsDuCours(cours());
  // Les deux sens de `c1` partagent leurs textes ; `c2` ne se dit pas, son verso n'est pas demandé.
  expect([...neuf.attendus]).toEqual([
    [GERAETE, { texte: 'Geräte.', voix: ALLEMANDE }],
    [KELLE, { texte: 'Kelle.', voix: ALLEMANDE }],
    [SUPPE, { texte: 'Löffel für Suppe.', voix: ALLEMANDE }],
  ]);
  expect(neuf.manquants).toEqual([GERAETE, KELLE, SUPPE]);
  expect(neuf.enTrop).toEqual([]);

  const entame = sonsDuCours(cours([KELLE, '0123456789abcdef']));
  expect(entame.manquants).toEqual([GERAETE, SUPPE]);
  expect(entame.enTrop).toEqual(['0123456789abcdef']);

  expect(sonsDuCours(cours(undefined, 'fr')).attendus.size).toBe(0);
});

it('les_cles_se_lisent_par_unite_sans_celles_qui_ne_se_disent_pas', () => {
  const cles = sonsParUnite(cours());
  // « Kd. » ne se dit pas : ni la carte, ni son inverse.
  expect([...cles.keys()]).toEqual(['c1', 'c1:inverse']);
  expect(cles.get('c1')).toEqual({
    theme: GERAETE,
    question: cleDuSon('Kelle.'),
    reponse: cleDuSon('Löffel für Suppe.'),
  });
  // Un verso qui ne se dit pas tait la carte autant qu'un recto.
  const muet = { ...MODULE, cartes: [carte('c3', 'Topf', 'Kd.')] };
  expect(sonsParUnite({ ...cours(), modules: [muet] }).size).toBe(0);
  expect(cles.get('c1:inverse')?.question).toBe(cleDuSon('Löffel für Suppe.'));
  expect(sonsParUnite(cours([], 'fr')).size).toBe(0);
});

it('un_theme_est_le_debut_du_titre_du_chapitre', () => {
  expect(themeDit('Geräte / Werkzeug · Teil 1', 'de')).toBe('Geräte.');
  expect(themeDit('Töpfe · Teil 2', 'de')).toBe('Töpfe.');
  expect(themeDit('Koch-/Backgeräte', 'de')).toBe('Koch-, Backgeräte.');
  expect(themeDit('Geräte', 'fr')).toBeUndefined();
});

it('un_theme_qui_ne_se_dit_pas_laisse_la_carte_s_ecouter', () => {
  const sansTheme = { ...cours(), modules: [{ ...MODULE, titre: '★ · Teil 1' }] };
  expect(sonsParUnite(sansTheme).get('c1')).toEqual({ question: KELLE, reponse: SUPPE });
  expect([...sonsDuCours(sansTheme).attendus.keys()]).toEqual([KELLE, SUPPE]);
});

it('un_cours_de_langue_dit_chaque_cote_dans_sa_langue', () => {
  const cartes = [carte('c1', 'Ich male.', 'Je peins.'), carte('c2', 'Kelle', '★')];
  const langue = (langueApprise: 'de' | 'fr', liste = cartes): Cours => ({
    ...cours(undefined, langueApprise === 'de' ? 'fr' : 'de'),
    langueApprise,
    modules: [{ ...MODULE, cartes: liste }],
  });
  const allemand = cleDuSon('Ich male.');
  const francais = cleDuSon('Je peins.', 'fr');
  expect(francais).not.toBe(cleDuSon('Je peins.'));

  // Ni thème annoncé, ni son pour la carte dont un côté ne se dit pas.
  const cles = sonsParUnite(langue('de'));
  expect([...cles]).toEqual([
    ['c1', { question: allemand, reponse: francais }],
    ['c1:inverse', { question: francais, reponse: allemand }],
  ]);
  // Ses mots viennent après ses cartes (LG3).
  expect([...sonsDuCours(langue('de')).attendus].slice(0, 3)).toEqual([
    [allemand, { texte: 'Ich male.', voix: ALLEMANDE }],
    [francais, { texte: 'Je peins.', voix: FRANCAISE }],
    [cleDuSon('Ich.'), { texte: 'Ich.', voix: ALLEMANDE }],
  ]);

  // Un cours d'anglais a la voix anglaise, et celle de son interface (LG2-D6).
  const anglaise = [carte('c1', 'I paint.', 'Je peins.')];
  const enFrancais = { ...langue('de', anglaise), langueApprise: 'en' as const };
  const anglais = cleDuSon('I paint.', 'en');
  expect([...sonsDuCours(enFrancais).attendus].slice(0, 2)).toEqual([
    [anglais, { texte: 'I paint.', voix: 'en_US-ljspeech-high' }],
    [francais, { texte: 'Je peins.', voix: FRANCAISE }],
  ]);
  const enAllemand = {
    ...enFrancais,
    langue: 'de',
    modules: langue('fr', [carte('c1', 'I paint.', 'Ich male.')]).modules,
  };
  expect(sonsParUnite(enAllemand).get('c1')).toEqual({ question: anglais, reponse: allemand });

  // Dans l'autre sens, le recto est en français et le verso en allemand.
  const envers = langue('fr', [carte('c1', 'Je peins.', 'Ich male.')]);
  expect(sonsParUnite(envers).get('c1')).toEqual({ question: francais, reponse: allemand });
});

const KERSTIN = 'de_DE-kerstin-medium';
const annote = (id: string, texte: string) => ({
  id,
  titre: id,
  texte,
  statut: 'source' as const,
  segments: [{ texte }],
  questions: [],
});

/** Un cours d'allemand pour francophone, avec ces textes annotés et aucune carte. */
function coursDeTextes(textes: ReturnType<typeof annote>[], sons?: readonly string[]): Cours {
  const module = {
    type: 'texte-annote' as const,
    id: 'm2',
    fichier: 'essai/textes.yaml',
    titre: 'Textes',
    reussite: 0.6,
    textes,
  };
  return { ...cours(sons, 'fr'), langueApprise: 'de', modules: [module] };
}

it('dans un dialogue, deux voix se répondent, et un autre texte n’a que celle des cartes', () => {
  const { attendus } = sonsDuCours(
    coursDeTextes([
      annote('t1', '— Der Topf? — Hier. — Danke.'),
      annote('t2', 'Der Löffel ist neu.'),
    ]),
  );
  expect([...attendus.values()].slice(0, 4)).toEqual([
    { texte: 'Der Topf?', voix: KERSTIN },
    { texte: 'Hier.', voix: ALLEMANDE },
    { texte: 'Danke.', voix: KERSTIN },
    { texte: 'Der Löffel ist neu.', voix: ALLEMANDE },
  ]);
});

it('un dialogue anglais a ses deux voix, et une langue sans seconde voix garde la sienne', () => {
  const voix = (langueApprise: 'en' | 'fr', texte: string) => {
    const autre: Cours = { ...coursDeTextes([annote('t1', texte)]), langueApprise };
    return [...sonsDuCours(autre).attendus.values()].slice(0, 2).map((son) => son.voix);
  };
  expect(voix('en', '— The pot? — Here it is.')).toEqual([
    'en_US-norman-medium',
    'en_US-ljspeech-high',
  ]);
  expect(voix('fr', '— Le pot ? — Il est là.')).toEqual([FRANCAISE, FRANCAISE]);
});

it('hors d’un cours de langue, un texte annoté ne demande aucun son', () => {
  const { langueApprise: _, ...sansLangue } = coursDeTextes([annote('t1', 'Der Topf ist da.')]);
  expect(sonsDuCours({ ...sansLangue, langue: 'de' }).attendus.size).toBe(0);
  expect(sonsParTexte({ ...sansLangue, langue: 'de' }).size).toBe(0);
});

it('un texte s’écoute en entier ou pas du tout', () => {
  const texte = '— Der Topf? — Hier.';
  const cles = [cleDuSon('Der Topf?', 'de', true), cleDuSon('Hier.')];
  expect(sonsParTexte(coursDeTextes([annote('t1', texte)], cles))).toEqual(new Map([['t1', cles]]));
  expect(sonsParTexte(coursDeTextes([annote('t1', texte)], [cles[0]])).size).toBe(0);
  expect(sonsParTexte(coursDeTextes([annote('t1', texte)])).size).toBe(0);
  // « ☂ » ne se dit pas : le dialogue entier reste sans son.
  const troue = coursDeTextes([annote('t1', '— Der Topf? — ☂')]);
  const textes = [...sonsDuCours(troue).attendus.values()].map(({ texte }) => texte);
  expect(textes).toEqual(['Der.', 'Topf.']);
});
