import { expect, it } from 'vitest';
import { analyserContenus } from '../../domaine/contenu/analyse.js';
import { exempleDeCours, modifier } from '../../domaine/contenu/exemple.fixture.js';
import { preparerCours } from '../../domaine/cours/prepare.js';
import {
  type CoursServi,
  coursServiUtilisable,
  versCoursServi,
} from '../../domaine/cours/servi.js';
import { elementsSignalables } from '../../domaine/signalements.js';
import { listeAVerifier } from './a-verifier.js';
import { textesDuCours } from './client.js';
import { calculerReference } from './reference.js';

const CARTES = 'essai/cartes/02-vorsilben.yaml';
const PROTO = '4g84caqa';
const KONTRA = 'rzbyrqna';
const Q1 = 'aa1111aa';
const Q2 = 'bb2222bb';
const Q3 = 'ee5555ee';

const DISCERNER = {
  id: Q1,
  niveau: 'discerner',
  question: 'Ein Muster ohne Vorbild: welche Vorsilbe?',
  reponse: 'proto-, denn es gibt nichts davor',
};
const EXPLIQUER = {
  id: Q2,
  niveau: 'expliquer',
  question: 'Warum steht proto- immer vorne?',
  points: ['Es ist eine Vorsilbe', 'Sie ändert das folgende Wort'],
  aide: 'Vor heisst vorne.',
  emploie: [KONTRA],
};

const TRANSFERER = {
  id: Q3,
  niveau: 'transferer',
  question: 'Wie nennst du ein ganz neues Muster?',
  points: ['Man sucht die Vorsilbe', 'Man setzt sie vor das Wort'],
};

/** L'exemple, dont la carte « proto- » porte ces questions, écrites telles quelles. */
function avecQuestions(questions: unknown): Map<string, string> {
  const fichiers = exempleDeCours();
  modifier(
    fichiers,
    CARTES,
    'verso: "erfunden, nur zur Übung"',
    `verso: "erfunden, nur zur Übung"\n    questions: ${JSON.stringify(questions)}`,
  );
  const ids = [Q1, Q2, Q3].filter((id) => JSON.stringify(questions).includes(`"id":"${id}"`));
  return modifier(fichiers, 'ids.lock', 'j5by5stz\n', `${['j5by5stz', ...ids].join('\n')}\n`);
}

const refus = (questions: unknown): string[] =>
  analyserContenus(avecQuestions(questions)).erreurs.map(({ lieu, message }) =>
    `${lieu} ${message}`.replace('cartes[0].questions', 'Q'),
  );

function lu(questions: unknown) {
  const { cours, erreurs } = analyserContenus(avecQuestions(questions));
  expect(erreurs).toEqual([]);
  return cours[0];
}

const INCONNUE = 'Ce terme ne désigne aucune carte de ce cours.';

it('une_carte_porte_des_questions_recopiees_dans_le_modele', () => {
  const cartes = lu([DISCERNER, EXPLIQUER, TRANSFERER]).modules.flatMap((m) =>
    m.type === 'cartes' ? m.cartes : [],
  );
  expect(cartes.find(({ id }) => id === PROTO)?.questions).toEqual([
    DISCERNER,
    EXPLIQUER,
    TRANSFERER,
  ]);
  expect(cartes.find(({ id }) => id === KONTRA)).not.toHaveProperty('questions');
});

it('une_question_mal_formee_est_refusee', () => {
  expect(refus([])).toEqual(['Q La liste est vide.']);
  expect(refus([{ ...DISCERNER, niveau: 'retenir' }])).toEqual([
    'Q[0].niveau Niveau inconnu : attendu « discerner », « expliquer » ou « transferer ».',
  ]);
  const { points: _points, ...sansPoints } = EXPLIQUER;
  expect(refus([{ ...sansPoints, reponse: 'x' }])).toEqual([
    'Q[0].points Champ obligatoire absent.',
    "Q[0].reponse Clé inconnue : le format 1 ne l'admet pas ici.",
  ]);
  expect(refus([{ ...EXPLIQUER, points: ['Eins'] }])).toEqual([
    'Q[0].points Attendu au moins 2 points.',
  ]);
  expect(refus([{ ...EXPLIQUER, points: ['Eins', 'eins'] }])).toEqual([
    'Q[0].points Points en double.',
  ]);
  expect(refus([{ ...DISCERNER, statut: 'source' }])).toEqual([
    "Q[0].statut Clé inconnue : le format 1 ne l'admet pas ici.",
  ]);
  expect(refus([{ ...DISCERNER, question: ' Bord' }])).toEqual([
    'Q[0].question Le texte commence ou finit par un espace.',
  ]);
  expect(refus([{ ...DISCERNER, aide: 'x'.repeat(300) }])).toEqual([]);
  expect(refus([{ ...DISCERNER, aide: 'x'.repeat(301) }])).toEqual([
    "Q[0].aide L'aide dépasse 300 caractères.",
  ]);
  expect(refus([{ ...EXPLIQUER, emploie: [] }])).toEqual(['Q[0].emploie La liste est vide.']);
  const { niveau: _niveau, ...sansNiveau } = DISCERNER;
  expect(refus([sansNiveau])).toEqual(['Q[0].niveau Champ obligatoire absent.']);
  expect(refus(['x'])).toEqual(['Q[0] Attendu des clés et leurs valeurs, trouvé un texte.']);
});

it('une_erreur_dit_le_rang_de_sa_question', () => {
  const seconde = { ...EXPLIQUER, points: ['Eins', 'eins'], emploie: [PROTO] };
  expect(refus([DISCERNER, seconde])).toEqual([
    'Q[1].points Points en double.',
    "Q[1].emploie[0] Une carte ne peut pas s'employer elle-même.",
  ]);
  expect(refus([DISCERNER, { ...EXPLIQUER, id: Q1 }])[0]).toMatch(/^Q\[1\]\.id Identifiant/);
});

