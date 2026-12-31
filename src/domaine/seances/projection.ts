/*
 * Voir venir l'examen (lot M27) : ce que la personne saura le jour de l'examen à son rythme, et ce que
 * chaque semaine demande jusque-là. Les journées se mènent une à une, de ce jour à la veille de
 * l'examen, par les fonctions que « Heute » et les sept jours à venir emploient (M27-D1). Pour un
 * cours tout en FSRS : seule sa mémoire dit la probabilité d'un rappel (M25-D6).
 */
import type { CoursPrepare } from '../cours/prepare.js';
import { hasardDeterministe } from '../hasard.js';
import { type JoursLibres, jourDeSemaine } from '../journal/absences.js';
import { type Evenement, estUneFauteHaute } from '../journal/evenement.js';
import { ajouterJours, jourDe, joursEntre } from '../journal/temps.js';
import { type EtatUnite, etatDe, journalDesRevisions } from '../progression/etat.js';
import { type CarteFsrs, modeleFsrs, type ReglagesFsrs, reviserFsrs } from '../progression/fsrs.js';
import type { Memoires } from '../progression/ordonnanceur.js';
import { type SensChoisi, unitesDuChoix } from './cartes.js';
import { posablesDuCours } from './heute.js';
import { journeeDuMatin, type Taille } from './journee.js';
import { neuvesAVenir, type RythmeChoisi } from './neuves.js';
import type { PlanningDuJour } from './semestre.js';

/** Ce que lit l'estimation : le cours, l'état de la personne ce jour, et ses choix. */
export interface PourProjeter {
  cours: CoursPrepare;
  etats: ReadonlyMap<string, EtatUnite>;
  /** Ce que FSRS garde des unités d'un journal (`memoiresDe`) : lu ici par paquets d'unités. */
  memoires: Memoires;
  evenements: readonly Evenement[];
  aujourdhui: string;
  libre: JoursLibres;
  reglages: ReglagesFsrs & { examen: string };
  choix: { chapitre: string | 'tous'; sens: SensChoisi };
  rythme: RythmeChoisi;
  taille: Taille;
  lu?: PlanningDuJour;
}

/** La part, de 0 à 1, des questions de cartes sues ; une carte jamais vue compte pour 0. */
export interface Parts {
  aujourdhui: number;
  examen: number;
}

export interface Semaine {
  debut: string;
  fin: string;
  /** Les éléments par jour de révision, si rien n'était remis à plus tard ; 0 sans jour de révision. */
  parJour: number;
}

export interface Projection extends Parts {
  /** Le détail, par palier du programme ; vide s'il n'en a pas (M27-D6). */
  paliers: (Parts & { id: string; titre: string })[];
  /** Le nombre de questions de cartes qui ne seront pas vues avant l'examen. */
  pasVues: number;
  semaines: Semaine[];
}

/** La graine du hasard : toujours la même, pour que rien d'autre que la personne ne change l'estimation. */
const GRAINE = 1;
/** Une première réponse juste sur deux, tant que la personne n'en a donné aucune. */
const PREMIERE_REUSSITE = 0.5;

/** Un élément déjà vu : sa mémoire, et le jour où il revient. */
interface Suivi {
  carte: CarteFsrs;
  echeance: string;
}

/** Ce que le journal dit de la personne, lu une fois. */
interface Passe {
  /** Les éléments déjà répondus aujourd'hui, et ceux d'entre eux qu'elle a découverts. */
  faites: ReadonlySet<string>;
  decouvertes: ReadonlySet<string>;
  /** La part de ses premières réponses qui étaient justes. */
  premieres: number;
  /** Ses réponses, par élément. */
  parUnite: ReadonlyMap<string, readonly Evenement[]>;
}

/** Le nombre de réponses lues, ou rejouées, avant de rendre la main : quelques millisecondes. */
const PAQUET = 2000;

