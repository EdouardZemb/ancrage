import type {
  DefinitionEnPoints,
  ExplicationDeCarte,
  LangueApprise,
  ModuleCartes,
  QuestionDeCarte,
} from '../contenu/modele.js';
import { lireMusique, type MusiqueLue } from '../musique/carte.js';
import { type Extrait, enTexte } from '../musique/extrait.js';
import { lireDefinition } from './definition-servie.js';
import { lireExplication } from './explication.js';
import { formeDePhrase, formesComparees, formesDesPhrases, reponsesDeCarte } from './phrases.js';
import { lireQuestions } from './questions.js';
import { alternatives, canonique } from './reponses.js';

/*
 * Les unités d'apprentissage, reprises du prototype (`ITEMS`, `ACCEPT` et `accepted`) sans changer
 * leur comportement (ADR-0005) : chaque carte donne une unité directe (recto → verso), et la
 * plupart une unité inverse (verso → recto). Les identifiants sont ceux de la carte :
 * `<id>` pour la directe, `<id>:inverse` pour l'inverse.
 */

export type Sens = 'direct' | 'inverse';

export interface UniteDeCarte {
  id: string;
  /** L'identifiant de la carte dont l'unité est tirée. */
  carte: string;
  /** L'identifiant du module de cartes. */
  module: string;
  numero: number;
  type: string;
  sens: Sens;
  /** La langue apprise du cours (LG1-D2) : la question et la réponse sont alors des phrases. */
  langueApprise?: LangueApprise;
  question: string;
  reponse: string;
  /** Présentes sur l'inverse seulement, quand la carte en a. */
  reponses?: string[];
  /** Les autres écritures du terme, sur la directe seulement : le tirage d'un quiz les compare. */
  autresTermes?: string[];
  /**
   * L'aide de la carte, sur les deux sens (M6, T2-D8 ; M9) : au verso d'une carte retournée, et
   * après une faute ou à un rebelle sur une carte saisie.
   */
  aide?: string;
  /** L'identifiant de la carte avec laquelle celle-ci se confond, sur les deux sens (M6). */
  confonduAvec?: string;
  /** Les cartes qu'il faut comprendre avant celle-ci, sur les deux sens (N2-D2). */
  emploie?: string[];
  /** Les mauvaises réponses écrites pour ce sens (F2-D3). */
  distracteurs?: string[];
  /** Les questions des niveaux hauts, sur la directe seulement (N3-D2) ; absentes s'il n'y en a pas. */
  questions?: QuestionDeCarte[];
  /** Le mécanisme derrière la notion, sur les deux sens (N5-D9). */
  explication?: ExplicationDeCarte;
  /** La réponse en points à cocher, sur la directe seulement (N6-D5). */
  definition?: DefinitionEnPoints;
  /** Les extraits de musique de la carte (MU1-D14), sur la directe. */
  musique?: MusiqueLue;
  /**
   * Sur l'inverse d'une carte à mauvais extraits (MU1-D9, MU1-D15) : l'extrait de la réponse, puis les
   * mauvais. Sa `question` est le verso, sa `reponse` et ses `distracteurs` sont leur notation, et elle
   * ne se pose que par choix parmi ces portées, jamais tapée ni retournée.
   */
  portees?: Extrait[];
}

/** L'extrait qu'une option d'une inverse à portées désigne par sa notation. */
export function extraitDeLOption(unite: UniteDeCarte, option: string): Extrait | undefined {
  return unite.portees?.find((extrait) => enTexte(extrait) === option);
}

/** Pour chaque question inverse canonisée, toutes les réponses acceptées, tous modules confondus. */
export type IndexDesReponses = ReadonlyMap<string, ReadonlySet<string>>;

const SEPARATEUR = ' – ';

/** Les cartes qui posent une question, et non un terme : elles ne se demandent que dans un sens. */
export function estUneQuestion(type: string): boolean {
  return type === 'q' || type === 'g';
}

/**
 * Les modules servis n'ont pas de `fichier` : seuls l'identifiant, le numéro et les cartes servent.
 * Dans un cours de langue, une question se demande aussi dans les deux sens, et une réponse que la
 * question laisse voir (« Pizza », « une pizza ») ne retire pas l'inverse (LG1-D3).
 */
