import { expect, it } from 'vitest';
import type { Cours, ModuleCartes } from '../contenu/modele.js';
import { cheminDuSon, cleDuChemin, cleDuSon, sonsDuCours, sonsParUnite, themeDit } from './sons.js';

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
  expect([...sonsDuCours(langue('de')).attendus]).toEqual([
    [allemand, { texte: 'Ich male.', voix: ALLEMANDE }],
    [francais, { texte: 'Je peins.', voix: FRANCAISE }],
  ]);

  // Un cours d'anglais a la voix anglaise, et celle de son interface (LG2-D6).
  const anglaise = [carte('c1', 'I paint.', 'Je peins.')];
  const enFrancais = { ...langue('de', anglaise), langueApprise: 'en' as const };
  const anglais = cleDuSon('I paint.', 'en');
  expect([...sonsDuCours(enFrancais).attendus]).toEqual([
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