function* passeDe(evenements: readonly Evenement[], aujourdhui: string): Generator<void, Passe> {
  const faites = new Set<string>();
  const decouvertes = new Set<string>();
  const vues = new Set<string>();
  const parUnite = new Map<string, Evenement[]>();
  let justes = 0;
  for (const [rang, evenement] of journalDesRevisions(evenements).entries()) {
    if (rang % PAQUET === 0) yield;
    if (evenement.type !== 'reponse') continue;
    const { unite } = evenement;
    const siennes = parUnite.get(unite);
    if (siennes === undefined) parUnite.set(unite, [evenement]);
    else siennes.push(evenement);
    const duJour = jourDe(evenement.repondu_a) >= aujourdhui;
    if (duJour) faites.add(unite);
    if (vues.has(unite) || estUneFauteHaute(evenement)) continue;
    vues.add(unite);
    if (duJour) decouvertes.add(unite);
    if (evenement.resultat.juste) justes++;
  }
  return {
    faites,
    decouvertes,
    premieres: vues.size === 0 ? PREMIERE_REUSSITE : justes / vues.size,
    parUnite,
  };
}

/** Un jour à venir : personne n'y a encore répondu. */
const RIEN_DE_FAIT = { faites: new Set<string>(), decouvertes: new Set<string>() };

/** Un jour mené : ses éléments, ceux déjà faits compris. */
interface JourMene {
  jour: string;
  elements: number;
  libre: boolean;
}

/**
 * Mène les journées, de ce jour à la veille de l'examen, sur `suivis`, qu'il fait avancer. Un jour
 * libre ne fait rien, et ce qui y est dû passe au suivant (M24-D5). Aujourd'hui ne garde que la place
 * que laissent les réponses déjà données (M27-D3). Une révision réussit avec la probabilité que dit la
 * mémoire ce jour-là ; une faute se reprend le jour même (M27-D2). Rend la main après chaque jour.
 */
function* mener(
  suivis: Map<string, Suivi>,
  pour: PourProjeter,
  passe: Passe,
  taille: Taille,
  capacite: number,
): Generator<void, JourMene[]> {
  const { cours, lu, libre, reglages, choix, aujourdhui } = pour;
  const modele = modeleFsrs(reglages);
  const hasard = hasardDeterministe(GRAINE);
  const neuves = neuvesAVenir(
    // Le planning ouvre ses modules sans égard au chapitre choisi (B-D2).
    unitesDuChoix(cours, lu === undefined ? choix.chapitre : 'tous', choix.sens),
    ({ id }) => !suivis.has(id),
    { but: pour.rythme.but, plafond: cours.cours.leitner.nouvellesParSeance, libre },
    lu,
  );
  const reviser = (unite: string, jour: string, juste: boolean): void => {
    const avant = suivis.get(unite)?.carte;
    const { carte, intervalle } = reviserFsrs(modele, unite, avant, jour, juste, reglages.examen);
    suivis.set(unite, { carte, echeance: ajouterJours(jour, intervalle) });
  };
  const repondre = (unite: string, jour: string): void => {
    const carte = suivis.get(unite)?.carte;
    const chance = carte === undefined ? passe.premieres : rappel(modele, carte, jour);
    // Stryker disable next-line EqualityOperator: équivalent, un tirage n'est jamais égal à une chance
    const juste = hasard() < chance;
    reviser(unite, jour, juste);
    if (!juste) reviser(unite, jour, true);
  };
  /** Les plus fragiles d'abord là où une part se garde (M25-D6), sinon les plus anciennes échéances. */
  const lesPremieres = (dues: [string, Suivi][], jour: string, places: number) => {
    const rangDe = ({ carte, echeance }: Suivi): number =>
      taille.garde ? -joursEntre(carte.jour, jour) / carte.stability : joursEntre(jour, echeance);
    return dues
      .map(([unite, suivi]) => ({ unite, rang: rangDe(suivi) }))
      .sort((a, b) => a.rang - b.rang)
      .slice(0, places)
      .map(({ unite }) => unite);
  };

  const cartes = new Set(cours.unites.map(({ id }) => id));
  const menes: JourMene[] = [];
  for (let jour = aujourdhui; jour < reglages.examen; jour = ajouterJours(jour, 1)) {
    const { faites, decouvertes } = jour === aujourdhui ? passe : RIEN_DE_FAIT;
    const estLibre = libre(jour);
    // Ce qui est fait pour de bon ; un élément manqué aujourd'hui est encore dû, et ne compte qu'une fois.
    const finies = [...faites].filter((id) => !estDue(suivis.get(id), jour));
    let elements = finies.length;
    if (!estLibre) {
      const dues = [...suivis].filter(([, suivi]) => estDue(suivi, jour));
      const revues = finies.filter((id) => !decouvertes.has(id)).length;
      // Un exercice ou un schéma découvert ne prend rien aux cartes neuves, comme dans « Heute ».
      const cartesVues = new Set([...decouvertes].filter((id) => cartes.has(id)));
      const rythme = neuves.rythme(jour, cartesVues);
      const { revisions, gardees } = journeeDuMatin(dues.length + revues, rythme, taille);
      const places = Math.max(0, revisions - revues);
      const deborde = dues.length > places;
      const aRevoir = deborde ? lesPremieres(dues, jour, places) : dues.map(([unite]) => unite);
      const place = capacite - finies.length - aRevoir.length;
      const duJour = neuves.nouvelles(jour, place, deborde ? gardees : undefined, cartesVues);
      for (const { id } of duJour) repondre(id, jour);
      for (const id of aRevoir) repondre(id, jour);
      elements += duJour.length + aRevoir.length;
    }
    menes.push({ jour, elements, libre: estLibre });
    yield;
  }
  return menes;
}

