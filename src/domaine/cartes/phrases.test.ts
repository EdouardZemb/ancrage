import { expect, it } from 'vitest';
import {
  formeComparee,
  formeDePhrase,
  formesDesPhrases,
  lecturesDe,
  lireLangueApprise,
  motsDe,
  reponsesDeCarte,
} from './phrases.js';
import { canonique } from './reponses.js';

/* Phrases factices, écrites à la main (invariant 7). Ce fichier est muté : pas de `describe`. */

it('la_langue_apprise_se_lit_sans_rigueur', () => {
  expect(lireLangueApprise('de')).toBe('de');
  expect(lireLangueApprise('en')).toBe('en');
  expect(lireLangueApprise('fr')).toBe('fr');
  for (const lue of [undefined, null, 'it', 3]) expect(lireLangueApprise(lue)).toBeUndefined();
});

it('une_phrase_se_compare_sans_sa_ponctuation', () => {
  const forme = formeDePhrase('Nein, der Frosch schläft.');
  for (const autre of [
    'nein der Frosch schläft',
    'Nein,der Frosch schläft',
    'Nein : der Frosch schläft !',
    'Nein ; der Frosch schlaeft',
    '„Nein“, der Frosch (schläft)…',
  ]) {
    expect(formeDePhrase(autre), autre).toBe(forme);
  }
  expect(formeDePhrase('Nein, der Frosch schlaf')).not.toBe(forme);
});

it('une_virgule_ou_deux_points_entre_deux_chiffres_restent', () => {
  expect(formeDePhrase('3,50 Taler')).toBe('3,50 taler');
  expect(formeDePhrase('3,50 Taler')).not.toBe(formeDePhrase('3 50 Taler'));
  expect(formeDePhrase('um 8:30, um 9')).toBe('um 8:30 um 9');
  expect(formeDePhrase('Zimmer 8, bitte')).toBe('zimmer 8 bitte');
  expect(formeDePhrase('Zimmer,8')).toBe('zimmer 8');
});

it('un_point_entre_deux_chiffres_reste', () => {
  expect(formeDePhrase('3.50 Taler')).not.toBe(formeDePhrase('350 Taler'));
  expect(formeDePhrase('Um 14.30 Uhr.')).toBe(formeDePhrase('um 14:30 Uhr'));
  expect(formeDePhrase('Zimmer 8.')).toBe('zimmer 8');
  expect(formeDePhrase('Zimmer 8. Bitte')).toBe('zimmer 8 bitte');
  expect(formeDePhrase('Haus.8')).toBe('haus8');
});

it('les_ecritures_d_un_meme_son_se_valent', () => {
  expect(formeDePhrase('Straße')).toBe(formeDePhrase('Strasse'));
  expect(formeDePhrase('un œuf')).toBe(formeDePhrase('un oeuf'));
  expect(formeDePhrase('l’ours')).toBe(formeDePhrase("l'ours"));
  expect(formeDePhrase('l‘ours')).toBe(formeDePhrase("l'ours"));
  expect(formeDePhrase('Fro\u0308sche')).toBe(formeDePhrase('Frösche'));
});

it('sans_langue_apprise_la_forme_est_celle_d_un_terme', () => {
  expect(formeComparee('Topf, rund', undefined)).toBe(canonique('Topf, rund'));
  expect(formeComparee('Topf, rund', 'de')).toBe('topf rund');
});

it('une_barre_entre_deux_espaces_separe_une_virgule_non', () => {
  expect([...formesDesPhrases('Ja, gern / Nein, danke', 'de')]).toEqual(['ja gern', 'nein danke']);
  expect([...formesDesPhrases('Hund/Katze', 'de')]).toEqual(['hund/katze']);
  expect([...formesDesPhrases(' / Ja', 'de')]).toEqual(['ja']);
});

it('une_parenthese_peut_se_taire_mais_n_est_pas_une_reponse', () => {
  expect([...formesDesPhrases('(Bitte) komm mit', 'de')]).toEqual(['bitte komm mit', 'komm mit']);
  expect([...formesDesPhrases('Komm(sofort)mit', 'de')]).toEqual(['kommsofortmit', 'komm mit']);
});

it('les_reponses_d_une_carte_de_langue_sont_ses_phrases', () => {
  const carte = { recto: 'Ja, gern.', reponses: ['Gern, ja / Klar'] };
  expect([...reponsesDeCarte(carte, 'de')]).toEqual(['ja gern', 'gern ja', 'klar']);
  expect([...reponsesDeCarte({ recto: 'Ja, gern.' }, 'de')]).toEqual(['ja gern']);
  expect([...reponsesDeCarte({ recto: 'Ja, gern.' }, undefined)]).toContain('gern');
});

it('les_mots_d_une_phrase_gardent_leur_ecriture', () => {
  expect(motsDe('Nein, der „Frosch“ schläft…  um 8:30!')).toEqual([
    'Nein',
    'der',
    'Frosch',
    'schläft',
    'um',
    '8:30',
  ]);
  expect(motsDe('Ja – «Baden-Baden»?')).toEqual(['Ja', 'Baden-Baden']);
  expect(motsDe('…«L’ours»')).toEqual(['L’ours']);
  expect(motsDe(' … ')).toEqual([]);
});

it('les_formes_contractees_ne_se_lisent_que_dans_un_cours_d_anglais', () => {
  expect(lecturesDe("She's late", 'en')).toEqual(['She is late', 'She has late']);
  for (const langue of ['de', 'fr', undefined] as const) {
    expect(lecturesDe("She's late", langue)).toEqual(["She's late"]);
  }
});
