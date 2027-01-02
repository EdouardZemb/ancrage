import { expect, test } from 'vitest';
import type { Evenement } from '../journal/evenement.js';
import { etatDeLaRegle, fauteDuBilan, type PhraseRepondue, phrasesRepondues } from './seances.js';

const jour = (n: number) => `2027-01-${String(n).padStart(2, '0')}`;
const phrases = (n: number, combien: number, faute?: string): PhraseRepondue[] =>
  Array.from({ length: combien }, () => ({
    jour: jour(n),
    juste: faute === undefined,
    ...(faute === undefined ? {} : { faute }),
  }));

const reponse = (unite: string, repondu_a: string, resultat: object, n: number): Evenement =>
  ({
    id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    cours: 'essai',
    type: 'reponse',
    unite,
    repondu_a,
    resultat: { mode: 'saisie', ...resultat },
  }) as unknown as Evenement;

test('chaque_regle_a_ses_phrases_et_un_jour_ne_recule_pas', () => {
  const journal = [
    reponse('regle001', '2027-01-12T00:30:00.000+09:00', { juste: true }, 1),
    reponse('carte001', '2027-01-11T17:00:00.000+01:00', { juste: true }, 2),
    reponse('regle001', '2027-01-11T17:00:00.000+01:00', { juste: false, faute: 'cas' }, 3),
    reponse('regle002', '2027-01-11T18:00:00.000+01:00', { juste: false }, 4),
    reponse('regle001', '2027-01-13T18:00:00.000+01:00', { juste: true }, 5),
  ];
  const lues = phrasesRepondues(journal, new Set(['regle001', 'regle002']));
  expect([...lues]).toStrictEqual([
    [
      'regle001',
      [
        { jour: jour(12), juste: true },
        { jour: jour(12), juste: false, faute: 'cas' },
        { jour: jour(13), juste: true },
      ],
    ],
    ['regle002', [{ jour: jour(11), juste: false }]],
  ]);
});

test('un_evenement_qui_n_est_pas_une_reponse_ne_compte_pas', () => {
  const serie = { ...reponse('regle001', '2027-01-11T17:00:00.000+01:00', {}, 1), type: 'serie' };
  expect(phrasesRepondues([serie as Evenement], new Set(['regle001'])).size).toBe(0);
});

test('une_regle_sans_seance_n_a_pas_d_echeance', () => {
  expect(etatDeLaRegle([])).toStrictEqual({ sue: false });
  expect(etatDeLaRegle(phrases(1, 4))).toStrictEqual({ sue: false });
});

test('sans_faute_la_regle_s_espace_jusqu_a_quarante_cinq_jours', () => {
  const faites: PhraseRepondue[] = [];
  const echeances = [1, 2, 3, 4, 5, 6].map((n) => {
    faites.push(...phrases(n, 5));
    return etatDeLaRegle(faites);
  });
  expect(echeances).toStrictEqual([
    { echeance: '2027-01-03', sue: false },
    { echeance: '2027-01-07', sue: true },
    { echeance: '2027-01-13', sue: true },
    { echeance: '2027-01-25', sue: true },
    { echeance: '2027-02-19', sue: true },
    { echeance: '2027-02-20', sue: true },
  ]);
});

test('une_faute_ramene_la_regle_au_lendemain_et_repart_de_zero', () => {
  const avant = [...phrases(1, 5), ...phrases(3, 5)];
  const ratee = [...avant, ...phrases(8, 4), ...phrases(8, 1, 'cas')];
  expect(etatDeLaRegle(ratee)).toStrictEqual({ echeance: '2027-01-09', sue: false });
  expect(etatDeLaRegle([...ratee, ...phrases(9, 5)])).toStrictEqual({
    echeance: '2027-01-11',
    sue: false,
  });
});

test('un_jour_a_moins_de_cinq_phrases_ne_change_rien', () => {
  const avant = [...phrases(1, 5), ...phrases(3, 5)];
  expect(etatDeLaRegle([...avant, ...phrases(8, 4, 'cas')])).toStrictEqual(etatDeLaRegle(avant));
});

test('une_faute_revenue_trois_fois_en_sept_jours_appelle_un_bilan', () => {
  const deux = [...phrases(4, 1, 'cas'), ...phrases(6, 1, 'cas'), ...phrases(6, 2, 'place')];
  expect(fauteDuBilan(deux, jour(10))).toBeUndefined();
  const trois = [...deux, ...phrases(8, 1, 'cas'), ...phrases(8, 3)];
  expect(fauteDuBilan(trois, jour(10))).toBe('cas');
  // Le 11, la première est sortie des sept jours.
  expect(fauteDuBilan(trois, jour(11))).toBeUndefined();
  expect(fauteDuBilan([...trois, ...phrases(9, 2, 'place')], jour(10))).toBe('place');
  expect(fauteDuBilan([...trois, ...phrases(9, 1, 'place')], jour(10))).toBe('cas');
});

test('un_bilan_fait_ne_revient_pas_avant_sept_jours', () => {
  const faites = [...phrases(6, 3, 'cas'), ...phrases(6, 6)];
  expect(fauteDuBilan(faites, jour(6))).toBe('cas');
  const bilan = [...faites, ...phrases(6, 1)];
  expect(fauteDuBilan(bilan, jour(6))).toBeUndefined();
  const suite = [...bilan, ...phrases(9, 4, 'cas')];
  expect(fauteDuBilan(suite, jour(12))).toBeUndefined();
  expect(fauteDuBilan(suite, jour(13))).toBe('cas');
});
