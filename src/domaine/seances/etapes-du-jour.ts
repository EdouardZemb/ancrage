import { lireLangueApprise } from '../cartes/phrases.js';
import type { EtapeDePlanning, QuestionOuverte, TexteAnnote } from '../contenu/modele.js';
import type { CoursPrepare, ModuleServiDe } from '../cours/prepare.js';
import type { Evenement } from '../journal/evenement.js';
import { jourDe } from '../journal/temps.js';
import {
  famillesComposees,
  type RevisionDeRegle,
  reglesDuJour,
} from '../phrases/regles-du-jour.js';
import { journalDesRevisions } from '../progression/etat.js';
import { elementsTirables } from './feuilles.js';
import { type Posable, posableDeFiche } from './heute.js';
import { modulesFermes, ouvertureDe } from './planning.js';
import { etapeDuPas, etapesDuPas, type PlanningDuJour } from './semestre.js';
import { jetonsDuTexte, textesAnnotes } from './textes.js';

/*
 * Les étapes de la journée (lot LG5) : dans un cours de langue, ce que « Aujourd'hui » propose une fois
 * les cartes faites, tant qu'il reste du temps. La règle de la semaine, le dialogue, puis une chose à
 * dire. Tout se dérive du cours, du planning et du journal (LG5-D4) : une étape faite ne se propose
 * plus, sur aucun appareil. Le domaine ne lit ni l'horloge ni le hasard.
 */

/** Les questions de la règle, par jour (LG5-D5). */
export const QUESTIONS_DE_LA_REGLE = 8;
/** Les jours où le dialogue d'une semaine se réussit avant de ne plus se proposer (LG5-D6). */
export const JOURS_DU_DIALOGUE = 2;
/** Le temps de lire une explication, et celui de dire une chose et de la comparer (LG5-D8). */
const SECONDES_D_UNE_EXPLICATION = 30;
export const SECONDES_POUR_DIRE = 120;
/** Un dialogue s'écoute deux fois, à ce nombre de caractères par seconde. */
const ECOUTES = 2;
const CARACTERES_PAR_SECONDE = 13;

/** Une question de la règle, et l'explication qui la précède. */
export interface QuestionDeRegle {
  posable: Posable;
  explication?: string;
}

/** Une étape de la journée, et le temps qu'elle demande. */
export type EtapeDuJour = { secondes: number } & (
  | { genre: 'regle'; questions: readonly QuestionDeRegle[] }
  /** `rang` : celui du texte parmi tous ceux du cours. */
  | { genre: 'dialogue'; rang: number; texte: TexteAnnote }
  | { genre: 'parler'; question: QuestionOuverte }
  /** Une règle composée à réviser, puis celle dont une faute revient (LG6-D8, D9). */
  | ({ genre: 'revision' | 'bilan' } & RevisionDeRegle)
);

export type GenreDEtape = EtapeDuJour['genre'];

/** Une réponse du journal, à son jour. */
interface Reponse {
  unite: string;
  jour: string;
  juste: boolean;
}

function reponsesDuJournal(evenements: readonly Evenement[]): Reponse[] {
  return journalDesRevisions(evenements).flatMap((evenement) =>
    evenement.type === 'reponse'
      ? [
          {
            unite: evenement.unite,
            jour: jourDe(evenement.repondu_a),
            juste: evenement.resultat.juste,
          },
        ]
      : // Stryker disable next-line ArrayDeclaration: équivalent, une chaîne n'a ni unité ni jour
        [],
  );
}

/** Le temps d'un texte à écouter : ses écoutes, puis une réponse par terme et par question. */
export function secondesDuTexte(texte: TexteAnnote, rythme: number): number {
  const jetons = jetonsDuTexte(texte);
  const longueur = texte.segments.reduce(
    (total, segment) => total + ('jeton' in segment ? segment.jeton.forme : segment.texte).length,
    0,
  );
  return (
    (ECOUTES * longueur) / CARACTERES_PAR_SECONDE +
    (jetons.length + texte.questions.length) * rythme
  );
}

const questionsOuvertes = (partie: ModuleServiDe<'feuille'>['parties'][number]) =>
  partie.taches.flatMap((tache) => (tache.genre === 'ouverte' ? tache.questions : []));

/**
 * Le temps passé aujourd'hui (LG5-D8) : chaque élément répondu coûte `rythme` secondes, un texte ses
 * écoutes en plus, une question ouverte le temps de la dire.
 */
