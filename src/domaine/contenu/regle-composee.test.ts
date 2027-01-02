import { expect, it } from 'vitest';
import { versCoursServi } from '../cours/servi.js';
import { phrasesDeLaRegle } from '../phrases/composer.js';
import { analyserContenus } from './analyse.js';
import { PHRASES_AU_MOINS, TIRAGES_AU_PLUS } from './analyse-composees.js';
import {
  CHAPITRE_1,
  type Compose,
  compose,
  contenuQuiCompose as contenu,
  EXERCICES,
  outils,
} from './regle-composee.fixture.js';

/* La règle composée d'une famille d'exercices (lot LG6) : sa lecture et ce que la vérification refuse. */

const LIEU = 'familles[0].compose';

const refus = (champs: Partial<Compose>) =>
  analyserContenus(contenu(champs)).erreurs.map(({ lieu, message }) => `${lieu} : ${message}`);

it('une_regle_composee_est_lue_et_servie_ses_formes_rendues_a_ses_mots', () => {
  const { cours, erreurs } = analyserContenus(contenu());
  expect(erreurs).toEqual([]);
  for (const { modules } of [cours[0], versCoursServi(cours[0])]) {
    const [famille, autre] = modules.flatMap((m) => (m.type === 'exercices' ? m.familles : []));
    expect(famille.compose).toStrictEqual({
      id: compose.id,
      invite: compose.invite,
      reponse: compose.reponse,
      options: ['der', 'die', 'das'],
      fautes: compose.fautes,
      places: [
        {
          nom: 'debut',
          mots: [{ champs: { texte: 'Hier ist' } }, { champs: { texte: 'Dort ist' } }],
        },
        {
          nom: 'nom',
          mots: outils.map((texte) => ({ champs: { article: 'die', autre: 'der', texte } })),
        },
      ],
    });
    expect(famille.compose && phrasesDeLaRegle(famille.compose)).toHaveLength(PHRASES_AU_MOINS);
    expect(autre).not.toHaveProperty('compose');
  }
});

it('le_champ_d_un_mot_passe_avant_celui_de_sa_forme_et_ses_sens_restent', () => {
  const nom = [...compose.places.nom, { texte: 'Beet', forme: 'f', article: 'das', sens: ['sol'] }];
  const { cours, erreurs } = analyserContenus(contenu({ places: { ...compose.places, nom } }));
  expect(erreurs).toEqual([]);
  const [famille] = cours[0].modules.flatMap((m) => (m.type === 'exercices' ? m.familles : []));
  expect(famille.compose?.places[1].mots.at(-1)).toEqual({
    champs: { texte: 'Beet', article: 'das', autre: 'der' },
    sens: ['sol'],
  });
});

it('son_identifiant_est_unique_et_au_verrou', () => {
  expect(refus({ id: CHAPITRE_1 }).join()).toContain(`${LIEU}.id`);
  const sansVerrou = contenu();
  sansVerrou.set('ids.lock', (sansVerrou.get('ids.lock') ?? '').replace(`${compose.id}\n`, ''));
  expect(analyserContenus(sansVerrou).erreurs[0].message).toContain(compose.id);
});

it('une_regle_composee_veut_une_regle_ecrite_et_une_etape', () => {
  expect(analyserContenus(contenu({}, '')).erreurs).toMatchObject([{ lieu: LIEU }]);
  const sansRegle = contenu();
  const texte = sansRegle.get(EXERCICES) ?? '';
  sansRegle.set(EXERCICES, texte.replace(/^ {4}regle: .*\n/m, ''));
  expect(analyserContenus(sansRegle).erreurs).toMatchObject([{ lieu: LIEU }]);
});

it('moins_de_trente_phrases_sont_refusees', () => {
  const places = { ...compose.places, nom: compose.places.nom.slice(1) };
  expect(refus({ places })).toEqual([`${LIEU} : La règle donne 28 phrase(s) : il en faut 30.`]);
});

it('une_invite_qui_revient_est_refusee_avec_une_ou_deux_reponses', () => {
  const avec = (...mots: Record<string, unknown>[]) =>
    refus({ places: { ...compose.places, nom: [...compose.places.nom, ...mots] } });
  expect(avec({ texte: 'Werkzeug 3', forme: 'f' })).toEqual([
    `${LIEU} : « Hier ist ___ Werkzeug 3. » revient deux fois.`,
    `${LIEU} : « Dort ist ___ Werkzeug 3. » revient deux fois.`,
  ]);
  expect(avec({ texte: 'Werkzeug 3', article: 'das', autre: 'der' })[0]).toBe(
    `${LIEU} : « Hier ist ___ Werkzeug 3. » a deux réponses, « die » et « das ».`,
  );
});

