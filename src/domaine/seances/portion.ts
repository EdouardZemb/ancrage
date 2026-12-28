import type { Sens } from '../cartes/unites.js';
import type { CoursPrepare } from '../cours/prepare.js';
import { AUCUN_JOUR_LIBRE, type JoursLibres } from '../journal/absences.js';
import { type Evenement, estUneFauteHaute } from '../journal/evenement.js';
import { ajouterJours, jourDe, joursEntre } from '../journal/temps.js';
import { type EtatUnite, etatDe, journalDesRevisions } from '../progression/etat.js';
import type { MemoireFsrs } from '../progression/fsrs.js';
import type { Memoires, Ordonnanceur } from '../progression/ordonnanceur.js';
import { type SensChoisi, unitesDuChoix } from './cartes.js';
import { decouvertesLe, duesDuJour, type Posable, parEcheance, TAILLE_DE_SEANCE } from './heute.js';
import { gardeUnePart, journeeDuMatin, type Taille } from './journee.js';
import {
  neuvesDuBut,
  partageParEtape,
  type RythmeChoisi,
  rythmeDeLEtape,
  unitesDeLEtape,
} from './neuves.js';
import { rythmeDuJour } from './rythme.js';
import { etapeEnCours, finDeLEtape, type PlanningDuJour } from './semestre.js';

/*
 * La portion du jour et ce qui vient (M20). Après une absence, tout le retard n'arrive pas d'un
 * coup : « Heute » en propose une portion, l'habitude de la personne plus un quart, et le reste
 * attend les jours suivants. L'habitude, la portion, les sept jours et l'effort se dérivent du
 * journal, du manifeste et du jour : rien n'est gardé. Le domaine ne lit ni l'horloge ni le hasard.
 */

/** Le nombre de jours actifs que l'habitude regarde (M20-D1). */
export const JOURS_D_HABITUDE = 21;
/** Le nombre de jours que montre l'écran, à partir de demain (M20-D6). */
export const JOURS_MONTRES = 7;
/** L'habitude, en dixièmes des jours actifs : 9, un jour bien rempli ; 5, un jour ordinaire (M20-D1). */
const DIXIEMES_DE_L_HABITUDE = 9;
/** Au-delà, la durée d'un rattrapage ne se dit pas (M20-D5). */
export const RATTRAPAGE_MAX = 30;
/** Deux réponses plus éloignées encadrent une pause, pas un effort (M20-D7). */
const PAUSE_MS = 120_000;
/** En dessous, le rythme de la personne est trop peu connu pour dire des minutes (M20-D7). */
export const ELEMENTS_POUR_UN_RYTHME = 50;

/** Un jour où la personne a répondu. */
export interface JourActif {
  /** Ses réponses, dans l'ordre du journal. */
  reponses: readonly Evenement[];
  /** Le nombre d'éléments vus pour la première fois ce jour-là. */
  decouverts: number;
}

/**
 * Les `JOURS_D_HABITUDE` derniers jours actifs avant `aujourdhui`, du plus ancien au plus récent.
 * Ni pré-test, ni réponse anticipée, ni examen n'y entre.
 */
export function joursActifs(evenements: readonly Evenement[], aujourdhui: string): JourActif[] {
  const vus = new Set<string>();
  const jours = new Map<string, { reponses: Evenement[]; decouverts: number }>();
  for (const evenement of journalDesRevisions(evenements)) {
    const jour = jourDe(evenement.repondu_a);
    if (evenement.type !== 'reponse' || jour >= aujourdhui) continue;
    const actif = jours.get(jour) ?? { reponses: [], decouverts: 0 };
    jours.set(jour, actif);
    actif.reponses.push(evenement);
    if (estUneFauteHaute(evenement)) continue;
    if (!vus.has(evenement.unite)) actif.decouverts++;
    vus.add(evenement.unite);
  }
  return [...jours.values()].slice(-JOURS_D_HABITUDE);
}

const elementsDe = ({ reponses }: JourActif): number =>
  new Set(reponses.map(({ unite }) => unite)).size;

/** La plus petite valeur qui en a au moins `dixiemes` dixièmes au plus à sa hauteur ; 0 sans valeur. */
function dixieme(valeurs: readonly number[], dixiemes: number): number {
  const rangees = [...valeurs].sort((a, b) => a - b);
  return rangees[Math.ceil((rangees.length * dixiemes) / 10) - 1] ?? 0;
}

