import { expect, it } from 'vitest';
import { coursAVerifier, statutsDuModule, versCoursAcces } from './acces-cours.js';
import { analyserContenus } from './analyse.js';
import {
  exempleAvecFicheAVenir,
  FICHE_A_VENIR_D_ESSAI as FICHE,
  FICHE_A_VENIR,
  IDS_DE_LA_FICHE_A_VENIR,
} from './exemple.fixture.js';
import type { Module } from './modele.js';
import { FICHIER_VERROU } from './verrou.js';

/*
 * La fiche à venir (lot F4, F4-S1) : la feuille d'une Unit écrite avant sa correction, sans aucune
 * réponse. Le cours d'essai la porte sous le numéro 2 (`exempleAvecFicheAVenir`).
 */

/** Les erreurs de l'analyse quand `avant` devient `apres` dans la fiche à venir. */
function erreursApres(avant: string, apres: string) {
  const texte = FICHE_A_VENIR.split(avant);
  if (texte.length !== 2) throw new Error(`« ${avant} » doit figurer une seule fois`);
  return analyserContenus(exempleAvecFicheAVenir(texte.join(apres))).erreurs;
}

function erreur(lieu: string, message: RegExp, fichier = FICHE) {
  return { fichier, lieu, message: expect.stringMatching(message) };
}

function ficheDe(fichiers: Map<string, string>): Extract<Module, { type: 'feuille-a-venir' }> {
  const { cours, erreurs } = analyserContenus(fichiers);
  expect(erreurs).toEqual([]);
  const module = cours[0].modules.find((m) => m.fichier === FICHE);
  if (module?.type !== 'feuille-a-venir') throw new Error('pas de fiche à venir');
  return module;
}

const APPARIEMENT = 'parties[0].taches[0]';
const CLASSEMENT = 'parties[0].taches[1]';
const QCM = 'parties[1].taches[0]';
const VRAI_FAUX = 'parties[1].taches[1]';
const TROUS = 'parties[2].taches[0]';
const ORTHOGRAPHE = 'parties[2].taches[1]';
const OUVERTE = 'parties[3].taches[0]';

it('fiche_a_venir_resolue_sans_reponse_ni_statut', () => {
  const fiche = ficheDe(exempleAvecFicheAVenir());

  expect(fiche).toStrictEqual({
    type: 'feuille-a-venir',
    id: 'q2avnr01',
    fichier: FICHE,
    numero: 2,
    titre: 'Übungsblatt 2 – Musterlehre',
    parties: [
      {
        titre: 'Teil A: Zuordnen',
        taches: [
          {
            id: 'q2avt001',
            genre: 'appariement',
            consigne: 'Ordnen Sie die Begriffe den Erklärungen zu.',
            paires: [
              { id: 'q2ave001', terme: 'Musterhüllenwand' },
              { id: 'q2ave002', terme: 'Probefaserstrang' },
            ],
            cibles: ['Äussere Schicht des Musterorgans', 'Feiner Strang im Probelappen'],
          },
          {
            id: 'q2avt002',
            genre: 'classement',
            consigne: 'Ordnen Sie die Begriffe der richtigen Gruppe zu.',
            categories: ['Aussenschicht', 'Innenschicht'],
            elements: [
              { id: 'q2ave003', terme: 'Musterhüllenwand' },
              { id: 'q2ave004', terme: 'Probekernzone' },
            ],
          },
        ],
      },
      {
        titre: 'Teil B: Auswählen',
        taches: [
          {
            id: 'q2avt003',
            genre: 'qcm',
            consigne: 'Wählen Sie die richtige Antwort.',
            questions: [
              {
                id: 'q2ave005',
                question: 'Was umgibt das Musterorgan?',
                options: [
                  'die Musterhüllenwand',
                  'die Probekernzone',
                  'der Probefaserstrang',
                  'der Musterpol',
                ],
              },
            ],
          },
          {
            id: 'q2avt004',
            genre: 'vrai-faux',
            consigne: 'Richtig oder falsch?',
            affirmations: [{ id: 'q2ave006', affirmation: 'Die Musterhüllenwand liegt innen.' }],
          },
        ],
      },
      {
        titre: 'Teil C: Ergänzen',
        taches: [
          {
            id: 'q2avt005',
            genre: 'trous',
            consigne: 'Ergänzen Sie die Lücken mit den Wörtern der Liste.',
            liste: ['ganz weit aussen', 'ganz weit innen'],
            phrases: [{ id: 'q2ave007', texte: 'Die Hülle liegt ___, der Kern ___.' }],
          },
          {
            id: 'q2avt006',
            genre: 'orthographe',
            consigne: 'Korrigieren Sie die Schreibweise.',
            mots: [{ id: 'q2ave008', fautif: 'Musterhülenwand' }],
          },
        ],
      },
      {
        titre: 'Teil D: Offene Fragen',
        taches: [
          {
            id: 'q2avt007',
            genre: 'ouverte',
            consigne: 'Beantworten Sie die Frage in einem Satz.',
            questions: [{ id: 'q2ave009', question: 'Wozu dient die Musterhüllenwand?' }],
          },
        ],
      },
    ],
  });
});

