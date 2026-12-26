import { expect, it } from 'vitest';
import { etapesOuvertes, etatDEtape, etatDeSaisie } from './avancement.js';

it('une_etape_est_faite_entamee_ou_ouverte_selon_ses_elements', () => {
  expect(etatDEtape(['fait', 'fait'])).toBe('faite');
  expect(etatDEtape(['fait', 'vide'])).toBe('entamee');
  expect(etatDEtape(['commence', 'vide'])).toBe('entamee');
  expect(etatDEtape(['commence', 'commence'])).toBe('entamee');
  expect(etatDEtape(['vide', 'vide'])).toBe('ouverte');
});

it('une_phrase_a_trous_n_est_faite_que_tous_ses_trous_remplis', () => {
  expect(etatDeSaisie(undefined)).toBe('vide');
  expect(etatDeSaisie(['Topf', ' '])).toBe('commence');
  expect(etatDeSaisie(['Topf', 'Deckel'])).toBe('fait');
  // Un « Falsch » choisi est une réponse.
  expect(etatDeSaisie(false)).toBe('fait');
  expect(etatDeSaisie('Topf')).toBe('fait');
  // « Weiss ich nicht » remplit l'élément.
  expect(etatDeSaisie(null)).toBe('fait');
});

it('les_etapes_ouvertes_se_nomment_par_leur_numero', () => {
  expect(etapesOuvertes(['faite', 'entamee', 'faite', 'ouverte'])).toEqual([2, 4]);
  expect(etapesOuvertes(['faite', 'faite'])).toEqual([]);
});