/**
 * Le nombre d'éléments de la portion (M20-D1, M20-D2) : l'habitude, qui est un jour actif bien
 * rempli (neuf jours sur dix font autant ou moins), plus un quart ; une séance entière au moins.
 */
export function plafondDuJour(jours: readonly JourActif[]): number {
  return Math.max(
    TAILLE_DE_SEANCE,
    Math.ceil(dixieme(jours.map(elementsDe), DIXIEMES_DE_L_HABITUDE) * 1.25),
  );
}

/** Les révisions d'un jour actif médian : ses éléments, moins les découverts. */
function revisionsHabituelles(jours: readonly JourActif[]): number {
  return dixieme(
    jours.map((jour) => elementsDe(jour) - jour.decouverts),
    5,
  );
}

/**
 * L'ordre des plus fragiles (M25-D6) : la réussite prévue la plus basse d'abord, c'est-à-dire le
 * plus grand nombre de jours depuis la dernière réponse que la mémoire a reçue, rapporté à la
 * stabilité qu'elle a laissée, toujours positive. Le rapport se calcule une fois par unité, sans la
 * courbe d'oubli : l'ordre est total, et deux passés égaux donnent deux rapports égaux. À rapport
 * égal, la plus ancienne échéance ; puis le tri, stable, garde l'ordre du cours.
 */
function parFragilite(
  memoires: ReadonlyMap<string, MemoireFsrs>,
  etats: ReadonlyMap<string, EtatUnite>,
  aujourdhui: string,
) {
  const echeance = parEcheance(etats);
  const rapports = new Map(
    [...memoires].map(([unite, { jour, stabilite }]) => [
      unite,
      joursEntre(jour, aujourdhui) / stabilite,
    ]),
  );
  // Une due a toujours une mémoire, rejouée du même journal que son état : le repli ne sert que le
  // typage.
  const rapportDe = ({ id }: Posable): number => rapports.get(id) ?? 0;
  return (a: Posable, b: Posable): number => rapportDe(b) - rapportDe(a) || echeance(a, b);
}

/** Ce qui était dû ce matin, et l'état de chaque unité avant la première réponse du jour. */
export interface Matin {
  dues: readonly Posable[];
  etats: ReadonlyMap<string, EtatUnite>;
}

const estDuJour = ({ repondu_a }: Evenement, aujourdhui: string): boolean =>
  jourDe(repondu_a) >= aujourdhui;

/**
 * L'état du matin (M20-D3) : les unités répondues aujourd'hui se rejouent sans ces réponses, les
 * autres n'ont pas bougé. Il ne dépend donc pas de ce qui est fait aujourd'hui.
 */
export function matinDuJour(
  posables: readonly Posable[],
  journal: {
    etats: ReadonlyMap<string, EtatUnite>;
    evenements: readonly Evenement[];
    aujourdhui: string;
  },
  ordonnanceur: Ordonnanceur,
): Matin {
  const { etats, evenements, aujourdhui } = journal;
  const repondues = new Set(
    evenements.filter((e) => estDuJour(e, aujourdhui)).map(({ unite }) => unite),
  );
  const matin = new Map(etats);
  for (const unite of repondues) matin.delete(unite);
  const avant = evenements.filter((e) => repondues.has(e.unite) && !estDuJour(e, aujourdhui));
  for (const [unite, etat] of ordonnanceur(avant)) matin.set(unite, etat);
  return { dues: duesDuJour(posables, matin, aujourdhui), etats: matin };
}

/**
 * La portion du jour (M20-D3) : `undefined` si ce qui était dû ce matin tient dans `plafond`.
 * Sinon, les identifiants des `plafond` éléments dus ce matin aux plus anciennes échéances ; à
 * échéance égale, l'ordre du cours.
 *
 * Avec des `memoires` (M25-D6), celles d'un cours tout en FSRS, la portion prend les plus fragiles
 * d'abord (`parFragilite`). Leur rejeu ne se fait que si la journée déborde, et ne lit que les
 * réponses d'avant aujourd'hui des unités dues ce matin.
 */