/** Des dates `AAAA-MM-JJ` se classent comme des chaînes. */
const estDue = (suivi: Suivi | undefined, jour: string): boolean =>
  suivi !== undefined && suivi.echeance <= jour;

/** La probabilité de se rappeler ce `jour` un élément dont la mémoire est `carte`. */
const rappel = (modele: ReturnType<typeof modeleFsrs>, carte: CarteFsrs, jour: string): number =>
  modele.forgettingCurve(carte, joursEntre(carte.jour, jour));

/**
 * Ce que la personne a déjà vu et que le cours pose encore, prêt à être mené. Les unités se rejouent
 * par paquets.
 */
function* suivisDe(
  { cours, etats, memoires }: PourProjeter,
  { parUnite }: Passe,
): Generator<void, Map<string, Suivi>> {
  const poses = new Set(posablesDuCours(cours).map(({ id }) => id));
  const suivis = new Map<string, Suivi>();
  const ranger = (paquet: readonly Evenement[]): void => {
    for (const [unite, { stabilite, difficulte, jour }] of memoires(paquet)) {
      // Une mémoire vient d'une réponse, qui a donné une échéance : le repli ne sert que le typage.
      const echeance = etatDe(etats, unite).echeance ?? jour;
      suivis.set(unite, {
        carte: { stability: stabilite, difficulty: difficulte, jour },
        echeance,
      });
    }
  };
  // Stryker disable next-line ArrayDeclaration: équivalent, le texte du mutant n'est pas une réponse
  let paquet: Evenement[] = [];
  for (const [unite, siennes] of parUnite) {
    if (!poses.has(unite)) continue;
    paquet.push(...siennes);
    // Stryker disable next-line EqualityOperator: équivalent, seul le moment où la main se rend bouge
    if (paquet.length < PAQUET) continue;
    ranger(paquet);
    // Stryker disable next-line ArrayDeclaration: équivalent, le texte du mutant n'est pas une réponse
    paquet = [];
    yield;
  }
  ranger(paquet);
  return suivis;
}

