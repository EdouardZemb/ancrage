import { expect, it } from 'vitest';
import type { EtapeDePlanning } from '../contenu/modele.js';
import { coursAvecChampsDElement, coursAvecDeuxGroupesDeTextes } from '../cours/cours.fixture.js';
import { preparerCours } from '../cours/prepare.js';
import type { CoursServi } from '../cours/servi.js';
import { examenRemisDeTest, pretestDeTest, reponseDeTest } from '../evenements.fixture.js';
import type { Evenement } from '../journal/evenement.js';
import {
  type EtapeDuJour,
  etapesDuJour,
  etapesQuiTiennent,
  QUESTIONS_DE_LA_REGLE,
  secondesDuJour,
} from './etapes-du-jour.js';

/*
 * Les étapes de la journée dans un cours de langue (lot LG5). Données factices, écrites à la main
 * (invariant 7) : le cours de test, dit d'anglais, dont les textes s'écoutent.
 */

const LUNDI = '2027-01-11';
const MARDI = '2027-01-12';
const MERCREDI = '2027-01-13';
const JEUDI = '2027-01-14';
/** Les secondes d'une réponse. */
const RYTHME = 10;

interface Essai {
  langue?: string | null;
  /** Les modules de la semaine en cours. */
  modules?: string[];
  /** L'étape de la famille « Artikel » ; `null` : aucune. */
  famille?: string | null;
  explication?: string;
  /** Les parties de la fiche qui enseignent la règle, par leur rang. */
  regles?: number[];
  /** Les textes qui s'écoutent ; tous par défaut. */
  sonores?: string[];
  autresEtapes?: EtapeDePlanning[];
  questions?: string[];
}

/** Le cours : l'étape « Semaine 1 » s'ouvre le lundi, et cite les exercices, la fiche et les textes. */
function leCours({
  langue = 'en',
  famille = 'ex000001',
  explication,
  regles = [],
  sonores,
  questions = ['fb000013'],
}: Essai = {}) {
  // Une phrase à un trou, pour qu'elle se pose seule.
  const servi = coursAvecChampsDElement(coursAvecDeuxGroupesDeTextes(), 'fb000010', {
    texte: 'Das ___ hat vier Kammern.',
    reponses: ['Herz'],
  });
  const modules = servi.modules.map((module) => {
    if (module.type === 'exercices') {
      const [artikel, ...autres] = module.familles;
      const champs = {
        ...(famille === null ? {} : { etape: famille }),
        ...(explication === undefined ? {} : { regle: explication }),
      };
      return { ...module, familles: [{ ...artikel, ...champs }, ...autres] };
    }
    if (module.type === 'feuille') {
      return {
        ...module,
        parties: module.parties.map((partie, rang) => ({
          ...partie,
          ...(regles.includes(rang) ? { regle: true } : {}),
          taches: partie.taches.map((tache) =>
            tache.genre === 'ouverte'
              ? {
                  ...tache,
                  questions: questions.map((id) => ({
                    id,
                    question: `Frage ${id}`,
                    reponse: 'Antwort',
                    statut: 'source',
                  })),
                }
              : tache,
          ),
        })),
      };
    }
    if (module.type !== 'texte-annote') return module;
    return {
      ...module,
      textes: module.textes.map((texte) =>
        sonores === undefined || sonores.includes(texte.id) ? { ...texte, aEcouter: true } : texte,
      ),
    };
  });
  return preparerCours({
    ...servi,
    modules,
    ...(langue === null ? {} : { langueApprise: langue }),
  } as CoursServi);
}

function lePlanning({
  modules = ['ex000001', 'fe000001', 'te000001'],
  autresEtapes = [],
}: Essai = {}) {
  const etape: EtapeDePlanning = { titre: 'Semaine 1', seance: LUNDI, genre: 'cours', modules };
  return { planning: { etapes: [etape, ...autresEtapes] }, depart: LUNDI, examen: undefined };
}

const etapes = (essai: Essai = {}, evenements: Evenement[] = [], aujourdhui = MARDI) =>
  etapesDuJour(leCours(essai), lePlanning(essai), { evenements, aujourdhui }, RYTHME);

function celle<G extends EtapeDuJour['genre']>(genre: G, ...essai: Parameters<typeof etapes>) {
  return etapes(...essai).find(
    (etape): etape is Extract<EtapeDuJour, { genre: G }> => etape.genre === genre,
  );
}

const questionsDeLaRegle = (...essai: Parameters<typeof etapes>) =>
  celle('regle', ...essai)?.questions.map(({ posable }) => posable.id);