export function unitesDeCartes(
  modules: readonly Pick<ModuleCartes, 'id' | 'numero' | 'cartes'>[],
  langueApprise: LangueApprise | undefined,
): UniteDeCarte[] {
  const unites: UniteDeCarte[] = [];
  for (const moduleCartes of modules) {
    for (const carte of moduleCartes.cartes) {
      const explication = lireExplication(carte.explication);
      const origine = {
        carte: carte.id,
        module: moduleCartes.id,
        numero: moduleCartes.numero,
        type: carte.type,
        ...(langueApprise === undefined ? {} : { langueApprise }),
        ...(carte.aide === undefined ? {} : { aide: carte.aide }),
        ...(carte.confonduAvec === undefined ? {} : { confonduAvec: carte.confonduAvec }),
        ...(carte.emploie === undefined ? {} : { emploie: carte.emploie }),
        ...(explication === undefined ? {} : { explication }),
      };
      // `null` comme absent : le client lit la clé sans rigueur (F2-D5).
      const distracteurs = carte.distracteurs ?? undefined;
      const questions = lireQuestions(carte.questions);
      const definition = lireDefinition(carte.definition);
      const musique = lireMusique(carte.musique);
      unites.push({
        id: carte.id,
        ...origine,
        sens: 'direct',
        question: carte.recto,
        reponse: carte.verso,
        ...(carte.reponses === undefined ? {} : { autresTermes: carte.reponses }),
        ...(distracteurs?.verso === undefined ? {} : { distracteurs: distracteurs.verso }),
        ...(questions.length === 0 ? {} : { questions }),
        ...(definition === undefined ? {} : { definition }),
        ...(musique === undefined ? {} : { musique }),
      });
      // Une carte à extrait ne se demande que dans le sens direct, sauf du texte vers des portées quand
      // elle écrit de mauvais extraits ; aucune règle d'inverse ne retire cette unité-là (MU1-D9).
      if (musique !== undefined) {
        const { reponse, distracteurs: mauvais } = musique;
        if (reponse !== undefined && mauvais !== undefined) {
          unites.push({
            id: `${carte.id}:inverse`,
            ...origine,
            sens: 'inverse',
            question: carte.verso,
            reponse: enTexte(reponse),
            distracteurs: mauvais.map(enTexte),
            portees: [reponse, ...mauvais],
          });
        }
        continue;
      }
      if (
        estUneQuestion(carte.type) ||
        carte.recto.includes(SEPARATEUR) ||
        (langueApprise === undefined && carte.recto.endsWith('?'))
      ) {
        continue;
      }
      const invite = carte.verso.split(SEPARATEUR)[0].trim();
      const alternativesDuRecto = [...reponsesDeCarte(carte, undefined)].filter(
        (x) => x.length >= 3,
      );
      const seLit = () => alternativesDuRecto.some((x) => canonique(invite).includes(x));
      if (!invite || (langueApprise === undefined && seLit())) continue;
      unites.push({
        id: `${carte.id}:inverse`,
        ...origine,
        sens: 'inverse',
        question: invite,
        reponse: carte.recto,
        ...(carte.reponses === undefined ? {} : { reponses: carte.reponses }),
        ...(distracteurs?.recto === undefined ? {} : { distracteurs: distracteurs.recto }),
      });
    }
  }
  return unites;
}

/** Une phrase qui finit par « ? », une précision entre parenthèses mise à part. */
const FINIT_EN_QUESTION = /\?\s*(?:\([^)]*\)\s*)?$/;

/**
 * Ce qui réunit deux questions dans l'index. Dans un cours de langue, une question et l'affirmation
 * qui a les mêmes mots n'ont pas la même réponse.
 */
function cleDeLaQuestion({ question, langueApprise }: UniteDeCarte): string {
  if (langueApprise === undefined) return canonique(question);
  return `${formeDePhrase(question)}${FINIT_EN_QUESTION.test(question) ? '?' : ''}`;
}

