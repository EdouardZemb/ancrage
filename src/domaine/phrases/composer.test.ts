import { expect, it } from 'vitest';
import type { RegleComposee } from '../contenu/modele.js';
import { citationsDe, phraseDuRang, phrasesDansLOrdre, phrasesDeLaRegle } from './composer.js';

/* Une règle inventée : le datif après « mit », pour un jardin. */
const mot = (texte: string, champs: Record<string, string> = {}, sens?: string[]) => ({
  champs: { texte, ...champs },
  ...(sens === undefined ? {} : { sens }),
});

const regle = (champs: Partial<RegleComposee> = {}): RegleComposee => ({
  id: 'gr000001',
  invite: '{debut} ___ {nom}. ({nom.base} {nom})',
  reponse: '{nom.datif}',
  places: [
    {
      nom: 'debut',
      mots: [
        mot('Ich grabe mit', { prep: 'mit' }, ['outil']),
        mot('Ich rede mit', { prep: 'mit' }, ['route', 'animal']),
        mot('Ich komme mit', { prep: 'mit' }),
      ],
    },
    {
      nom: 'nom',
      mots: [
        mot('Spaten', { base: 'der', datif: 'dem' }, ['outil']),
        mot('Katze', { base: 'die', datif: 'der' }, ['animal', 'maison']),
        mot('Korb', { base: 'der', datif: 'dem' }),
      ],
    },
  ],
  fautes: [
    {
      code: 'cas',
      nom: 'der falsche Fall',
      reponses: ['{nom.base}', 'den'],
      explication: 'Nach {debut.prep}: {nom.datif}.',
    },
  ],
  ...champs,
});

it('un_modele_cite_un_mot_ou_un_de_ses_champs', () => {
  expect(citationsDe('{debut} ___ {nom.base}')).toEqual([
    { place: 'debut', champ: 'texte' },
    { place: 'nom', champ: 'base' },
  ]);
  expect(citationsDe('sans rien')).toEqual([]);
});

it('seuls_les_mots_qui_vont_ensemble_font_une_phrase', () => {
  expect(phrasesDeLaRegle(regle()).map(({ invite, reponse }) => `${invite} ${reponse}`)).toEqual([
    'Ich grabe mit ___ Spaten. (der Spaten) dem',
    'Ich grabe mit ___ Korb. (der Korb) dem',
    'Ich rede mit ___ Katze. (die Katze) der',
    'Ich rede mit ___ Korb. (der Korb) dem',
    'Ich komme mit ___ Spaten. (der Spaten) dem',
    'Ich komme mit ___ Katze. (die Katze) der',
    'Ich komme mit ___ Korb. (der Korb) dem',
  ]);
});

it('les_mots_de_trois_places_vont_ensemble_deux_a_deux', () => {
  const places = [
    { nom: 'a', mots: [mot('a', {}, ['x'])] },
    { nom: 'b', mots: [mot('b')] },
    { nom: 'c', mots: [mot('c', {}, ['y']), mot('d', {}, ['x'])] },
  ];
  const trois = regle({ invite: '{a}{b}{c}', reponse: '{c}', fautes: [], places });
  expect(phrasesDeLaRegle(trois).map(({ invite }) => invite)).toEqual(['abd']);
});

it('une_faute_prevue_se_remplit_comme_la_phrase', () => {
  expect(phrasesDeLaRegle(regle())[2].fautes).toEqual([
    { code: 'cas', reponses: ['die', 'den'], explication: 'Nach mit: der.' },
  ]);
});

it('l_ordre_des_phrases_ne_depend_que_de_la_regle', () => {
  const invites = (r: RegleComposee) => phrasesDansLOrdre(r).map(({ invite }) => invite);
  expect(invites(regle())).toEqual(invites(regle()));
  expect(invites(regle())).not.toEqual(phrasesDeLaRegle(regle()).map(({ invite }) => invite));
  expect(invites(regle())).not.toEqual(invites(regle({ id: 'gr000002' })));
  expect(new Set(invites(regle())).size).toBe(7);
});

it('chaque_phrase_passe_une_fois_avant_qu_une_ne_revienne', () => {
  const ordre = phrasesDansLOrdre(regle());
  expect([0, 1, 6, 7, 8].map((rang) => ordre.indexOf(phraseDuRang(ordre, rang)))).toEqual([
    0, 1, 6, 0, 1,
  ]);
});
