import type { UniteDeCarte } from '../cartes/unites.js';
import type { Exercice, FamilleExercices, Mot } from '../contenu/modele.js';
import type { CoursPrepare, ModuleServiDe } from '../cours/prepare.js';
import { explicationDe } from '../feuilles/explications.js';
import { type Hasard, melanger } from '../hasard.js';
import { type Evenement, estUneFauteHaute } from '../journal/evenement.js';
import { jourDe } from '../journal/temps.js';
import { type EtatUnite, estDue, etatDe, journalDesRevisions } from '../progression/etat.js';
import { fileSansLesFaites } from './ailleurs.js';
import {
  type ElementDeGenre,
  type ElementFerme,
  elementsTirables,
  GENRES_FERMES,
  idDeLElement,
  phrasesARevoir,
  type Tirable,
} from './feuilles.js';
import { lesPretesDAbord } from './horizon.js';
import { tiersDe } from './journee.js';

/*
 * La séance du jour, « Heute » (M2) : une file qui mêle tout ce qui est dû aujourd'hui, quel que
 * soit le type de l'unité, puis quelques cartes neuves. Les neuves, et leur quota, viennent de
 * `neuvesDuJour` (`neuves.ts`) : sans planning, du choix fait dans Karteikarten (M2-P10) et du
 * plafond `nouvelles_par_seance` moins les cartes déjà découvertes aujourd'hui (M2-P9,
 * `decouvertesLe`) ; avec un planning, des modules ouverts, à un rythme (M4, B-D2 et B-D3). Le
 * domaine ne lit ni l'horloge ni le hasard : le jour, l'état de chaque unité (que rend
 * l'ordonnanceur du cours), les candidates, le quota et le hasard sont des paramètres.
 */

/** Le plafond d'une séance du jour. */
export const TAILLE_DE_SEANCE = 20;

/**
 * Un élément qui se pose seul, marqué par son genre. `id` est l'identifiant de l'unité du journal :
 * celui de l'unité de carte, du mot, du point, de l'exercice ou de la question de fiche.
 */
export type Posable =
  | { genre: 'carte'; id: string; unite: UniteDeCarte }
  | { genre: 'mot'; id: string; mot: Mot }
  | { genre: 'point'; id: string; schema: ModuleServiDe<'schema'>; rang: number }
  | {
      genre: 'exercice';
      id: string;
      famille: Pick<FamilleExercices, 'libelle'>;
      exercice: Exercice;
      /** La phrase à trou d'une fiche, qui se pose comme un exercice et se juge comme dans sa fiche. */
      phrase?: ElementDeGenre<'trous'>;
    }
  | { genre: 'fermee'; id: string; element: ElementFerme };

/** Un sens d'une carte, parmi les posables. */
type PosableCarte = Extract<Posable, { genre: 'carte' }>;

/**
 * Tout ce qui peut se poser seul dans le cours, dans son ordre : les cartes, les mots qui ont au
 * moins un segment, les points des schémas, les exercices, puis les questions fermées des feuilles.
 * Les genres de fiche qui ne se posent pas seuls (appariement, classement, trous, orthographe,
 * question ouverte) n'y sont pas, sauf, dans un cours de langue, les phrases à un trou (LG5-D12).
 */
export function posablesDuCours(cours: CoursPrepare): Posable[] {
  const cartes = cours.unites.map((unite): Posable => ({ genre: 'carte', id: unite.id, unite }));
  const mots = (cours.morphologie?.mots ?? [])
    .filter((mot) => mot.segments.length > 0)
    .map((mot): Posable => ({ genre: 'mot', id: mot.id, mot }));
  const points = cours.schemas.flatMap((schema) =>
    schema.points.map((point, rang): Posable => ({ genre: 'point', id: point.id, schema, rang })),
  );
  const exercices = (cours.exercices?.familles ?? []).flatMap((famille) =>
    famille.exercices.map(
      (exercice): Posable => ({ genre: 'exercice', id: exercice.id, famille, exercice }),
    ),
  );
  const fiches = [...elementsTirables(cours.feuilles, GENRES_FERMES), ...phrasesARevoir(cours)];
  return [...cartes, ...mots, ...points, ...exercices, ...fiches.map(posableDeFiche)];
}

