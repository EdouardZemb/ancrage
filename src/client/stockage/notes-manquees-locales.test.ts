import { afterEach, expect, it } from 'vitest';
import { fermerLesBasesDeTest, ouvrirBaseDeTest } from './base-locale.fixture.js';
import { cleDesNotesManquees } from './base-locale.js';
import { ALICE, AUTRE_COURS_DE_TEST, BERTHE, COURS_DE_TEST } from './evenements.fixture.js';
import { garderLesNotesManquees, notesManquees } from './notes-manquees-locales.js';

/* Les notes manquées d'une carte tirée, sur l'appareil (MU2-D4). Données inventées. */

afterEach(fermerLesBasesDeTest);

const CARTE = 'c1000001';

it('les_notes_manquees_sont_a_leur_personne_a_leur_cours_et_a_leur_carte', async () => {
  const base = await ouvrirBaseDeTest();
  await garderLesNotesManquees(base, ALICE, COURS_DE_TEST, CARTE, ['c4', 'f4']);

  expect(await notesManquees(base, ALICE, COURS_DE_TEST, CARTE)).toEqual(['c4', 'f4']);
  expect(await notesManquees(base, BERTHE, COURS_DE_TEST, CARTE)).toEqual([]);
  expect(await notesManquees(base, ALICE, AUTRE_COURS_DE_TEST, CARTE)).toEqual([]);
  expect(await notesManquees(base, ALICE, COURS_DE_TEST, 'c1000002')).toEqual([]);
});

it('une_serie_remplace_les_notes_de_la_precedente_sans_doublon', async () => {
  const base = await ouvrirBaseDeTest();
  await garderLesNotesManquees(base, ALICE, COURS_DE_TEST, CARTE, ['c4', 'f4']);
  await garderLesNotesManquees(base, ALICE, COURS_DE_TEST, CARTE, ['g4', 'g4', 'a4']);

  expect(await notesManquees(base, ALICE, COURS_DE_TEST, CARTE)).toEqual(['g4', 'a4']);
});

it('une_serie_sans_faute_efface_la_cle', async () => {
  const base = await ouvrirBaseDeTest();
  await garderLesNotesManquees(base, ALICE, COURS_DE_TEST, CARTE, ['c4']);
  await garderLesNotesManquees(base, ALICE, COURS_DE_TEST, CARTE, []);

  expect(await base.getAllKeys('etat')).toEqual([]);
});

it('une_valeur_illisible_ne_rend_aucune_note', async () => {
  const base = await ouvrirBaseDeTest();
  const cle = cleDesNotesManquees(ALICE, COURS_DE_TEST, CARTE);
  await base.put('etat', { cle, valeur: 'c4' });
  expect(await notesManquees(base, ALICE, COURS_DE_TEST, CARTE)).toEqual([]);
  await base.put('etat', { cle, valeur: ['c4', 4, null, 'd4'] });
  expect(await notesManquees(base, ALICE, COURS_DE_TEST, CARTE)).toEqual(['c4', 'd4']);
  await base.put('etat', { cle, valeur: Array.from({ length: 65 }, () => 'c4') });
  expect(await notesManquees(base, ALICE, COURS_DE_TEST, CARTE)).toEqual([]);
  await base.put('etat', { cle, valeur: Array.from({ length: 64 }, () => 'c4') });
  expect(await notesManquees(base, ALICE, COURS_DE_TEST, CARTE)).toHaveLength(64);
});