it('l_identifiant_d_une_question_est_unique_et_tenu_par_ids_lock', () => {
  expect(refus([{ ...DISCERNER, id: PROTO }])[0]).toMatch(/^Q\[0\]\.id Identifiant .* en double/);
  expect(refus([{ ...DISCERNER, id: 'cc3333cc' }]).join()).toMatch(/cc3333cc/);
});

it('les_liens_d_une_question_nomment_d_autres_cartes_une_fois', () => {
  expect(refus([{ ...EXPLIQUER, emploie: [PROTO, 'dd4444dd', Q2, KONTRA, KONTRA] }])).toEqual([
    "Q[0].emploie[0] Une carte ne peut pas s'employer elle-même.",
    `Q[0].emploie[1] ${INCONNUE}`,
    `Q[0].emploie[2] ${INCONNUE}`,
    'Q[0].emploie[4] Carte employée deux fois.',
  ]);
});

it('les_liens_d_une_question_ne_ferment_aucun_cycle', () => {
  const fichiers = avecQuestions([EXPLIQUER]);
  modifier(fichiers, CARTES, 'verso: "gegen"', `verso: "gegen"\n    emploie: ["${PROTO}"]`);
  expect(analyserContenus(fichiers).erreurs).toEqual([]);
});

it('ses_textes_sont_des_textes_du_cours', () => {
  const textes = textesDuCours(lu([DISCERNER, EXPLIQUER]));
  for (const texte of [
    DISCERNER.question,
    DISCERNER.reponse,
    EXPLIQUER.question,
    ...EXPLIQUER.points,
    EXPLIQUER.aide,
  ]) {
    expect(textes).toContain(texte);
  }
});

it('elle_se_signale_par_son_propre_identifiant', () => {
  const elements = elementsSignalables(lu([DISCERNER, EXPLIQUER]).modules);
  expect(elements.get(Q1)).toEqual({
    fichier: CARTES,
    texte: DISCERNER.question,
    reponse: DISCERNER.reponse,
  });
  expect(elements.get(Q2)?.reponse).toBe(EXPLIQUER.points.join(' · '));
  expect(elements.get(PROTO)?.reponse).toBe('erfunden, nur zur Übung');
});

it('la_liste_a_relire_la_donne_avec_sa_carte', () => {
  const cours = lu([DISCERNER, EXPLIQUER, TRANSFERER]);
  for (const module of cours.modules) {
    if (module.type === 'cartes') for (const carte of module.cartes) carte.statut = 'à vérifier';
  }
  const champs = listeAVerifier(cours)
    .flatMap(({ elements }) => elements)
    .find(({ id }) => id === PROTO)?.champs;
  expect(champs?.slice(-3)).toEqual([
    { libelle: 'Unterscheiden', valeur: [DISCERNER.question, `– ${DISCERNER.reponse}`] },
    {
      libelle: 'Erklären',
      valeur: [
        EXPLIQUER.question,
        ...EXPLIQUER.points.map((point) => `– ${point}`),
        `Merkhilfe: ${EXPLIQUER.aide}`,
      ],
    },
    {
      libelle: 'Übertragen',
      valeur: [TRANSFERER.question, ...TRANSFERER.points.map((point) => `– ${point}`)],
    },
  ]);
});

it('l_instantane_la_porte_et_reste_celui_d_avant_sans_question', () => {
  expect(calculerReference(lu([DISCERNER, EXPLIQUER, TRANSFERER])).questions).toEqual([
    { carte: PROTO, ...DISCERNER },
    { carte: PROTO, ...EXPLIQUER },
    { carte: PROTO, ...TRANSFERER },
  ]);
  const { cours } = analyserContenus(exempleDeCours());
  expect(calculerReference(cours[0])).not.toHaveProperty('questions');
});

it('le_cours_servi_les_porte_et_le_sens_direct_seul_les_recoit', () => {
  const ecrites = [DISCERNER, EXPLIQUER, TRANSFERER];
  const recu = JSON.parse(JSON.stringify(versCoursServi(lu(ecrites)))) as CoursServi;
  expect(coursServiUtilisable(recu)).toBe(true);
  const deLaCarte = preparerCours(recu).unites.filter(({ carte }) => carte === PROTO);
  expect(deLaCarte.map(({ sens }) => sens)).toEqual(['direct', 'inverse']);
  expect(deLaCarte[0]?.questions).toEqual(ecrites);
  expect(deLaCarte[1]).not.toHaveProperty('questions');
  // Une carte sans question part sans la clé.
  const [sans] = analyserContenus(exempleDeCours()).cours;
  const cartes = versCoursServi(sans).modules.flatMap((module) =>
    module.type === 'cartes' ? module.cartes : [],
  );
  expect(cartes).not.toHaveLength(0);
  for (const carte of cartes) expect(carte).not.toHaveProperty('questions');
});

it('une_question_illisible_est_ignoree_et_sa_carte_reste', () => {
  const recu = JSON.parse(JSON.stringify(versCoursServi(lu([DISCERNER])))) as CoursServi;
  const carte = recu.modules
    .flatMap((module) => (module.type === 'cartes' ? module.cartes : []))
    .find(({ id }) => id === PROTO) as unknown as Record<string, unknown>;
  for (const illisible of [null, 42, [], [null], [{ ...DISCERNER, niveau: 'inventer' }]]) {
    carte.questions = illisible;
    expect(coursServiUtilisable(recu)).toBe(true);
    const unite = preparerCours(recu).unites.find(({ id }) => id === PROTO);
    expect(unite).toBeDefined();
    expect(unite).not.toHaveProperty('questions');
  }
});