export function portionDuJour(
  { dues, etats }: Matin,
  { evenements, aujourdhui }: { evenements: readonly Evenement[]; aujourdhui: string },
  plafond: number,
  memoires?: Memoires,
): ReadonlySet<string> | undefined {
  if (dues.length <= plafond) return undefined;
  let ordre = parEcheance(etats);
  if (memoires !== undefined) {
    const ids = new Set(dues.map(({ id }) => id));
    const duMatin = evenements.filter((e) => ids.has(e.unite) && !estDuJour(e, aujourdhui));
    ordre = parFragilite(memoires(duMatin), etats, aujourdhui);
  }
  const portion = [...dues].sort(ordre).slice(0, plafond);
  return new Set(portion.map(({ id }) => id));
}

/**
 * Une petite journée (M22-D6), de `places` révisions : `undefined` si ce qui était dû ce matin y
 * tient. Sinon les plus anciennes échéances de la `portion` du jour, pour que qui la finit puis
 * continue n'en retrouve que le reste. Si la portion a moins de révisions, l'étape en cours y gardant
 * une part (M25-D5), les plus anciennes échéances des autres complètent. Qui continue alors reçoit
 * encore cette part : la journée dépasse sa taille de ce complément.
 */
export function petitePortion(
  { dues, etats }: Matin,
  places: number,
  portion?: ReadonlySet<string>,
): ReadonlySet<string> | undefined {
  if (dues.length <= places) return undefined;
  const hors = ({ id }: Posable): number => (portion?.has(id) ? 0 : 1);
  const echeance = parEcheance(etats);
  const rangees = [...dues].sort((a, b) => hors(a) - hors(b) || echeance(a, b));
  return new Set(rangees.slice(0, places).map(({ id }) => id));
}

/** Ce que la prévision lit : les éléments, leur état, le jour, l'habitude, et ce qui reste à faire. */
export interface PourPrevoir {
  posables: readonly Posable[];
  etats: ReadonlyMap<string, EtatUnite>;
  aujourdhui: string;
  jours: readonly JourActif[];
  /** Ce qui est dû aujourd'hui et ne sera pas fait aujourd'hui : il s'ajoute à demain. */
  reste: number;
  /**
   * La taille d'une journée (`tailleDuJour`) ; sans elle, la portion de l'habitude, sans part gardée
   * aux cartes neuves (M20-D2).
   */
  taille?: Taille;
  /** Les jours libres et de pause, où rien ne se fait (M24-D5) ; aucun sans lui. */
  libre?: JoursLibres;
  /**
   * Dans combien de jours revient une carte neuve réussie le jour où elle est donnée (U1-D6) ;
   * `undefined` si on ne le sait pas. Sans lui, la prévision ne compte aucun de ces retours.
   */
  premierRetour?: (unite: string) => number | undefined;
}

/**
 * Les révisions qu'amène le jour `n` : `connues`, celles dont l'échéance est déjà au journal ;
 * `attendues`, au moins celles d'un jour habituel, car les réponses d'ici là en feront naître. Un jour
 * `libre`, rien ne se fait : ce qu'il amène passe au suivant. La journée d'aujourd'hui `finie`, aucune
 * réponse ne vient d'ici demain : les révisions de demain sont toutes connues (M25-D11).
 */
function arrivees(
  pour: PourPrevoir,
  finie: boolean,
): (n: number) => { connues: number; attendues: number; libre: boolean } {
  const habituelles = revisionsHabituelles(pour.jours);
  const prevues = echeances(pour);
  return (n) => {
    const jour = ajouterJours(pour.aujourdhui, n);
    const connues = prevues.get(jour) ?? 0;
    const libre = pour.libre?.(jour) ?? false;
    const sures = libre || (finie && n === 1);
    return { connues, attendues: sures ? connues : Math.max(habituelles, connues), libre };
  };
}

/** Le nombre d'éléments dont l'échéance tombe chaque jour. */
function echeances({ posables, etats }: PourPrevoir): ReadonlyMap<string | null, number> {
  const parJour = new Map<string | null, number>();
  for (const { id } of posables) {
    const { echeance } = etatDe(etats, id);
    parJour.set(echeance, (parJour.get(echeance) ?? 0) + 1);
  }
  return parJour;
}

/** Un jour à venir : ce qui sera à revoir, et les cartes neuves, à part. */
export interface JourAVenir {
  jour: string;
  dues: number;
  neuves: number;
  /** Un jour libre ou de pause : rien n'y est prévu. */
  libre: boolean;
}