/** Des réponses, une par seconde dans leur ordre, à midi. */
const reponses = (...donnees: [unite: string, juste: boolean, jour: string][]) =>
  donnees.map(([unite, juste, jour], n) =>
    reponseDeTest(n + 1, unite, juste, `${jour}T12:00:${String(n).padStart(2, '0')}+01:00`),
  );

it('une_journee_neuve_propose_la_regle_le_dialogue_puis_la_chose_a_dire', () => {
  expect(etapes().map(({ genre }) => genre)).toEqual(['regle', 'dialogue', 'parler']);
});

it('aucune_etape_hors_d_un_cours_de_langue_ni_sans_semaine_en_cours', () => {
  expect(etapes({ langue: null })).toEqual([]);
  // Une langue que ce client ne connaît pas compte comme absente.
  expect(etapes({ langue: 'xx' })).toEqual([]);
  expect(etapes({}, [], '2027-01-10')).toEqual([]);
});

it('la_regle_prend_les_questions_de_la_famille_de_la_semaine_avec_son_explication', () => {
  const regle = celle('regle', { explication: 'Drei Artikel.' });
  expect(regle?.questions.map(({ posable, explication }) => [posable.id, explication])).toEqual([
    ['e1000001', 'Drei Artikel.'],
    ['e1000002', 'Drei Artikel.'],
    ['e1000003', 'Drei Artikel.'],
  ]);
  expect(regle?.questions[0]?.posable).toMatchObject({
    genre: 'exercice',
    famille: { libelle: 'Artikel' },
    exercice: { reponse: 'der' },
  });
  // Trente secondes de lecture, puis trois réponses.
  expect(regle?.secondes).toBe(60);
  // Sans explication écrite, la question n'en porte pas.
  expect(celle('regle')?.questions[0]).not.toHaveProperty('explication');
});

it('une_famille_sans_etape_ou_d_une_autre_semaine_n_est_pas_la_regle', () => {
  expect(celle('regle', { famille: null })).toBeUndefined();
  expect(celle('regle', { famille: 'te000002' })).toBeUndefined();
  expect(celle('regle', { modules: ['te000001'] })).toBeUndefined();
});

it('un_cours_sans_exercices_garde_ses_autres_etapes', () => {
  const { exercices: _exercices, ...cours } = leCours();
  const lu = { evenements: [], aujourdhui: MARDI };
  expect(etapesDuJour(cours, lePlanning(), lu, RYTHME).map(({ genre }) => genre)).toEqual([
    'dialogue',
    'parler',
  ]);
});

it('sans_famille_la_regle_prend_les_parties_marquees_de_la_fiche', () => {
  const essai = { famille: null, regles: [1, 2] };
  const regle = celle('regle', essai);
  // Les mots à corriger ne se posent pas seuls dans la journée.
  expect(regle?.questions.map(({ posable, explication }) => [posable.id, explication])).toEqual([
    ['fb000007', 'Wählen Sie die richtige Antwort.'],
    ['fb000008', 'Richtig oder falsch?'],
    ['fb000009', 'Richtig oder falsch?'],
    ['fb000010', 'Ergänzen Sie mit den Wörtern der Liste.'],
    ['fb000011', 'Ergänzen Sie.'],
  ]);
  expect(regle?.questions.map(({ posable }) => posable.genre)).toEqual([
    'fermee',
    'fermee',
    'fermee',
    'exercice',
    'exercice',
  ]);
  // Une seule partie marquée, et une fiche d'une autre semaine.
  expect(questionsDeLaRegle({ famille: null, regles: [2] })).toEqual(['fb000010', 'fb000011']);
  expect(questionsDeLaRegle({ ...essai, modules: ['te000001'] })).toBeUndefined();
});

it('une_famille_de_la_semaine_passe_avant_les_parties_de_sa_fiche', () => {
  expect(questionsDeLaRegle({ regles: [1] })).toEqual(['e1000001', 'e1000002', 'e1000003']);
});

it('une_question_deja_repondue_ne_revient_pas_et_la_regle_finie_disparait', () => {
  const deux = reponses(['e1000001', false, LUNDI], ['e1000002', true, MARDI]);
  expect(questionsDeLaRegle({}, deux)).toEqual(['e1000003']);
  expect(
    questionsDeLaRegle({}, [
      ...deux,
      reponseDeTest(9, 'e1000003', true, `${MARDI}T13:00:00+01:00`),
    ]),
  ).toBeUndefined();
});