/**
 * Une question d'une fiche qui se pose seule : fermée, telle quelle ; une phrase à un trou, comme un
 * exercice sous le titre de sa fiche, un choix dans la liste de la tâche ou une réponse tapée sans liste
 * (LG5-D12). Les phrases d'avant ne s'y ajoutent pas : « sie » et « er » ouvrent, dans une langue
 * apprise, des phrases qui n'en continuent aucune.
 */
export function posableDeFiche({
  feuille,
  element,
}: Tirable<ElementDeGenre<'qcm' | 'vrai-faux' | 'trous'>>): Posable {
  const id = idDeLElement(element);
  if (element.genre !== 'trous') return { genre: 'fermee', id, element };
  const { phrase, liste } = element;
  const regle = explicationDe(phrase);
  const exercice: Exercice = {
    id,
    statut: phrase.statut,
    invite: phrase.texte,
    reponse: phrase.reponses[0],
    ...(liste === undefined ? {} : { options: [...liste] }),
    ...(regle === undefined ? {} : { regle }),
  };
  return { genre: 'exercice', id, famille: { libelle: feuille.titre }, exercice, phrase: element };
}

/**
 * Les posables dus aujourd'hui, dans l'ordre du cours. Un état dont l'unité n'est plus dans le
 * cours n'y entre pas, puisqu'on part des posables.
 */
export function duesDuJour(
  posables: readonly Posable[],
  etats: ReadonlyMap<string, EtatUnite>,
  aujourdhui: string,
): Posable[] {
  return posables.filter((p) => estDue(etatDe(etats, p.id), aujourdhui));
}

/** Les cartes neuves du cours : celles que le journal n'a jamais vues (boîte 0). */
export function cartesNeuves(
  posables: readonly Posable[],
  etats: ReadonlyMap<string, EtatUnite>,
): PosableCarte[] {
  return posables.filter(
    (p): p is PosableCarte => p.genre === 'carte' && etatDe(etats, p.id).boite === 0,
  );
}

/**
 * Les cartes de `cartes` découvertes le `jour` (M2-P9) : celles dont la première réponse du journal
 * est de ce jour (local), où qu'elle ait été donnée. La première est la plus ancienne, dans l'ordre
 * du journal sans doublon, et non la première arrivée. Une réponse à une autre unité, un
 * événement d'examen ou une réponse de pré-test (ADR-0014) ne compte pas : la première vraie
 * réponse d'une carte pré-testée est sa découverte. Une faute à un niveau haut non plus.
 */
export function decouvertesLe(
  evenements: readonly Evenement[],
  jour: string,
  cartes: ReadonlySet<string>,
): number {
  const vues = new Set<string>();
  let decouvertes = 0;
  for (const evenement of journalDesRevisions(evenements)) {
    if (evenement.type !== 'reponse' || !cartes.has(evenement.unite)) continue;
    if (vues.has(evenement.unite) || estUneFauteHaute(evenement)) continue;
    vues.add(evenement.unite);
    if (jourDe(evenement.repondu_a) === jour) decouvertes++;
  }
  return decouvertes;
}

/**
 * Les cartes neuves d'une séance du jour : les candidates et le quota, que rend `neuvesDuJour`
 * (`neuves.ts`) : le choix de Karteikarten sans planning, les premières unités neuves des modules
 * ouverts avec un planning.
 */
export interface NeuvesDuJour {
  /** Les posables de genre `carte` candidats ; seules celles en boîte 0 entrent dans la séance. */
  candidates: readonly Posable[];
  /**
   * Le nombre de cartes neuves au plus : sans planning, le plafond moins les cartes découvertes
   * aujourd'hui, dans la place du jour ; avec un planning, toutes les candidates (M22). Jamais négatif.
   */
  quota: number;
  /**
   * Celles de l'étape en cours, que chaque série mêle à ses révisions (M25-D7). Vide là où aucune part
   * ne leur est gardée (`gardeUnePart`) : les cartes neuves y viennent toutes en fin de file.
   */
  melees: ReadonlySet<string>;
  /** Les cartes neuves ouvertes que le but laisse de côté (M22-D1). */
  aCote: number;
}