/** Ce que la prévision sait des cartes neuves : le but et la capacité d'un jour, et celles d'aujourd'hui. */
export interface NeuvesAPrevoir extends RythmeChoisi {
  /** Les cartes neuves que la journée donnera encore. */
  prevues: ReadonlySet<string>;
}

/** Ce qui vient : les jours à partir de demain, et ce qui manquera à la prochaine étape. */
export interface Prevision {
  jours: JourAVenir[];
  /**
   * Les cartes de l'étape en cours qui ne seront pas vues avant la suivante (M22-D5) ; à une étape
   * sans carte qui sert à rattraper, celles de tous les modules ouverts (M25-D3). 0 sans étape en
   * cours, ou si sa fin n'est plus à venir.
   */
  manquent: number;
  /**
   * Dans combien de jours le retard est rattrapé (M20-D5) : le premier jour, libre exclu, qui contient
   * tout ce qui est dû, les révisions `attendues` comprises. `undefined` si ce jour est à plus de
   * `RATTRAPAGE_MAX` jours. Là où une part se garde, 0 si rien n'attend ce soir : un temps choisi plus
   * court que l'habitude ne fait jamais tenir un jour habituel, et inventerait un retard.
   */
  rattrapage: number | undefined;
}

/**
 * Les `JOURS_MONTRES` jours à partir de demain (M20-D6). À revoir : les échéances déjà connues et ce
 * que la veille a laissé, au plus les révisions de la journée (`journeeDuMatin`, la portion là où rien
 * n'est gardé) ; jusqu'à la fin du rattrapage, les révisions `attendues`, pour que les barres disent
 * la même durée que la phrase. Les cartes neuves : celles que « Heute » donnera ce jour-là, par la
 * même fonction (`neuvesDuBut`), dans la place que laissent les révisions, chaque jour prenant celles
 * que la veille n'a pas prises ; un jour où tout ne tient pas, la part gardée à l'étape (M25-D5), ou
 * aucune (M20-D4). Passé le rattrapage, s'y ajoute le premier retour des cartes neuves prévues, celles
 * d'aujourd'hui comprises, chacune supposée réussie le jour où elle est donnée (U1-D6) ; pendant le
 * rattrapage, les révisions `attendues` en tiennent lieu. Un jour libre est vide, et ce qui y est dû
 * passe au suivant (M24-D5). Ce qui manquera, et la durée du rattrapage, se comptent du même calcul,
 * mené jusqu'à la fin de l'étape en cours (M22-D5) et jusqu'à celle du rattrapage.
 */