it('la_regle_pose_huit_questions_par_jour_au_plus', () => {
  const cours = leCours();
  const [famille] = cours.exercices?.familles ?? [];
  const [modele] = famille?.exercices ?? [];
  if (famille === undefined || modele === undefined) throw new Error('le cours de test a changé');
  const ids = Array.from({ length: 18 }, (_, n) => `r${String(n).padStart(7, '0')}`);
  famille.exercices = ids.map((id) => ({ ...modele, id }));
  const questions = (evenements: Evenement[], aujourdhui: string) => {
    const [premiere] = etapesDuJour(cours, lePlanning(), { evenements, aujourdhui }, RYTHME);
    return premiere?.genre === 'regle' ? premiere.questions.map(({ posable }) => posable.id) : [];
  };
  const justes = (nombre: number, jour: string) =>
    reponses(...ids.slice(0, nombre).map((id): [string, boolean, string] => [id, true, jour]));

  expect(QUESTIONS_DE_LA_REGLE).toBe(8);
  expect(questions([], MARDI)).toEqual(ids.slice(0, 8));
  expect(questions(justes(3, MARDI), MARDI)).toEqual(ids.slice(3, 8));
  expect(questions(justes(8, MARDI), MARDI)).toEqual([]);
  expect(questions(justes(8, MARDI), MERCREDI)).toEqual(ids.slice(8, 16));
  // Revue le lendemain, une question ne prend pas la place d'une nouvelle.
  const revues = [
    ...justes(8, MARDI),
    reponseDeTest(50, ids[0] ?? '', true, `${MERCREDI}T12:00:00+01:00`),
  ];
  expect(questions(revues, MERCREDI)).toEqual(ids.slice(8, 16));
});

it('le_dialogue_est_le_premier_de_la_semaine_jamais_reussi', () => {
  expect(celle('dialogue')).toMatchObject({ rang: 0, texte: { id: 't1000001' } });
  // Un texte réussi avant la semaine ne se propose plus ; un texte manqué, si.
  const avant = '2027-01-09';
  expect(celle('dialogue', {}, reponses(['t1000001', true, avant]))?.rang).toBe(1);
  expect(celle('dialogue', {}, reponses(['t1000001', false, avant]))?.rang).toBe(0);
  // Une carte ou un exercice répondu cette semaine n'est pas un dialogue commencé.
  expect(celle('dialogue', {}, reponses(['e1000001', true, MARDI]))?.rang).toBe(0);
  // Un texte sans son ne s'écoute pas.
  expect(celle('dialogue', { sonores: ['t1000002'] })?.rang).toBe(1);
  expect(celle('dialogue', { sonores: [] })).toBeUndefined();
});

it('le_dialogue_suit_les_modules_de_l_etape_puis_les_autres_ouverts', () => {
  expect(celle('dialogue', { modules: ['te000002'] })).toMatchObject({
    rang: 2,
    texte: { id: 't3000001' },
  });
  expect(celle('dialogue', { modules: ['fe000001'] })?.rang).toBe(0);
  // Un module d'une semaine à venir reste fermé.
  const plusTard = (modules: string[]): EtapeDePlanning[] => [
    { titre: 'Semaine 2', seance: '2027-01-18', genre: 'cours', modules },
  ];
  expect(
    celle('dialogue', { modules: ['fe000001'], autresEtapes: plusTard(['te000001']) })?.rang,
  ).toBe(2);
  expect(
    celle('dialogue', { modules: ['fe000001'], autresEtapes: plusTard(['te000001', 'te000002']) }),
  ).toBeUndefined();
});

