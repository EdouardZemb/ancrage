import { Rating } from 'ts-fsrs';
import { FSRS6_DEFAULT_WEIGHTS, FSRS6Model } from 'ts-fsrs/models/fsrs-6';
import { entier, graineDe, hasardDeterministe } from '../hasard.js';
import { type Evenement, estUneSerie } from '../journal/evenement.js';
import { ajouterJours, jourDe, joursEntre } from '../journal/temps.js';
import type { NiveauHaut } from '../niveaux.js';
import { ETAT_NEUF, type EtatUnite, journalDesRevisions } from './etat.js';
import { apresReponse, type CransDe, SANS_CRAN } from './niveaux.js';

/*
 * L'état d'apprentissage dérivé du journal par FSRS-6 (ADR-0012, M1-D2 à M1-D4), à côté de la
 * méthode de Leitner d'`etat.ts` : même journal, même type `EtatUnite`, rien de stocké (ADR-0004,
 * invariant 5). Chaque appel rejoue le journal sans doublon et sans pré-test
 * (`journalDesRevisions`), dans l'ordre que `trierEvenements` fixe : deux appareils qui ont les mêmes événements aboutissent au même état.
 *
 * Ce qui fixe le calcul, et ne doit jamais dépendre d'un défaut de la bibliothèque :
 * - le modèle est nommé (`FSRS6Model`, ses poids par défaut ou, s'il les porte, ceux du manifeste),
 *   jamais celui que `ts-fsrs` prend quand on ne dit rien ;
 * - aucune dispersion des intervalles (pas de `fuzz`), aucune étape courte : le résultat ne contient
 *   pas de hasard et se compte en jours entiers ;
 * - une réponse est datée de son jour local (`jourDe`) : l'heure ne compte pas, seul l'écart en
 *   jours compte ;
 * - le jour d'une unité ne recule jamais : le journal est trié par instant, mais le jour local peut
 *   reculer (changement de fuseau, deux appareils) et la bibliothèque refuse une date antérieure ;
 *   on garde alors le dernier jour déjà rejoué ;
 * - une réponse juste vaut la note « Good », une fausse « Again » (note binaire) ;
 * - les poids sont ceux du cours (`parametres`, M3-P4), sinon ceux par défaut ;
 * - la dernière révision d'avant l'examen (`examen`, M19-D1) ne déplace que l'échéance rendue, jamais
 *   la carte de la bibliothèque : la stabilité, donc la `boite`, ne la voit pas. Elle part du jour que
 *   le rejeu retient pour la réponse, jamais d'aujourd'hui, et son jour se tire de l'identifiant de
 *   l'unité : deux appareils au même journal s'accordent.
 *
 * Le rejeu appelle le modèle de la bibliothèque, jamais son ordonnanceur (H2-D1) : un test compare les
 * deux. Le test « le calcul est fixé » compare un journal à un état écrit en dur : il se relit à chaque
 * montée de version de `ts-fsrs`.
 */

/** Les seuils de la stabilité, en jours, d'où se dérive la `boite` (M1-D4) : 2, 4, 8 et 21 jours. */
const SEUILS_DE_BOITE = [2, 4, 8, 21] as const;

/**
 * Le niveau, de 1 à 5, que la stabilité en jours donne à une unité sue : moins de 2 jours, 1 ;
 * moins de 4, 2 ; moins de 8, 3 ; moins de 21, 4 ; sinon 5. C'est ce que lisent la progression et
 * les statistiques sous le nom `boite`.
 */
export function boiteDeStabilite(joursDeStabilite: number): 1 | 2 | 3 | 4 | 5 {
  const [deux, quatre, huit, vingtEtUn] = SEUILS_DE_BOITE;
  if (joursDeStabilite < deux) return 1;
  if (joursDeStabilite < quatre) return 2;
  if (joursDeStabilite < huit) return 3;
  if (joursDeStabilite < vingtEtUn) return 4;
  return 5;
}

/** Ce que règle un cours pour FSRS : la rétention visée, des poids ajustés, la date de l'examen. */
export interface ReglagesFsrs {
  retention: number;
  /** Les 21 poids de FSRS-6 ; sans eux, les poids par défaut. */
  parametres?: readonly number[] | undefined;
  /**
   * `AAAA-MM-JJ` : ce qui ne reviendrait qu'après repasse dans les trois semaines d'avant (M19-D1), sauf
   * ce qui sera su ce jour-là (M25-D9).
   */
  examen?: string | undefined;
}

/**
 * Le modèle FSRS-6 aux poids et à la rétention visés (H2-D1), sans étapes courtes ni dispersion :
 * une réponse fait avancer la mémoire d'un pas, sans l'ordonnanceur de la bibliothèque, qui valide
 * et recopie la carte à chaque réponse pour le même résultat.
 */