export function prevision(
  pour: PourPrevoir,
  cours: CoursPrepare,
  choix: { chapitre: string | 'tous'; sens: SensChoisi },
  { but, capacite, prevues }: NeuvesAPrevoir,
  lu?: PlanningDuJour,
): Prevision {
  const { posables, etats, aujourdhui, libre: joursLibres = AUCUN_JOUR_LIBRE } = pour;
  const taille = pour.taille ?? tailleDuJour(pour.jours, null, undefined);
  const parSeance = cours.cours.leitner.nouvellesParSeance;
  // Rien n'est plus prévu aujourd'hui : tout ce qui reste dû passe à demain.
  const finie =
    taille.garde &&
    prevues.size === 0 &&
    duesDuJour(posables, etats, aujourdhui).length === pour.reste;
  const arriveesDu = arrivees(pour, finie);
  const prises = new Set(prevues);
  const estNeuve = ({ id }: { id: string }) => etatDe(etats, id).boite === 0 && !prises.has(id);
  // Le planning ouvre ses modules sans égard au chapitre choisi (B-D2).
  const unites = unitesDuChoix(cours, lu === undefined ? choix.chapitre : 'tous', choix.sens);
  const planning = lu && { lu, partageDu: partageParEtape(unites, lu) };
  const nouvelles = (jour: string, place: number, gardees?: number) => {
    if (planning !== undefined) {
      return neuvesDuBut(planning.partageDu(jour), estNeuve, () => 0, jour, planning.lu, {
        but,
        place,
        plafond: parSeance,
        libre: joursLibres,
        gardees,
      }).neuves;
    }
    return gardees === undefined
      ? unites.filter(estNeuve).slice(0, Math.max(0, Math.min(parSeance, place)))
      : [];
  };

  const fin = lu === undefined ? aujourdhui : finDeLEtape(lu, aujourdhui);
  const aVoir = lu && aVoirAvantLaFin(unites, lu, aujourdhui).unites;

  // Les premiers retours, par rang de jour : ceux des cartes neuves d'aujourd'hui d'abord.
  const retours = new Map<number, number>();
  const prevoirLesRetours = (n: number, ids: Iterable<string>) => {
    for (const id of ids) {
      const dans = pour.premierRetour?.(id);
      // Stryker disable next-line ConditionalExpression: équivalent, sans retour connu le rang n'est pas un nombre, et aucun jour ne lit cette entrée
      if (dans !== undefined) retours.set(n + dans, (retours.get(n + dans) ?? 0) + 1);
    }
  };
  prevoirLesRetours(0, prevues);

  const jours: JourAVenir[] = [];
  let manquent = 0;
  // Rien n'attendra ce soir : il n'y a pas de retard, et les jours à venir n'ont que ce qui est connu.
  let rattrapage: number | undefined = taille.garde && pour.reste === 0 ? 0 : undefined;
  let reste = pour.reste;
  const dernier = Math.max(JOURS_MONTRES, joursEntre(aujourdhui, fin));
  for (let n = 1; n <= dernier || (rattrapage === undefined && n <= RATTRAPAGE_MAX); n++) {
    const jour = ajouterJours(aujourdhui, n);
    // Le matin de l'étape suivante, avant ses propres cartes.
    if (jour === fin && aVoir) manquent = aVoir.filter(estNeuve).length;
    const { connues, attendues, libre } = arriveesDu(n);
    // Le partage de ce jour-là, selon ce qui y sera dû.
    const rythme =
      planning === undefined
        ? 0
        : rythmeDeLEtape(planning.partageDu(jour), estNeuve, jour, planning.lu, joursLibres);
    const partage = (dues: number) => journeeDuMatin(dues, rythme, taille);
    const auPlus = reste + attendues;
    if (rattrapage === undefined && n <= RATTRAPAGE_MAX && !libre) {
      if (auPlus <= partage(auPlus).revisions) rattrapage = n;
    }
    const aRevoir = rattrapage === undefined ? auPlus : reste + connues + (retours.get(n) ?? 0);
    const { revisions, gardees } = partage(aRevoir);
    const dues = libre ? 0 : Math.min(revisions, aRevoir);
    reste = aRevoir - dues;
    const neuves = libre ? [] : nouvelles(jour, capacite - dues, reste > 0 ? gardees : undefined);
    for (const { id } of neuves) prises.add(id);
    prevoirLesRetours(
      n,
      neuves.map(({ id }) => id),
    );
    if (n <= JOURS_MONTRES) jours.push({ jour, dues, neuves: neuves.length, libre });
  }
  return { jours, manquent, rattrapage };
}

/** Le temps d'une réponse, tant que le rythme de la personne n'est pas connu (M22-D4). */
export const SECONDES_SUPPOSEES = 8;

/** Les minutes que compte au moins une journée habituelle (M22-D9). */
const MINUTES_D_UN_DEBUT = 30;

/** Le nombre d'éléments qui tiennent en `minutes`, à `secondes` par élément (M22-D4). */
export function capaciteDuJour(minutes: number, secondes: number = SECONDES_SUPPOSEES): number {
  return Math.floor((minutes * 60) / secondes);
}

/**
 * Le nombre d'éléments d'une journée habituelle, tant que la personne n'a pas choisi son temps
 * (M22-D9) : sa portion, ou `MINUTES_D_UN_DEBUT` si son habitude tient en moins.
 */
export function capaciteHabituelle(jours: readonly JourActif[]): number {
  return Math.max(
    plafondDuJour(jours),
    capaciteDuJour(MINUTES_D_UN_DEBUT, secondesParElement(jours)),
  );
}

/**
 * La taille de la journée (M25-D4). Là où une part se garde aux cartes neuves (`gardeUnePart`), le
 * temps choisi, en `minutes`, borne toute la journée, révisions comprises ; sans temps choisi, la
 * journée habituelle, ramenée à la portion quand ce qui était dû la dépasse. Ailleurs, la portion de
 * l'habitude, que le temps choisi ne change pas (M20-D2, M22-D4).
 */