it('le_dialogue_lu_cette_semaine_revient_jusqu_a_deux_jours_reussis_une_fois_par_jour', () => {
  const lundi: [string, boolean, string] = ['t1000002', true, LUNDI];
  // Le texte commencé cette semaine reste celui de la semaine, le jour de l'ouverture compris.
  expect(celle('dialogue', {}, reponses(lundi))?.rang).toBe(1);
  expect(celle('dialogue', {}, reponses(lundi), LUNDI)).toBeUndefined();
  const manque: [string, boolean, string] = ['t1000002', false, MARDI];
  expect(celle('dialogue', {}, reponses(lundi, manque))).toBeUndefined();
  expect(celle('dialogue', {}, reponses(lundi, manque), MERCREDI)?.rang).toBe(1);
  const reussi: [string, boolean, string] = ['t1000002', true, MERCREDI];
  // Réussi deux jours, il laisse la place au premier jamais réussi, à partir du lendemain.
  expect(celle('dialogue', {}, reponses(lundi, manque, reussi), MERCREDI)).toBeUndefined();
  expect(celle('dialogue', {}, reponses(lundi, manque, reussi), JEUDI)?.rang).toBe(0);
  // Un autre commencé entre-temps attend lui aussi le lendemain.
  const autre: [string, boolean, string] = ['t1000001', false, MARDI];
  expect(celle('dialogue', {}, reponses(lundi, autre, reussi), MERCREDI)).toBeUndefined();
  expect(celle('dialogue', {}, reponses(lundi, autre, reussi), JEUDI)?.rang).toBe(0);
  // Les jours réussis se comptent dialogue par dialogue.
  const unJourChacun = reponses(lundi, ['t1000001', true, MARDI]);
  expect(celle('dialogue', {}, unJourChacun, MERCREDI)?.rang).toBe(1);
  // Tous réussis deux jours, plus rien.
  const tous = ['t1000001', 't1000002', 't3000001'].flatMap((id): [string, boolean, string][] => [
    [id, true, LUNDI],
    [id, true, MARDI],
  ]);
  expect(celle('dialogue', {}, reponses(...tous), MERCREDI)).toBeUndefined();
  // Deux réussites du même jour n'en font qu'un, et celles d'avant la semaine ne comptent pas.
  expect(celle('dialogue', {}, reponses(lundi, lundi), MARDI)?.rang).toBe(1);
  expect(
    celle('dialogue', {}, reponses(['t1000002', true, '2027-01-09'], lundi), MARDI)?.rang,
  ).toBe(1);
  // Un autre texte lu ensuite ne le remplace pas, ni ne compte pour lui.
  expect(celle('dialogue', {}, reponses(lundi, ['t1000001', true, MARDI]))?.rang).toBe(1);
});

it('la_duree_d_un_dialogue_compte_deux_ecoutes_et_ses_reponses', () => {
  // « Pfanne mit EL und Rösti. » : 24 caractères, deux termes et une question.
  expect(celle('dialogue')?.secondes).toBeCloseTo((2 * 24) / 13 + 3 * RYTHME, 6);
});

it('la_chose_a_dire_prend_les_questions_jamais_repondues_puis_les_manquees', () => {
  const essai = { questions: ['q0000001', 'q0000002', 'q0000003'] };
  const question = (evenements: Evenement[], aujourdhui = MERCREDI) =>
    celle('parler', essai, evenements, aujourdhui)?.question.id;
  expect(celle('parler', essai)).toMatchObject({ question: { id: 'q0000001' }, secondes: 120 });
  const une: [string, boolean, string] = ['q0000001', false, LUNDI];
  expect(question(reponses(une))).toBe('q0000002');
  // Une seule par jour.
  expect(question(reponses(une), LUNDI)).toBeUndefined();
  const toutes: [string, boolean, string][] = [
    une,
    ['q0000002', true, LUNDI],
    ['q0000003', false, MARDI],
  ];
  expect(question(reponses(...toutes))).toBe('q0000001');
  // La dernière réponse seule compte.
  expect(question(reponses(...toutes, ['q0000001', true, MARDI]))).toBe('q0000003');
  expect(
    question(reponses(...toutes, ['q0000001', true, MARDI], ['q0000003', true, MARDI])),
  ).toBeUndefined();
});

it('la_chose_a_dire_vient_de_la_premiere_partie_ouverte_de_la_fiche_de_la_semaine', () => {
  expect(celle('parler', { modules: ['te000001'] })).toBeUndefined();
  expect(celle('parler', { questions: [] })).toBeUndefined();
  const cours = leCours();
  const [feuille] = cours.feuilles;
  const derniere = feuille.parties.at(-1);
  if (derniere === undefined) throw new Error('le cours de test a changé');
  const suite = structuredClone(derniere);
  for (const tache of suite.taches) {
    if (tache.genre === 'ouverte') tache.questions = [{ ...tache.questions[0], id: 'q0000009' }];
  }
  feuille.parties.push(suite);
  const evenements = reponses(['fb000013', true, LUNDI]);
  const genres = etapesDuJour(cours, lePlanning(), { evenements, aujourdhui: MARDI }, RYTHME);
  expect(genres.map(({ genre }) => genre)).not.toContain('parler');
});

it('le_temps_du_jour_compte_chaque_element_une_fois_les_textes_et_l_oral_a_leur_duree', () => {
  const cours = leCours();
  const evenements = reponses(
    ['e1000001', false, MARDI],
    ['e1000001', true, MARDI],
    ['e1000002', true, LUNDI],
    ['fb000013', true, MARDI],
    ['t1000001', true, MARDI],
  );
  const texte = celle('dialogue')?.secondes ?? 0;
  expect(secondesDuJour(cours, evenements, MARDI, RYTHME)).toBeCloseTo(10 + 120 + texte, 6);
  expect(secondesDuJour(cours, evenements, LUNDI, RYTHME)).toBe(10);
  expect(secondesDuJour(cours, [], MARDI, RYTHME)).toBe(0);
});