export function secondesDuJour(
  cours: CoursPrepare,
  evenements: readonly Evenement[],
  aujourdhui: string,
  rythme: number,
): number {
  const couts = new Map<string, number>();
  for (const { texte } of textesAnnotes(cours)) couts.set(texte.id, secondesDuTexte(texte, rythme));
  for (const question of cours.feuilles.flatMap(({ parties }) =>
    parties.flatMap(questionsOuvertes),
  )) {
    couts.set(question.id, SECONDES_POUR_DIRE);
  }
  const duJour = reponsesDuJournal(evenements).flatMap(({ unite, jour }) =>
    jour === aujourdhui ? unite : [],
  );
  // Une règle composée pose une phrase neuve à chaque réponse : chacune compte.
  const regles = new Set(famillesComposees(cours).map(({ compose }) => compose.id));
  const phrases = duJour.filter((unite) => regles.has(unite)).length;
  const unites = new Set(duJour.filter((unite) => !regles.has(unite)));
  return [...unites].reduce(
    (total, unite) => total + (couts.get(unite) ?? rythme),
    phrases * rythme,
  );
}

/**
 * Les questions de la règle d'une étape du planning (LG5-D3) : ses familles d'exercices ; sans
 * famille, les parties marquées de ses fiches, dont la consigne explique la règle.
 */
export function questionsDeLaRegle(
  cours: CoursPrepare,
  { modules }: Pick<EtapeDePlanning, 'modules'>,
): QuestionDeRegle[] {
  // Stryker disable next-line ArrayDeclaration: équivalent, une chaîne n'a pas d'étape
  const familles = (cours.exercices?.familles ?? []).filter(({ etape }) =>
    modules.some((module) => module === etape),
  );
  if (familles.length > 0) {
    return familles.flatMap((famille) =>
      famille.exercices.map((exercice) => ({
        posable: { genre: 'exercice', id: exercice.id, famille, exercice },
        ...(famille.regle === undefined ? {} : { explication: famille.regle }),
      })),
    );
  }
  return fichesDe(cours, modules).flatMap((feuille) =>
    feuille.parties
      .filter(({ regle }) => regle === true)
      .flatMap(({ titre, taches }) =>
        taches.flatMap((tache) =>
          elementsTirables(
            [{ ...feuille, parties: [{ titre, taches: [tache] }] }],
            ['qcm', 'vrai-faux', 'trous'],
          ).map((tirable) => ({
            posable: posableDeFiche(tirable),
            explication: tache.consigne,
          })),
        ),
      ),
  );
}

const fichesDe = (cours: CoursPrepare, modules: readonly string[]) =>
  cours.feuilles.filter(({ id }) => modules.includes(id));

/**
 * La règle de la semaine : ses questions jamais répondues, ce qu'il en reste pour aujourd'hui. Chaque
 * étape du pas a la sienne, prise à ses familles ou à ses fiches.
 */
function regleDuJour(
  cours: CoursPrepare,
  etapes: readonly EtapeDePlanning[],
  premieres: ReadonlyMap<string, string>,
  aujourdhui: string,
  rythme: number,
): EtapeDuJour | undefined {
  const toutes = etapes.flatMap((etape) => questionsDeLaRegle(cours, etape));
  const duJour = toutes.filter(({ posable }) => premieres.get(posable.id) === aujourdhui).length;
  const questions = toutes
    .filter(({ posable }) => !premieres.has(posable.id))
    .slice(0, Math.max(0, QUESTIONS_DE_LA_REGLE - duJour));
  if (questions.length === 0) return undefined;
  const secondes = SECONDES_D_UNE_EXPLICATION + questions.length * rythme;
  return { genre: 'regle', questions, secondes };
}

/**
 * Le dialogue du jour (LG5-D6), un par jour : celui commencé depuis l'ouverture de l'étape, jusqu'à deux
 * jours réussis ; sinon le premier jamais réussi, parmi ceux que l'étape cite, puis parmi ceux des
 * modules ouverts.
 */
