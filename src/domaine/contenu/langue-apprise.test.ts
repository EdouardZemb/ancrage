import { expect, it } from 'vitest';
import { analyserContenus } from './analyse.js';
import { exempleDeCours, modifier } from './exemple.fixture.js';

const COURS = 'essai/cours.yaml';
const CARTES = 'essai/cartes/02-vorsilben.yaml';

function avecLangues(langue: string, apprise: string) {
  return modifier(
    exempleDeCours(),
    COURS,
    'langue: "de"\n',
    `langue: "${langue}"\nlangue_apprise: "${apprise}"\n`,
  );
}

it('langue_apprise_est_une_autre_langue_que_celle_du_cours', () => {
  for (const [langue, apprise] of [
    ['de', 'fr'],
    ['fr', 'de'],
    ['de', 'en'],
    ['fr', 'en'],
  ]) {
    const { cours, erreurs } = analyserContenus(avecLangues(langue, apprise));
    expect(erreurs, langue).toEqual([]);
    expect(cours[0]).toMatchObject({ langue, langueApprise: apprise });
  }
});

it('langue_apprise_absente_le_cours_n_en_porte_pas', () => {
  const { cours, erreurs } = analyserContenus(exempleDeCours());
  expect(erreurs).toEqual([]);
  expect(cours[0]).not.toHaveProperty('langueApprise');
});

it('langue_apprise_refusee_si_elle_est_inconnue_ou_celle_du_cours', () => {
  const refus = (langue: string, apprise: string) =>
    analyserContenus(avecLangues(langue, apprise)).erreurs;
  expect(refus('de', 'it')).toEqual([
    { fichier: COURS, lieu: 'langue_apprise', message: 'Attendu « de », « en » ou « fr ».' },
  ]);
  for (const [langue, apprise] of [
    ['de', 'de'],
    ['fr', 'fr'],
    ['it', 'de'],
    ['en', 'fr'],
    ['en', 'en'],
  ]) {
    expect(refus(langue, apprise), `${langue}, ${apprise}`).toEqual([
      {
        fichier: COURS,
        lieu: 'langue_apprise',
        message: 'Attendu une autre langue que « langue », qui est « de » ou « fr ».',
      },
    ]);
  }
});

it('un_distracteur_se_juge_comme_une_phrase', () => {
  const refus = (distracteurs: string, langues = avecLangues('fr', 'de')) =>
    analyserContenus(
      modifier(
        langues,
        CARTES,
        'reponses: ["proto"]',
        `reponses: ["Ja, klar"]\n    distracteurs: ${distracteurs}`,
      ),
    ).erreurs.map(({ message }) => message);
  // Un morceau de la réponse n'est pas la réponse.
  expect(refus('{ recto: ["klar", "Ja"] }')).toEqual([]);
  expect(refus('{ recto: ["Ja klar!"] }')).toEqual([
    'Un distracteur est une réponse que la carte accepte.',
  ]);
  expect(refus('{ recto: ["Ja, gern", "Ja gern."] }')).toEqual(['Distracteurs en double.']);
  expect(refus('{ verso: ["Ja, gern", "Ja gern."] }')).toEqual(['Distracteurs en double.']);
});

it('un_distracteur_anglais_se_juge_par_toutes_ses_lectures', () => {
  const refus = (reponse: string, distracteur: string) =>
    analyserContenus(
      modifier(
        avecLangues('fr', 'en'),
        CARTES,
        'reponses: ["proto"]',
        `reponses: ["${reponse}"]\n    distracteurs: { recto: ["${distracteur}"] }`,
      ),
    ).erreurs.map(({ message }) => message);
  const refuse = ['Un distracteur est une réponse que la carte accepte.'];
  expect(refus('She has painted it', "She's painted it")).toEqual(refuse);
  expect(refus("I'm painting", 'I am painting')).toEqual(refuse);
  expect(refus('She has painted it', 'She is painted it')).toEqual([]);
});