it('un_examen_remis_n_est_pas_une_reponse_de_la_journee', () => {
  const remis = [examenRemisDeTest('cm5r8t23', 1, `${MARDI}T12:00:00+01:00`)];
  expect(secondesDuJour(leCours(), remis, MARDI, RYTHME)).toBe(0);
});

it('un_pretest_ne_compte_ni_dans_le_temps_ni_dans_la_regle', () => {
  const pretest = [pretestDeTest(1, 'e1000001', false, `${MARDI}T12:00:00+01:00`)];
  expect(secondesDuJour(leCours(), pretest, MARDI, RYTHME)).toBe(0);
  expect(questionsDeLaRegle({}, pretest)).toHaveLength(3);
});

it('une_etape_tient_si_la_moitie_de_sa_duree_tient', () => {
  const faire = (...durees: number[]) =>
    durees.map((secondes) => ({ secondes, genre: 'regle', questions: [] }) as EtapeDuJour);
  const tiennent = (reste: number, ...durees: number[]) =>
    etapesQuiTiennent(faire(...durees), reste).map(({ secondes }) => secondes);
  expect(tiennent(50, 100)).toEqual([100]);
  expect(tiennent(49, 100)).toEqual([]);
  // La première prise laisse moins de place à la suivante.
  expect(tiennent(160, 100, 120)).toEqual([100, 120]);
  expect(tiennent(159, 100, 120)).toEqual([100]);
  // Une plus courte passe après une plus longue qui ne tient pas.
  expect(tiennent(60, 200, 100)).toEqual([100]);
  expect(tiennent(Number.POSITIVE_INFINITY, 200, 100)).toEqual([200, 100]);
});

/* Les règles composées (lot LG6) : la famille « Artikel » compose ses phrases. */

const COMPOSE = {
  id: 'gr000001',
  invite: '___ Igel {n}.',
  reponse: 'der',
  places: [
    { nom: 'n', mots: Array.from({ length: 30 }, (_, n) => ({ champs: { texte: `${n}` } })) },
  ],
  fautes: [{ code: 'genre', nom: 'das falsche Geschlecht', reponses: ['die'], explication: '' }],
};
const DECOUVERTE = ['e1000001', 'e1000002', 'e1000003'].map((unite): [string, boolean, string] => [
  unite,
  true,
  LUNDI,
]);

function etapesComposees(evenements: Evenement[], aujourdhui: string) {
  const cours = leCours();
  const familles = (cours.exercices?.familles ?? []).map((famille, rang) =>
    rang === 0 ? { ...famille, compose: COMPOSE } : famille,
  );
  const avecRegle = { ...cours, exercices: { ...cours.exercices, familles } } as typeof cours;
  return {
    cours: avecRegle,
    etapes: etapesDuJour(avecRegle, lePlanning(), { evenements, aujourdhui }, RYTHME),
  };
}

it('une_regle_composee_se_revise_apres_la_regle_de_la_semaine_et_son_bilan_vient_en_dernier', () => {
  const genres = (evenements: Evenement[], jour: string) =>
    etapesComposees(evenements, jour).etapes.map(({ genre, secondes }) => [genre, secondes]);
  const decouverte = reponses(...DECOUVERTE);
  expect(genres(decouverte, LUNDI).map(([genre]) => genre)).toEqual(['dialogue', 'parler']);
  expect(genres(decouverte, MARDI)).toEqual([
    ['revision', 5 * RYTHME],
    ['dialogue', expect.any(Number)],
    ['parler', 120],
  ]);
  const ratees = Array.from({ length: 5 }, (_, n) => ({
    ...reponseDeTest(50 + n, COMPOSE.id, false, `${MARDI}T13:00:0${n}+01:00`),
    resultat: { juste: false, mode: 'choix', faute: 'genre' },
  })) as Evenement[];
  const { cours, etapes } = etapesComposees([...decouverte, ...ratees], MERCREDI);
  expect(etapes.map(({ genre }) => genre)).toEqual(['dialogue', 'parler', 'bilan']);
  expect(etapes.at(-1)).toMatchObject({ faute: 'das falsche Geschlecht', secondes: 10 * RYTHME });
  // Chaque phrase compte dans le temps du jour, sous le même identifiant.
  expect(secondesDuJour(cours, [...decouverte, ...ratees], MARDI, RYTHME)).toBe(5 * RYTHME);
  expect(secondesDuJour(cours, decouverte, LUNDI, RYTHME)).toBe(3 * RYTHME);
});