function dialogueDuJour(
  cours: CoursPrepare,
  etape: EtapeDePlanning,
  reponses: readonly Reponse[],
  { planning, depart }: PlanningDuJour,
  aujourdhui: string,
  rythme: number,
): EtapeDuJour | undefined {
  const textes = textesAnnotes(cours).map(({ texte, module }, rang) => ({ texte, module, rang }));
  const aEcouter = textes.filter(({ texte }) => texte.aEcouter === true);
  const ids = new Set(aEcouter.map(({ texte }) => texte.id));
  const lectures = reponses.filter(({ unite }) => ids.has(unite));
  const ouverture = ouvertureDe(etape, depart);
  const avant = lectures.filter(({ jour }) => jour >= ouverture && jour < aujourdhui);
  const joursReussis = (id: string): number =>
    new Set(avant.filter(({ unite, juste }) => unite === id && juste).map(({ jour }) => jour)).size;
  // Jugé au matin : réussi aujourd'hui, il reste celui du jour, et ne laisse sa place que demain.
  const commence = avant.find(({ unite }) => joursReussis(unite) < JOURS_DU_DIALOGUE)?.unite;
  const luAujourdhui = lectures.some(
    ({ unite, jour }) => jour === aujourdhui && (commence === undefined || unite === commence),
  );
  if (luAujourdhui) return undefined;
  const reussis = new Set(lectures.filter(({ juste }) => juste).map(({ unite }) => unite));
  const fermes = modulesFermes(planning, depart, aujourdhui);
  const jamaisReussis = aEcouter.filter(
    ({ texte, module }) => !reussis.has(texte.id) && !fermes.has(module.id),
  );
  const choisi =
    commence === undefined
      ? (jamaisReussis.find(({ module }) => etape.modules.includes(module.id)) ?? jamaisReussis[0])
      : aEcouter.find(({ texte }) => texte.id === commence);
  if (choisi === undefined) return undefined;
  const { texte, rang } = choisi;
  return { genre: 'dialogue', rang, texte, secondes: secondesDuTexte(texte, rythme) };
}

/** Ce qu'une étape donne à dire : les questions ouvertes de la première partie de sa fiche qui en a. */
export function chosesADire(
  cours: CoursPrepare,
  { modules }: Pick<EtapeDePlanning, 'modules'>,
): QuestionOuverte[] {
  return fichesDe(cours, modules).flatMap(
    ({ parties }) => parties.map(questionsOuvertes).find((ouvertes) => ouvertes.length > 0) ?? [],
  );
}

/**
 * La chose à dire (LG5-D7) : une question ouverte par jour, de la première partie de la fiche qui en
 * a. Celles jamais répondues d'abord, puis celles dont la dernière réponse est fausse.
 */
function choseADire(
  cours: CoursPrepare,
  etape: EtapeDePlanning,
  reponses: readonly Reponse[],
  aujourdhui: string,
): EtapeDuJour | undefined {
  const questions = chosesADire(cours, etape);
  const dernieres = new Map(reponses.map((reponse) => [reponse.unite, reponse]));
  if (questions.some(({ id }) => dernieres.get(id)?.jour === aujourdhui)) return undefined;
  const question =
    questions.find(({ id }) => !dernieres.has(id)) ??
    // Stryker disable next-line OptionalChaining: équivalent, toutes ont ici une dernière réponse (elle garde le typage)
    questions.find(({ id }) => dernieres.get(id)?.juste === false);
  return question && { genre: 'parler', question, secondes: SECONDES_POUR_DIRE };
}

/**
 * Les étapes qui restent à faire au jour `aujourdhui`, dans leur ordre ; aucune hors d'un cours de
 * langue, ni sans étape du planning en cours (LG5-D1, LG5-D2). `rythme` : les secondes d'une réponse.
 */
export function etapesDuJour(
  cours: CoursPrepare,
  lu: PlanningDuJour,
  { evenements, aujourdhui }: { evenements: readonly Evenement[]; aujourdhui: string },
  rythme: number,
): EtapeDuJour[] {
  if (lireLangueApprise(cours.cours.langueApprise) === undefined) return [];
  const etape = etapeDuPas(lu, aujourdhui);
  if (etape === undefined) return [];
  const reponses = reponsesDuJournal(evenements);
  const premieres = new Map<string, string>();
  for (const { unite, jour } of reponses) {
    if (!premieres.has(unite)) premieres.set(unite, jour);
  }
  const regles = reglesDuJour(cours, evenements, aujourdhui).map(
    (regle): EtapeDuJour => ({
      genre: regle.faute === undefined ? 'revision' : 'bilan',
      ...regle,
      secondes: regle.phrases.length * rythme,
    }),
  );
  return [
    regleDuJour(cours, etapesDuPas(lu, aujourdhui), premieres, aujourdhui, rythme),
    ...regles.filter(({ genre }) => genre === 'revision'),
    dialogueDuJour(cours, etape, reponses, lu, aujourdhui, rythme),
    choseADire(cours, etape, reponses, aujourdhui),
    ...regles.filter(({ genre }) => genre === 'bilan'),
  ].filter((etapeDuJour) => etapeDuJour !== undefined);
}

/**
 * Les étapes qui tiennent dans `reste` secondes, l'une après l'autre : chacune si la moitié de sa durée
 * tient encore (LG5-D8). Une plus courte peut tenir après une plus longue qui ne tient pas.
 */
export function etapesQuiTiennent(
  etapes: readonly EtapeDuJour[],
  reste: number,
): readonly EtapeDuJour[] {
  let libre = reste;
  return etapes.filter(({ secondes }) => {
    if (secondes / 2 > libre) return false;
    libre -= secondes;
    return true;
  });
}