export function modeleFsrs({ retention, parametres }: ReglagesFsrs) {
  const { step, nextInterval, forgettingCurve } = FSRS6Model.create({
    config: {
      weights: parametres === undefined ? FSRS6_DEFAULT_WEIGHTS : [...parametres],
      enableShortTerm: false,
      numRelearningSteps: 0,
    },
  });
  return { retention, step, nextInterval, forgettingCurve };
}

/** Les révisions d'une unité, un rang par réponse. */
export interface SuiteDeRevues {
  unite: string;
  jours: string[];
  justes: boolean[];
  niveaux: (NiveauHaut | undefined)[];
  /** Vrai pour une série de notes tirées (ADR-0026). */
  series: boolean[];
}

/**
 * La suite des révisions de chaque unité, telle que le rejeu la lit (M3-P10) : une révision par
 * réponse, dans l'ordre du journal sans doublon, avec le jour que le rejeu retient (le jour local,
 * qui ne recule jamais pour une unité), le verdict et le niveau (absent pour une définition). Les unités viennent dans l'ordre de leur
 * première réponse ; un examen n'y entre pas. C'est aussi ce que l'ajustement des paramètres lit.
 */
export function revuesDuJournal(evenements: readonly Evenement[]): SuiteDeRevues[] {
  const revues = new Map<string, SuiteDeRevues>();
  for (const evenement of journalDesRevisions(evenements)) {
    if (evenement.type !== 'reponse') continue;
    const suite = revues.get(evenement.unite) ?? {
      unite: evenement.unite,
      jours: [],
      justes: [],
      niveaux: [],
      series: [],
    };
    revues.set(evenement.unite, suite);
    // Le journal est trié par instant, le jour est local : il peut reculer (changement de fuseau,
    // deux appareils). Le jour d'une unité ne recule jamais dans le rejeu.
    const local = jourDe(evenement.repondu_a);
    const dernier = suite.jours.at(-1) ?? local;
    // Stryker disable next-line EqualityOperator: seul `>=` est équivalent, à égalité les deux jours sont le même. `<=` est tué par « un jour local qui recule est ramené au dernier jour de l'unité »
    const recule = dernier > local;
    suite.jours.push(recule ? dernier : local);
    suite.justes.push(evenement.resultat.juste);
    suite.niveaux.push(evenement.resultat.niveau);
    suite.series.push(estUneSerie(evenement));
  }
  return [...revues.values()];
}

/** Les derniers jours d'avant l'examen, la veille comprise, où se rangent les dernières révisions. */
export const JOURS_DE_DERNIERE_REVISION = 21;
/** La réussite prévue le jour de l'examen à partir de laquelle une carte n'y revient pas (M25-D9). */
const SEUIL_DE_DERNIERE_REVISION = 0.95;

/**
 * L'intervalle d'une réponse juste donnée au `jour`, une fois l'examen pris en compte (M19-D1) :
 *
 * - une échéance d'avant l'examen ne change pas ;
 * - une échéance qui tomberait le jour de l'examen ou après ne change pas non plus si la réussite
 *   `prevue` ce jour-là, à autant de jours de la réponse, atteint `SEUIL_DE_DERNIERE_REVISION` : la
 *   carte sera sue sans y revenir (M25-D9) ;
 * - sinon elle revient dans les trois semaines qui précèdent l'examen, pour une dernière révision. Le
 *   jour, de 21 jours avant à la veille, se tire de l'identifiant de l'unité : les cartes se
 *   répartissent sur ces jours, sans mur la veille ;
 * - une réponse donnée dans ces trois semaines est déjà cette dernière révision : rien ne change, ni
 *   le jour de l'examen, ni après.
 */
export function intervalleAvantExamen(
  unite: string,
  jour: string,
  intervalle: number,
  examen: string | undefined,
  prevue: (jours: number) => number,
): number {
  if (examen === undefined) return intervalle;
  const restant = joursEntre(jour, examen);
  if (restant <= JOURS_DE_DERNIERE_REVISION || intervalle < restant) return intervalle;
  if (prevue(restant) >= SEUIL_DE_DERNIERE_REVISION) return intervalle;
  return restant - 1 - entier(JOURS_DE_DERNIERE_REVISION, hasardDeterministe(graineDe(unite)));
}

/** Ce que FSRS garde d'une unité : sa mémoire, et le jour de sa dernière réponse. */
export interface CarteFsrs {
  stability: number;
  difficulty: number;
  jour: string;
}

/**
 * Une révision : la carte d'une `unite` (neuve si `carte` est absente) après une réponse donnée au
 * `jour`, et l'intervalle que garde l'échéance d'une réponse juste, en jours entiers, d'au moins un
 * jour, avec la dernière révision d'avant `examen`, que décide la courbe d'oubli du modèle aux poids du
 * cours. Le rejeu et la projection du rapport de suivi calculent par elle, d'une seule façon.
 */