it('fiche_a_venir_trous_sans_liste_resolus_sans_la_cle', () => {
  const sansListe = FICHE_A_VENIR.replace(
    '        liste: ["ganz weit aussen", "ganz weit innen"]\n',
    '',
  );
  const trous = ficheDe(exempleAvecFicheAVenir(sansListe)).parties[2].taches[0];
  expect(trous).not.toHaveProperty('liste');
});

it('fiche_a_venir_ids_notes_pour_le_verrou', () => {
  const { identifiants } = analyserContenus(exempleAvecFicheAVenir());
  const lieux: Record<string, string> = {
    q2avnr01: 'id',
    q2avt001: `${APPARIEMENT}.id`,
    q2ave001: `${APPARIEMENT}.paires[0].id`,
    q2ave002: `${APPARIEMENT}.paires[1].id`,
    q2avt002: `${CLASSEMENT}.id`,
    q2ave003: `${CLASSEMENT}.elements[0].id`,
    q2ave004: `${CLASSEMENT}.elements[1].id`,
    q2avt003: `${QCM}.id`,
    q2ave005: `${QCM}.questions[0].id`,
    q2avt004: `${VRAI_FAUX}.id`,
    q2ave006: `${VRAI_FAUX}.affirmations[0].id`,
    q2avt005: `${TROUS}.id`,
    q2ave007: `${TROUS}.phrases[0].id`,
    q2avt006: `${ORTHOGRAPHE}.id`,
    q2ave008: `${ORTHOGRAPHE}.mots[0].id`,
    q2avt007: `${OUVERTE}.id`,
    q2ave009: `${OUVERTE}.questions[0].id`,
  };
  expect(Object.keys(lieux).sort()).toEqual([...IDS_DE_LA_FICHE_A_VENIR].sort());
  for (const [id, lieu] of Object.entries(lieux)) {
    expect(identifiants.get(id), id).toBe(`${FICHE}:${lieu}`);
  }
  // Le verrou les voit : un identifiant absent d'ids.lock est signalé à son lieu.
  const fichiers = exempleAvecFicheAVenir();
  fichiers.set(FICHIER_VERROU, (fichiers.get(FICHIER_VERROU) ?? '').replace('q2ave009\n', ''));
  expect(analyserContenus(fichiers).erreurs).toEqual([
    erreur(`${OUVERTE}.questions[0].id`, /q2ave009.*absent d'ids\.lock/),
  ]);
});

it.each([
  [
    'la cible d’une paire',
    'terme: "Probefaserstrang"',
    'terme: "Probefaserstrang"\n            cible: "x"',
    `${APPARIEMENT}.paires[1].cible`,
  ],
  [
    'la catégorie d’un élément',
    'terme: "Probekernzone"',
    'terme: "Probekernzone"\n            categorie: "Innenschicht"',
    `${CLASSEMENT}.elements[1].categorie`,
  ],
  [
    'la réponse d’une question à choix',
    'question: "Was umgibt das Musterorgan?"',
    'question: "Was umgibt das Musterorgan?"\n            reponse: "x"',
    `${QCM}.questions[0].reponse`,
  ],
  [
    'les distracteurs',
    'question: "Was umgibt das Musterorgan?"',
    'question: "Was umgibt das Musterorgan?"\n            distracteurs: ["a", "b", "c"]',
    `${QCM}.questions[0].distracteurs`,
  ],
  [
    'le vrai d’une affirmation',
    'affirmation: "Die Musterhüllenwand liegt innen."',
    'affirmation: "Die Musterhüllenwand liegt innen."\n            vrai: false',
    `${VRAI_FAUX}.affirmations[0].vrai`,
  ],
  [
    'la correction d’une affirmation',
    'affirmation: "Die Musterhüllenwand liegt innen."',
    'affirmation: "Die Musterhüllenwand liegt innen."\n            correction: "x"',
    `${VRAI_FAUX}.affirmations[0].correction`,
  ],
  [
    'les réponses d’une phrase',
    'texte: "Die Hülle liegt ___, der Kern ___."',
    'texte: "Die Hülle liegt ___, der Kern ___."\n            reponses: ["ganz weit aussen", "ganz weit innen"]',
    `${TROUS}.phrases[0].reponses`,
  ],
  [
    'la réponse d’un mot',
    'fautif: "Musterhülenwand"',
    'fautif: "Musterhülenwand"\n            reponse: "x"',
    `${ORTHOGRAPHE}.mots[0].reponse`,
  ],
  [
    'la réponse d’une question ouverte',
    'question: "Wozu dient die Musterhüllenwand?"',
    'question: "Wozu dient die Musterhüllenwand?"\n            reponse: "x"',
    `${OUVERTE}.questions[0].reponse`,
  ],
  [
    'une explication',
    'terme: "Probefaserstrang"',
    'terme: "Probefaserstrang"\n            explication: "x"',
    `${APPARIEMENT}.paires[1].explication`,
  ],
  [
    'le statut d’un élément',
    'terme: "Probekernzone"',
    'terme: "Probekernzone"\n            statut: "source"',
    `${CLASSEMENT}.elements[1].statut`,
  ],
  ['le statut de la fiche', 'numero: 2\n', 'numero: 2\nstatut: "source"\n', 'statut'],
  ['la date de vérification', 'numero: 2\n', 'numero: 2\nverifie_le: "2026-10-01"\n', 'verifie_le'],
])('fiche_a_venir_refuse %s, situé par sa clé', (_nom, avant, apres, lieu) => {
  expect(erreursApres(avant, apres)).toEqual([
    erreur(lieu, /^Clé inconnue : le format 1 ne l'admet pas ici\.$/),
  ]);
});

it('fiche_a_venir_cibles_en_double_ou_en_nombre_different_refusees', () => {
  const cibles = 'cibles: ["Äussere Schicht des Musterorgans", "Feiner Strang im Probelappen"]';
  expect(erreursApres(cibles, 'cibles: ["Gleich", "Gleich"]')).toEqual([
    erreur(
      `${APPARIEMENT}.cibles[1]`,
      /^Cible en double : déjà en parties\[0\]\.taches\[0\]\.cibles\[0\]\.$/,
    ),
  ]);
  expect(erreursApres(cibles, 'cibles: ["Eine", "Zwei", "Drei"]')).toEqual([
    erreur(`${APPARIEMENT}.cibles`, /^3 cibles pour 2 paires : il en faut autant\.$/),
  ]);
  expect(erreursApres(cibles, 'cibles: ["Eine"]')).toEqual([
    erreur(`${APPARIEMENT}.cibles`, /^1 cible pour 2 paires : il en faut autant\.$/),
  ]);
  expect(erreursApres(cibles, 'cibles: []')).toEqual([
    erreur(`${APPARIEMENT}.cibles`, /^0 cible pour 2 paires : il en faut autant\.$/),
  ]);
});

it('fiche_a_venir_termes_en_double_refuses', () => {
  expect(erreursApres('terme: "Probefaserstrang"', 'terme: "Musterhüllenwand"')).toEqual([
    erreur(
      `${APPARIEMENT}.paires[1].terme`,
      /^Terme en double : déjà en parties\[0\]\.taches\[0\]\.paires\[0\]\.terme\.$/,
    ),
  ]);
  expect(erreursApres('terme: "Probekernzone"', 'terme: "Musterhüllenwand"')).toEqual([
    erreur(
      `${CLASSEMENT}.elements[1].terme`,
      /^Terme en double : déjà en parties\[0\]\.taches\[1\]\.elements\[0\]\.terme\.$/,
    ),
  ]);
});

it('fiche_a_venir_categories_en_double_ou_absentes_refusees', () => {
  const categories = 'categories: ["Aussenschicht", "Innenschicht"]';
  expect(erreursApres(categories, 'categories: ["Aussenschicht", "Aussenschicht"]')).toEqual([
    erreur(`${CLASSEMENT}.categories[1]`, /^Catégorie en double/),
  ]);
  expect(erreursApres(categories, 'categories: []')).toEqual([
    erreur(`${CLASSEMENT}.categories`, /^Attendu au moins une catégorie\.$/),
  ]);
});

it('fiche_a_venir_trois_ou_quatre_options_distinctes', () => {
  const options =
    'options: ["die Musterhüllenwand", "die Probekernzone", "der Probefaserstrang", "der Musterpol"]';
  const lieu = `${QCM}.questions[0].options`;
  expect(erreursApres(options, 'options: ["a", "b", "c"]')).toEqual([]);
  for (const autre of ['["a", "b"]', '["a", "b", "c", "d", "e"]', '[]']) {
    expect(erreursApres(options, `options: ${autre}`), autre).toEqual([
      erreur(lieu, /^Attendu 3 ou 4 options\.$/),
    ]);
  }
  expect(erreursApres(options, 'options: ["a", "b", "a", "d"]')).toEqual([
    erreur(lieu, /^Options en double\.$/),
  ]);
  // Deux options ne sont en double qu'à l'identique, comme les distracteurs.
  expect(erreursApres(options, 'options: ["a", "A", "a ", "b"]')).toEqual([]);
});

it('fiche_a_venir_phrase_sans_trou_ou_trou_mal_ecrit_refuse', () => {
  const texte = 'texte: "Die Hülle liegt ___, der Kern ___."';
  const lieu = `${TROUS}.phrases[0].texte`;
  expect(erreursApres(texte, 'texte: "Die Hülle liegt aussen."')).toEqual([
    erreur(lieu, /^Aucun trou \(___\) : attendu au moins un\.$/),
  ]);
  expect(erreursApres(texte, 'texte: "Die Hülle liegt ____, der Kern ___."')).toEqual([
    erreur(lieu, /^Suite de 4 tirets bas ou plus/),
  ]);
  // Un seul trou suffit.
  expect(erreursApres(texte, 'texte: "Die Hülle liegt ___."')).toEqual([]);
});

it('fiche_a_venir_liste_vide_ou_en_double_refusee', () => {
  const liste = 'liste: ["ganz weit aussen", "ganz weit innen"]';
  expect(erreursApres(liste, 'liste: []')).toEqual([
    erreur(`${TROUS}.liste`, /^La liste est vide : attendu au moins un mot\.$/),
  ]);
  expect(erreursApres(liste, 'liste: ["ganz weit aussen", "ganz weit aussen"]')).toEqual([
    erreur(`${TROUS}.liste[1]`, /^Mot de la liste en double/),
  ]);
});

it('fiche_a_venir_tache_vide_refusee', () => {
  expect(
    erreursApres(
      'mots:\n          - id: "q2ave008"\n            fautif: "Musterhülenwand"\n',
      'mots: []\n',
    ),
  ).toEqual([
    erreur(`${ORTHOGRAPHE}.mots`, /^La tâche est vide/),
    // L'identifiant retiré reste au verrou, comme tout identifiant émis (ADR-0003).
  ]);
});

it('fiche_a_venir_genre_inconnu_refuse', () => {
  expect(erreursApres('genre: "orthographe"', 'genre: "diktat"')).toEqual([
    erreur(`${ORTHOGRAPHE}.genre`, /^Genre de tâche inconnu/),
  ]);
});

it('fiche_a_venir_partage_le_numero_des_feuilles_et_non_celui_des_cartes', () => {
  // La feuille d'essai a le numéro 1 : une fiche à venir ne peut pas le prendre.
  expect(erreursApres('numero: 2\n', 'numero: 1\n')).toEqual([
    erreur('numero', /^Numéro 1 en double : c'est déjà celui de essai\/feuille\.yaml\.$/),
  ]);
  // Le module de cartes Vorsilben a le numéro 2 : la fiche à venir le partage sans erreur.
  expect(erreursApres('numero: 2\n', 'numero: 3\n')).toEqual([]);
  expect(analyserContenus(exempleAvecFicheAVenir()).erreurs).toEqual([]);
});

it('fiche_a_venir_aucun_message_ne_cite_un_texte', () => {
  const textes = [
    erreursApres(
      'cibles: ["Äussere Schicht des Musterorgans", "Feiner Strang im Probelappen"]',
      'cibles: ["Gleich", "Gleich"]',
    ),
    erreursApres(
      'options: ["die Musterhüllenwand", "die Probekernzone", "der Probefaserstrang", "der Musterpol"]',
      'options: ["Doppelt", "b", "Doppelt", "d"]',
    ),
    erreursApres('terme: "Probekernzone"', 'terme: "Musterhüllenwand"'),
    erreursApres('liste: ["ganz weit aussen", "ganz weit innen"]', 'liste: ["Zweimal", "Zweimal"]'),
  ].flat();
  expect(textes).toHaveLength(4);
  for (const { message } of textes) {
    for (const mot of ['Gleich', 'Doppelt', 'Musterhüllenwand', 'Zweimal']) {
      expect(message).not.toContain(mot);
    }
  }
});

it('fiche_a_venir_nommee_par_le_message_du_type_inconnu', () => {
  const [inconnu] = erreursApres('type: "feuille-a-venir"', 'type: "fiche"');
  expect(inconnu).toEqual(erreur('type', /^Type de module inconnu : .*« feuille-a-venir »/));
});

it('fiche_a_venir_sans_statut_ni_rien_a_verifier', () => {
  const fiche = ficheDe(exempleAvecFicheAVenir());
  expect(statutsDuModule(fiche)).toBeUndefined();
  // Le cours d'essai n'a plus rien « à vérifier » hors de la fiche à venir : il ne l'est pas.
  const fichiers = exempleAvecFicheAVenir();
  for (const [chemin, texte] of fichiers) {
    fichiers.set(chemin, texte.replaceAll('statut: "à vérifier"', 'statut: "source"'));
  }
  const { cours, erreurs } = analyserContenus(fichiers);
  expect(erreurs).toEqual([]);
  expect(coursAVerifier(cours[0])).toBe(false);
  expect(versCoursAcces(cours[0])).toStrictEqual({
    id: 'j5by5stz',
    aVerifier: false,
    derogation: false,
  });
});

it('fiche_a_venir_rien_a_verifier_meme_avec_une_derogation', () => {
  const fichiers = exempleAvecFicheAVenir();
  fichiers.set(
    'essai/cours.yaml',
    (fichiers.get('essai/cours.yaml') ?? '').replace(
      'modules:\n',
      'derogation_diffusion:\n  motif: "Relecture en cours, diffusion acceptée par écrit"\n  date: "2026-10-16"\nmodules:\n',
    ),
  );
  const { cours, erreurs } = analyserContenus(fichiers);
  expect(erreurs).toEqual([]);
  const fiche = cours[0].modules.find((module) => module.type === 'feuille-a-venir');
  expect(fiche && statutsDuModule(fiche)).toBeUndefined();
  expect(versCoursAcces(cours[0]).derogation).toBe(true);
});
