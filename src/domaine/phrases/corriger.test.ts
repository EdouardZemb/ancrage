import { expect, it } from 'vitest';
import type { PhraseComposee } from './composer.js';
import { corriger } from './corriger.js';
import { codeDeFaute } from './faute.js';

/* Une phrase inventée, et les deux fautes qu'elle prévoit. */
const phrase: PhraseComposee = {
  invite: 'Der Igel bleibt hier, weil ___. (Er ist sehr durstig.)',
  reponse: 'er sehr durstig ist',
  fautes: [
    {
      code: 'place',
      reponses: ['er ist sehr durstig', 'ist er sehr durstig'],
      explication: 'Ans Ende.',
    },
    {
      code: 'place-bis',
      reponses: ['er ist sehr durstig', 'sehr durstig er ist'],
      explication: 'Erst er.',
    },
  ],
};
const INDEX = new Map([['blume', new Set(['dorstig'])]]);
const corrigee = (saisie: string) => corriger(saisie, phrase, 'de', new Map());

it('la_bonne_reponse_est_juste_a_la_casse_et_a_la_ponctuation_pres', () => {
  expect(corrigee('er sehr durstig ist')).toEqual({ juste: true });
  expect(corrigee(' Er sehr durstig ist. ')).toEqual({ juste: true });
});

it('une_faute_prevue_se_nomme_et_la_premiere_du_cours_l_emporte', () => {
  const [place, bis] = phrase.fautes;
  expect(corrigee('Er ist sehr durstig.')).toEqual({ juste: false, faute: place });
  expect(corrigee('ist er sehr durstig')).toEqual({ juste: false, faute: place });
  expect(corrigee('sehr durstig er ist')).toEqual({ juste: false, faute: bis });
});

it('une_autre_faute_n_est_pas_devinee', () => {
  expect(corrigee('er sehr müde ist')).toEqual({ juste: false });
  expect(corrigee('')).toEqual({ juste: false });
});

it('une_faute_de_frappe_se_juge_comme_dans_les_cartes', () => {
  expect(corrigee('er sehr dorstig ist')).toEqual({ juste: true });
  // Un autre mot du cours n'est pas une faute de frappe.
  expect(corriger('er sehr dorstig ist', phrase, 'de', INDEX)).toEqual({ juste: false });
});

it('une_faute_prevue_passe_avant_la_tolerance_de_frappe', () => {
  const proche = {
    ...phrase,
    fautes: [{ code: 'mot', reponses: ['er sehr dorstig ist'], explication: '' }],
  };
  expect(corriger('er sehr dorstig ist', proche, 'de', new Map())).toMatchObject({
    juste: false,
    faute: { code: 'mot' },
  });
});

it('la_bonne_reponse_l_emporte_sur_une_faute_qui_ne_differe_que_par_sa_casse', () => {
  const casse = {
    ...phrase,
    fautes: [{ code: 'casse', reponses: ['ER SEHR DURSTIG IST'], explication: '' }],
  };
  expect(corriger('er sehr durstig ist', casse, 'de', new Map())).toEqual({ juste: true });
});

it('une_faute_prevue_se_reconnait_sous_ses_autres_ecritures', () => {
  const anglaise = {
    invite: 'Look, ___ here.',
    reponse: 'the baker is',
    fautes: [{ code: 'sujet', reponses: ["it's here"], explication: '' }],
  };
  expect(corriger('it is here', anglaise, 'en', new Map())).toMatchObject({
    faute: { code: 'sujet' },
  });
});

it('une_phrase_anglaise_se_juge_dans_sa_langue', () => {
  const anglaise = { invite: 'I ___ know the baker.', reponse: 'don’t', fautes: [] };
  expect(corriger('dont', anglaise, 'en', new Map())).toEqual({ juste: true });
});

it('un_code_de_faute_est_court_et_sans_majuscule', () => {
  expect(codeDeFaute.safeParse('place-du-verbe').success).toBe(true);
  expect(codeDeFaute.safeParse('Cas').error?.issues[0]?.message).toBe(
    'Attendu un code de 20 caractères au plus : des minuscules sans accent et des tirets.',
  );
});