it('une_reponse_hors_des_options_de_la_famille_est_refusee', () => {
  const nom = [...compose.places.nom, { texte: 'Beet', article: 'dem', autre: 'der' }];
  expect(refus({ places: { ...compose.places, nom } })[0]).toBe(
    `${LIEU} : La réponse « dem » n'est pas une option de la famille. Phrase : « Hier ist ___ Beet. »`,
  );
});

it('sans_options_la_reponse_se_tape_et_rien_ne_la_borne', () => {
  const aTaper = contenu();
  const texte = aTaper.get(EXERCICES) ?? '';
  aTaper.set(EXERCICES, texte.replace(/^ {4}options: .*\n/m, ''));
  const { cours, erreurs } = analyserContenus(aTaper);
  expect(erreurs).toEqual([]);
  const [famille] = cours[0].modules.flatMap((m) => (m.type === 'exercices' ? m.familles : []));
  expect(famille.compose).not.toHaveProperty('options');
});

it('une_faute_egale_a_la_reponse_est_refusee', () => {
  const [faute] = compose.fautes;
  expect(refus({ fautes: [{ ...faute, reponses: ['der', '{nom.article}'] }] })[0]).toBe(
    `${LIEU} : La faute « genre » est la réponse de « Hier ist ___ Werkzeug 0. ».`,
  );
});

it('un_champ_cite_qui_manque_est_refuse_dans_chaque_modele', () => {
  const [faute] = compose.fautes;
  const manque = (ou: string, citation: string) =>
    `${LIEU}.${ou} : ${citation} manque : la place n'existe pas, ou un de ses mots n'a pas ce champ.`;
  expect(refus({ invite: '{debut} {verbe}' })).toEqual([manque('invite', '{verbe.texte}')]);
  expect(refus({ reponse: '{nom.pluriel}' })).toEqual([manque('reponse', '{nom.pluriel}')]);
  // Un nom du prototype n'est pas un champ.
  expect(refus({ reponse: '{nom.constructor}' })).toEqual([manque('reponse', '{nom.constructor}')]);
  expect(refus({ fautes: [{ ...faute, reponses: ['der', '{x}'] }] })).toEqual([
    manque('fautes[0].reponses[1]', '{x.texte}'),
  ]);
  expect(refus({ fautes: [{ ...faute, explication: '{debut.prep}' }] })).toEqual([
    manque('fautes[0].explication', '{debut.prep}'),
  ]);
  // Un seul mot sans le champ suffit.
  const nom = [...compose.places.nom, { texte: 'Beet', article: 'das' }];
  expect(refus({ places: { ...compose.places, nom } })).toEqual([
    manque('fautes[0].reponses[0]', '{nom.autre}'),
  ]);
});

it('une_forme_absente_et_un_code_en_double_sont_refuses', () => {
  const nom = [...compose.places.nom, { texte: 'Beet', forme: 'n', article: 'das', autre: 'der' }];
  expect(refus({ places: { ...compose.places, nom } })).toEqual([
    `${LIEU}.places.nom[15].forme : Cette forme n'est pas écrite dans formes.`,
  ]);
  const [faute] = compose.fautes;
  expect(refus({ fautes: [faute, { ...faute, code: 'autre' }] })).toEqual([]);
  expect(refus({ fautes: [faute, faute] })).toEqual([
    `${LIEU}.fautes[1].code : Code en double : déjà en ${LIEU}.fautes[0].code.`,
  ]);
  expect(refus({ fautes: [{ ...faute, code: 'Mauvais genre' }] })[0]).toContain(
    `${LIEU}.fautes[0].code`,
  );
});

it('trop_de_combinaisons_sont_refusees_sans_etre_composees', () => {
  const mots = (n: number) =>
    Array.from({ length: n }, (_, i) => ({ texte: `${i}`, article: 'die', autre: 'der' }));
  const places = (n: number) => ({ debut: mots(50), nom: mots(n) });
  expect(TIRAGES_AU_PLUS).toBe(5000);
  expect(refus({ places: places(100), invite: '{debut}, {nom}' })).toEqual([]);
  expect(refus({ places: places(101), invite: '{debut}, {nom}' })).toEqual([
    `${LIEU}.places : Les places font 5050 combinaisons : 5000 au plus.`,
  ]);
});