export function reviserFsrs(
  modele: ReturnType<typeof modeleFsrs>,
  unite: string,
  carte: CarteFsrs | undefined,
  jour: string,
  juste: boolean,
  examen: string | undefined,
): { carte: CarteFsrs; intervalle: number } {
  const memoire = modele.step({
    memoryState: carte ?? null,
    rating: juste ? Rating.Good : Rating.Again,
    elapsedDays: carte === undefined ? 0 : joursEntre(carte.jour, jour),
  });
  const { stability, difficulty } = memoire;
  return {
    carte: { stability, difficulty, jour },
    intervalle: intervalleAvantExamen(
      unite,
      jour,
      modele.nextInterval(memoire, modele.retention),
      examen,
      (jours) => modele.forgettingCurve(memoire, jours),
    ),
  };
}

/**
 * Ce que la mémoire garde d'une unité (M25-D6) : la stabilité, en jours, que lui a laissée la dernière
 * réponse qu'elle a reçue, et le jour de cette réponse. Une faute laisse une stabilité positive.
 */
export interface MemoireFsrs {
  stabilite: number;
  /** De 1 à 10 : il la faut pour prolonger la mémoire au-delà du journal (M27-D1). */
  difficulte: number;
  jour: string;
}

/**
 * Le rejeu de chaque unité qui a reçu une réponse, dans l'ordre du journal : son état, et ce que sa
 * mémoire garde, absent tant qu'elle n'a rien reçu. `etatsFsrs` et `memoiresFsrs` lisent le même
 * rejeu : ce que la mémoire reçoit se décide à un seul endroit (`apresReponse`).
 */
function rejouerFsrs(
  evenements: readonly Evenement[],
  reglages: ReglagesFsrs,
  cransDe: CransDe,
  rendre: (unite: string, etat: EtatUnite, memoire: MemoireFsrs | undefined) => void,
): void {
  const modele = modeleFsrs(reglages);
  for (const { unite, jours, justes, niveaux, series } of revuesDuJournal(evenements)) {
    const crans = cransDe(unite);
    let carte: CarteFsrs | undefined;
    let memoire: MemoireFsrs | undefined;
    let etat = ETAT_NEUF;
    jours.forEach((jour, rang) => {
      const juste = justes[rang] === true;
      // La première réponse n'a pas de jour d'avant : la comparaison à `undefined` est fausse.
      const autreJour = jours[rang - 1] < jour;
      const reponse = { jour, juste, niveau: niveaux[rang], autreJour, serie: series[rang] };
      etat = apresReponse(etat, reponse, crans, () => {
        const revue = reviserFsrs(modele, unite, carte, jour, juste, reglages.examen);
        carte = revue.carte;
        const { stability: stabilite, difficulty: difficulte } = revue.carte;
        memoire = { stabilite, difficulte, jour };
        return {
          boite: juste ? boiteDeStabilite(revue.carte.stability) : 1,
          echeance: juste ? ajouterJours(jour, revue.intervalle) : jour,
        };
      });
    });
    rendre(unite, etat, memoire);
  }
}

/**
 * L'état de chaque unité qui a reçu une réponse, dans l'ordre du journal, selon FSRS-6 réglé pour
 * la `retention` visée (0,9 : neuf rappels sur dix), les `parametres` du cours et son `examen`.
 *
 * - Une réponse juste fixe l'échéance au jour de la réponse plus l'intervalle que rend la
 *   bibliothèque, en jours entiers et d'au moins un jour, sauf la dernière révision d'avant l'examen
 *   (`intervalleAvantExamen`) ; la `boite` se dérive de la stabilité.
 * - Une réponse fausse renvoie en boîte 1, à revoir le jour même (M1-D3).
 * - Une réponse à un niveau haut, et une notion qui a des `crans`, suivent `apresReponse` : une faute
 *   haute n'arrive pas à la bibliothèque.
 * - Un examen n'y entre pas : ses questions ont chacune produit une réponse.
 *
 * Une unité absente du résultat n'a jamais été répondue (`etatDe`).
 */
export function etatsFsrs(
  evenements: readonly Evenement[],
  reglages: ReglagesFsrs,
  cransDe: CransDe = SANS_CRAN,
): ReadonlyMap<string, EtatUnite> {
  const etats = new Map<string, EtatUnite>();
  rejouerFsrs(evenements, reglages, cransDe, (unite, etat) => {
    etats.set(unite, etat);
  });
  return etats;
}

/**
 * Ce que la mémoire garde de chaque unité qu'elle a reçue (M25-D6), par le rejeu des états. Les
 * crans d'une notion n'y changent rien : ils bornent une échéance, jamais ce que la mémoire reçoit.
 * Une unité qui n'a reçu qu'une faute à un niveau haut n'y est pas.
 */
export function memoiresFsrs(
  evenements: readonly Evenement[],
  reglages: ReglagesFsrs,
): ReadonlyMap<string, MemoireFsrs> {
  const memoires = new Map<string, MemoireFsrs>();
  rejouerFsrs(evenements, reglages, SANS_CRAN, (unite, _etat, memoire) => {
    if (memoire !== undefined) memoires.set(unite, memoire);
  });
  return memoires;
}