const AUCUNE: ReadonlySet<string> = new Set();

/** La séance du jour : la file à poser, les éléments déjà revenus une fois, le compte des réponses. */
export interface SeanceDuJour {
  file: Posable[];
  /** Les identifiants des éléments manqués, remis en fin de file une fois (M2-P3). */
  revenus: readonly string[];
  /** Les identifiants des éléments manqués au moins une fois, dans l'ordre des premières fautes (M16). */
  manques: readonly string[];
  faites: number;
  justes: number;
}

/**
 * Les échéances sont des `AAAA-MM-JJ` : la comparaison de chaînes les classe, sans dépendre de la
 * langue de l'appareil (jamais `localeCompare`). Deux échéances égales rendent 0 dans les deux sens :
 * le tri, stable, garde alors l'ordre du mélange.
 */
export function parEcheance(etats: ReadonlyMap<string, EtatUnite>) {
  // Stryker disable next-line StringLiteral: une due a toujours une échéance (`estDue`), le repli
  // ne sert que le typage (équivalent).
  const echeanceDe = (p: Posable): string => etatDe(etats, p.id).echeance ?? '';
  return (a: Posable, b: Posable): number => {
    const x = echeanceDe(a);
    const y = echeanceDe(b);
    if (x < y) return -1;
    if (x > y) return 1;
    return 0;
  };
}

/**
 * La file du jour (M2-P2) : les dues, mélangées puis triées par échéance croissante d'un tri stable
 * (à échéance égale, le hasard départage), les `TAILLE_DE_SEANCE` premières gardées puis mélangées
 * pour l'ordre de passage ; ensuite, dans la place qui reste, au plus `quota` cartes neuves des
 * `candidates`, mélangées (M2-P9, M2-P10).
 *
 * Les cartes neuves `melees` passent avant (M25-D7) : un tiers de la série au plus, sept, tant que les
 * dues remplissent les autres places, davantage quand elles n'y suffisent plus. Elles se mêlent aux
 * dues ; les autres cartes neuves restent en fin de file. Avec `liens`, les unités du cours, celles
 * dont toutes les notions employées ont été vues y passent devant les autres (N4-D8) : ni le nombre de
 * cartes neuves ni les tirages ne changent.
 */
export function composerSeance(
  posables: readonly Posable[],
  etats: ReadonlyMap<string, EtatUnite>,
  aujourdhui: string,
  {
    candidates,
    quota,
    melees = AUCUNE,
    liens,
  }: Pick<NeuvesDuJour, 'candidates' | 'quota'> &
    Partial<Pick<NeuvesDuJour, 'melees'>> & { liens?: readonly UniteDeCarte[] },
  hasard: Hasard,
): SeanceDuJour {
  const dues = melanger(duesDuJour(posables, etats, aujourdhui), hasard).sort(parEcheance(etats));
  const neuves = cartesNeuves(candidates, etats);
  const deLEtape = melanger(
    neuves.filter(({ id }) => melees.has(id)),
    hasard,
  ).slice(0, Math.max(tiersDe(TAILLE_DE_SEANCE), TAILLE_DE_SEANCE - dues.length));
  const enTete = melanger(
    [...dues.slice(0, TAILLE_DE_SEANCE - deLEtape.length), ...deLEtape],
    hasard,
  );
  const places = Math.max(0, Math.min(quota - deLEtape.length, TAILLE_DE_SEANCE - enTete.length));
  const autres = melanger(
    neuves.filter(({ id }) => !melees.has(id)),
    hasard,
  );
  const enFin = (liens === undefined ? autres : lesPretesDAbord(autres, liens, etats)).slice(
    0,
    places,
  );
  return { file: [...enTete, ...enFin], revenus: [], manques: [], faites: 0, justes: 0 };
}

/** Les posables sans les identifiants écartés pour aujourd'hui (T2-D3), dans leur ordre. */
export function sansLesEcartes(
  posables: readonly Posable[],
  ecartes: ReadonlySet<string>,
): Posable[] {
  return posables.filter((p) => !ecartes.has(p.id));
}