/** Les semaines, du lundi au dimanche (M27-D5) : la première et la dernière peuvent être plus courtes. */
function parSemaine(menes: readonly JourMene[]): Semaine[] {
  const semaines: { debut: string; fin: string; jours: JourMene[] }[] = [];
  for (const mene of menes) {
    let semaine = semaines.at(-1);
    if (semaine === undefined || jourDeSemaine(mene.jour) === 1) {
      semaine = { debut: mene.jour, fin: mene.jour, jours: [] };
      semaines.push(semaine);
    }
    semaine.fin = mene.jour;
    if (!mene.libre) semaine.jours.push(mene);
  }
  return semaines.map(({ debut, fin, jours }) => ({
    debut,
    fin,
    parJour: jours.reduce((somme, { elements }) => somme + elements, 0) / Math.max(1, jours.length),
  }));
}

const SANS_LIMITE = Number.POSITIVE_INFINITY;

/**
 * L'estimation du jour de l'examen, et la charge jusque-là. L'examen est à venir. La main est rendue
 * après chaque jour mené : l'écran avance le calcul par morceaux (M27-D8).
 */
export function* projeter(pour: PourProjeter): Generator<void, Projection> {
  const { cours, evenements, aujourdhui, reglages, choix, taille, rythme, lu } = pour;
  const modele = modeleFsrs(reglages);
  const passe = yield* passeDe(evenements, aujourdhui);
  const depart = yield* suivisDe(pour, passe);
  const arrivee = new Map(depart);
  yield* mener(arrivee, pour, passe, taille, rythme.capacite);
  // Stryker disable next-line ObjectLiteral: équivalent, sans taille aucun jour ne déborde non plus
  const sansLimite = { ...taille, ordinaire: SANS_LIMITE, chargee: SANS_LIMITE };
  const charge = yield* mener(new Map(depart), pour, passe, sansLimite, SANS_LIMITE);

  const unites = unitesDuChoix(cours, 'tous', choix.sens);
  const partSue = (
    groupe: readonly { id: string }[],
    suivis: ReadonlyMap<string, Suivi>,
    jour: string,
  ): number => {
    let sues = 0;
    for (const { id } of groupe) {
      const suivi = suivis.get(id);
      if (suivi !== undefined) sues += rappel(modele, suivi.carte, jour);
    }
    return sues / Math.max(1, groupe.length);
  };
  const partsDe = (groupe: readonly { id: string }[]): Parts => ({
    aujourdhui: partSue(groupe, depart, aujourdhui),
    examen: partSue(groupe, arrivee, reglages.examen),
  });
  // Stryker disable next-line ArrayDeclaration: équivalent, `etapes` ne se lit que si le programme a des paliers
  const { paliers: duProgramme = [], etapes = [] } = lu?.planning ?? {};
  const paliers = duProgramme.flatMap(({ id, titre }) => {
    const deLui = etapes.filter((etape) => etape.palier === id);
    const modules = new Set(deLui.flatMap((etape) => etape.modules));
    const siennes = unites.filter(({ module }) => modules.has(module));
    return siennes.length === 0 ? [] : [{ id, titre, ...partsDe(siennes) }];
  });
  return {
    ...partsDe(unites),
    paliers,
    pasVues: unites.filter(({ id }) => !arrivee.has(id)).length,
    semaines: parSemaine(charge),
  };
}

/** Une part, en pour cent, comme l'écran l'annonce : vers le bas, de 5 en 5 (M27-D4). */
export function pourCentAnnonce(part: number): number {
  return Math.floor(part * 20) * 5;
}

/** La semaine demande plus que `capacite`, dans la même unité : des éléments, ou des minutes. */
export function deborde({ parJour }: Semaine, capacite: number): boolean {
  return parJour > capacite;
}

/** Les périodes qui demandent plus que `capacite` : les semaines qui se suivent n'en font qu'une. */
export function periodesPleines(
  semaines: readonly Semaine[],
  capacite: number,
): { debut: string; fin: string }[] {
  const periodes: { debut: string; fin: string }[] = [];
  let courante: { debut: string; fin: string } | undefined;
  for (const semaine of semaines) {
    const { debut, fin } = semaine;
    if (!deborde(semaine, capacite)) courante = undefined;
    else if (courante !== undefined) courante.fin = fin;
    else {
      courante = { debut, fin };
      periodes.push(courante);
    }
  }
  return periodes;
}