/** Les réponses d'une inverse : celles de sa carte. */
function reponsesDeLInverse(unite: UniteDeCarte): Set<string> {
  const { reponse, reponses, langueApprise } = unite;
  return reponsesDeCarte({ recto: reponse, reponses }, langueApprise);
}

/** `ACCEPT` : seules les unités inverses y comptent. */
export function indexerReponses(unites: readonly UniteDeCarte[]): IndexDesReponses {
  const index = new Map<string, Set<string>>();
  for (const unite of unites) {
    if (unite.sens !== 'inverse' || unite.portees !== undefined) continue;
    const cle = cleDeLaQuestion(unite);
    let acceptees = index.get(cle);
    if (acceptees === undefined) {
      acceptees = new Set();
      index.set(cle, acceptees);
    }
    for (const x of reponsesDeLInverse(unite)) acceptees.add(x);
  }
  return index;
}

/**
 * `accepted` : l'index, à défaut le repli. Le repli d'une inverse est celui de sa carte ; celui
 * d'une directe est celui du verso, comme le prototype. Dans un cours de langue, une directe ne lit
 * pas l'index, dont les réponses sont dans l'autre langue.
 */
export function reponsesAcceptees(
  unite: UniteDeCarte,
  index: IndexDesReponses,
): ReadonlySet<string> {
  if (unite.langueApprise !== undefined && unite.sens === 'direct') {
    return formesDesPhrases(unite.reponse, unite.langueApprise);
  }
  return (
    index.get(cleDeLaQuestion(unite)) ??
    (unite.sens === 'inverse' ? reponsesDeLInverse(unite) : alternatives(unite.reponse))
  );
}

/** La saisie est l'une des réponses acceptées, sans tolérance : le jugement de la Prüfung (M5-D4). */
export function estAcceptee(saisie: string, unite: UniteDeCarte, index: IndexDesReponses): boolean {
  const acceptees = reponsesAcceptees(unite, index);
  return formesComparees(saisie, unite.langueApprise).some((forme) => acceptees.has(forme));
}

export interface AideDeCarte {
  /** L'aide écrite de la carte. */
  texte?: string;
  /** Le recto et le verso de la carte avec laquelle celle-ci se confond. */
  confusion?: { recto: string; verso: string };
}

/**
 * Ce qu'on montre sous une carte (M6, T2-D8 ; M9) : au verso d'une carte retournée, après une faute
 * ou à un rebelle sur une carte saisie, son aide, et la carte avec laquelle on la confond, cherchée
 * parmi les unités directes de `unites`. Lit sans rigueur (T2-D13) : une aide qui n'est pas un texte,
 * ou un `confonduAvec` qui ne désigne aucune carte des unités, n'est pas montré. `undefined` quand il
 * n'y a rien à montrer.
 */
export function aideDeLUnite(
  unite: UniteDeCarte,
  unites: readonly UniteDeCarte[],
): AideDeCarte | undefined {
  const { aide, confonduAvec } = unite as { aide?: unknown; confonduAvec?: unknown };
  const texte = typeof aide === 'string' && aide.length > 0 ? aide : undefined;
  const visee =
    typeof confonduAvec === 'string'
      ? unites.find((u) => u.sens === 'direct' && u.id === confonduAvec)
      : undefined;
  if (texte === undefined && visee === undefined) return undefined;
  return {
    ...(texte === undefined ? {} : { texte }),
    ...(visee === undefined ? {} : { confusion: { recto: visee.question, verso: visee.reponse } }),
  };
}

/** Une carte tirée (lot MU2) : sa clé `musique` porte un tirage, et elle ne se pose qu'en série. */
export function estTiree(unite: Pick<UniteDeCarte, 'musique'>): boolean {
  return unite.musique?.tirage !== undefined;
}

/** Les unités qui se posent ailleurs que dans « Aujourd'hui » : toutes, sauf une carte tirée (MU2-D8). */
export function unitesHorsSerie<T extends Pick<UniteDeCarte, 'musique'>>(
  unites: readonly T[],
): T[] {
  return unites.filter((unite) => !estTiree(unite));
}