/**
 * La séance après une réponse à l'élément de tête. Juste : il sort. Faux : il va en fin de file une
 * fois ; manqué une seconde fois, il sort (M2-P3). Une file vide ne change pas. `sansRetour` : la
 * tête est un rebelle, ou une question d'un niveau haut (N3-D6) ; manquée, elle sort sans revenir
 * (T2-D3). Le verdict « rebelle » est celui du geste qui juge, lu avant que le journal ne range la
 * réponse.
 */
export function apresReponseDuJour(
  seance: SeanceDuJour,
  juste: boolean,
  sansRetour = false,
): SeanceDuJour {
  const [tete, ...reste] = seance.file;
  if (tete === undefined) return seance;
  const faites = seance.faites + 1;
  const justes = seance.justes + (juste ? 1 : 0);
  const manques =
    juste || seance.manques.includes(tete.id) ? seance.manques : [...seance.manques, tete.id];
  if (juste || sansRetour || seance.revenus.includes(tete.id)) {
    return { ...seance, file: reste, manques, faites, justes };
  }
  return { file: [...reste, tete], revenus: [...seance.revenus, tete.id], manques, faites, justes };
}

/**
 * La séance après une notion sue en descendant (N2-D7) : elle sort de la file si elle y attendait.
 * Si c'était son second passage, elle quitte `revenus` : elle n'a reçu qu'une réponse dans la file, et
 * `bilanDuJour` la compte une fois. Déjà reprise et sortie, elle y reste. Ni `faites` ni `manques` ne
 * changent : le bilan est celui de la file.
 */
export function sansLaNotionSue(seance: SeanceDuJour, id: string): SeanceDuJour {
  if (!seance.file.some((p) => p.id === id)) return seance;
  return {
    ...seance,
    file: seance.file.filter((p) => p.id !== id),
    revenus: seance.revenus.filter((revenu) => revenu !== id),
  };
}

/**
 * La séance sans ce qui a été fait sur un autre appareil depuis son début (`fileSansLesFaites`). Un
 * élément manqué ici, puis su là-bas, quitte `revenus` : il n'a reçu qu'une réponse dans la file, et
 * `bilanDuJour` le compte une fois. La même séance quand rien n'en sort.
 */
export function sansLesFaitesAilleurs(
  seance: SeanceDuJour,
  faites: readonly string[],
  avant: readonly string[],
): SeanceDuJour {
  const file = fileSansLesFaites(seance.file, faites, avant);
  if (file === seance.file) return seance;
  const sorties = new Set(seance.file.filter((p) => !file.includes(p)).map(({ id }) => id));
  return { ...seance, file, revenus: seance.revenus.filter((id) => !sorties.has(id)) };
}

/**
 * La séance arrêtée avant sa fin (M12-D1) : la file se vide, rien n'est jugé. Un élément manqué,
 * remis en fin de file et pas repris, sort des `revenus` : il n'a reçu qu'une réponse, et
 * `bilanDuJour` le compte une fois. Le reste ne change pas : l'écran d'arrêt liste aussi ses fautes.
 */
export function arreterLaSeance(seance: SeanceDuJour): SeanceDuJour {
  const laisses = new Set(seance.file.map(({ id }) => id));
  return {
    ...seance,
    file: [],
    revenus: seance.revenus.filter((id) => !laisses.has(id)),
  };
}

/**
 * Le bilan d'une séance finie, ou arrêtée par `arreterLaSeance` : les éléments passés, ceux qui ont
 * été justes du premier coup, et ceux qui ne l'ont été qu'à leur retour (M16-D4). Un élément manqué
 * revient une fois (M2-P3) et reçoit alors deux réponses : on retire de `faites` autant de réponses
 * que d'éléments revenus. Une réponse juste sort l'élément, donc `justes` compte des éléments.
 */
export function bilanDuJour(seance: SeanceDuJour): {
  elements: number;
  premiers: number;
  repris: number;
} {
  const elements = seance.faites - seance.revenus.length;
  const premiers = elements - seance.manques.length;
  return { elements, premiers, repris: seance.justes - premiers };
}