export function tailleDuJour(
  jours: readonly JourActif[],
  minutes: number | null,
  lu: PlanningDuJour | undefined,
): Taille {
  const portion = plafondDuJour(jours);
  if (!gardeUnePart(lu)) return { ordinaire: portion, chargee: portion, garde: false };
  if (minutes === null) {
    return { ordinaire: capaciteHabituelle(jours), chargee: portion, garde: true };
  }
  const choisie = capaciteDuJour(minutes, secondesParElement(jours));
  return { ordinaire: choisie, chargee: choisie, garde: true };
}

/**
 * Les secondes que la personne passe par élément (M20-D7) : le temps entre deux réponses qui se
 * suivent le même jour, les pauses écartées, réparti sur les éléments de chaque jour. `undefined`
 * sous `ELEMENTS_POUR_UN_RYTHME` éléments, ou si seules des pauses séparent les réponses : le rythme
 * n'est pas encore connu.
 */
export function secondesParElement(jours: readonly JourActif[]): number | undefined {
  let elements = 0;
  let duree = 0;
  for (const jour of jours) {
    elements += elementsDe(jour);
    const instants = jour.reponses.map(({ repondu_a }) => Date.parse(repondu_a));
    for (const [i, instant] of instants.slice(1).entries()) {
      const ecart = instant - instants[i];
      if (ecart <= PAUSE_MS) duree += ecart;
    }
  }
  return elements < ELEMENTS_POUR_UN_RYTHME || duree === 0 ? undefined : duree / elements / 1000;
}

/**
 * Ce que l'étape en cours demande de voir avant sa fin : ses cartes ; à une étape sans carte qui
 * sert à rattraper, celles de tous les modules ouverts (M25-D3).
 */
function aVoirAvantLaFin<U extends { module: string; sens: Sens }>(
  unites: readonly U[],
  lu: PlanningDuJour,
  jour: string,
): { unites: U[]; rattrapage: boolean } {
  const { deLEtape, autres, aRattraper } = unitesDeLEtape(unites, lu, jour);
  return { unites: aRattraper ? autres : deLEtape, rattrapage: aRattraper };
}

/** L'effort pour avoir vu les cartes de l'étape en cours avant la suivante (M20-D8). */
export interface Effort {
  etape: string;
  /** Les cartes pas encore vues : celles de l'étape, ou, en rattrapage, tout ce qui est ouvert. */
  restantes: number;
  /** Les cartes neuves qu'il faut par jour de révision, comptées de ce matin. */
  parJour: number;
  /** Le jour avant lequel tout doit être vu : l'ouverture suivante, ou l'examen. */
  avant: string;
  /** L'étape n'a pas de carte : la journée rattrape les modules ouverts (M25-D1). */
  rattrapage: boolean;
}

/**
 * L'effort du jour ; `undefined` sans étape en cours, ou si elle n'a pas de carte. Une étape sans
 * carte qui sert à rattraper a le sien tant qu'il reste une carte ouverte à voir (M25-D3).
 */
export function effortDuJour(
  cours: CoursPrepare,
  journal: {
    etats: ReadonlyMap<string, EtatUnite>;
    evenements: readonly Evenement[];
    aujourdhui: string;
    libre?: JoursLibres;
  },
  sens: SensChoisi,
  lu: PlanningDuJour,
): Effort | undefined {
  const { etats, evenements, aujourdhui, libre } = journal;
  const etape = etapeEnCours(lu, aujourdhui);
  // Stryker disable next-line ConditionalExpression: seul le mutant `false` est équivalent. Sans
  // étape en cours, rien n'est à voir, et le code rend avant `etape.titre` (la condition garde le
  // typage). `true` est tué par `effort_les_cartes_de_l_etape_en_cours_avant_l_ouverture_suivante`.
  if (etape === undefined) return undefined;
  const { unites, rattrapage } = aVoirAvantLaFin(
    unitesDuChoix(cours, 'tous', sens),
    lu,
    aujourdhui,
  );
  const restantes = unites.filter(({ id }) => etatDe(etats, id).boite === 0).length;
  // Une étape ordinaire dit aussi que tout est vu ; un rattrapage fini ne dit rien.
  if (unites.length === 0 || (rattrapage && restantes === 0)) return undefined;
  const vues = decouvertesLe(evenements, aujourdhui, new Set(unites.map(({ id }) => id)));
  const avant = finDeLEtape(lu, aujourdhui);
  const parJour = rythmeDuJour(restantes + vues, aujourdhui, avant, libre);
  return { etape: etape.titre, restantes, parJour, avant, rattrapage };
}
