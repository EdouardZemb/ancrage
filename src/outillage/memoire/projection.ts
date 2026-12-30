import { cransDesUnites } from '../../domaine/cartes/questions.js';
import type { CoursPrepare } from '../../domaine/cours/prepare.js';
import { memoireDuCours, seuilDesRebelles } from '../../domaine/cours/servi.js';
import { type Hasard, hasardDeterministe } from '../../domaine/hasard.js';
import type { Evenement } from '../../domaine/journal/evenement.js';
import { ajouterJours, joursEntre } from '../../domaine/journal/temps.js';
import { etatDe, etatsDesUnites } from '../../domaine/progression/etat.js';
import {
  type CarteFsrs,
  etatsFsrs,
  ordonnanceurFsrs,
  reviserFsrs,
  revuesDuJournal,
} from '../../domaine/progression/fsrs.js';
import {
  estRebelle,
  etatDeRebelle,
  fautesDuJournal,
  reponduesLe,
  unitesRebelles,
} from '../../domaine/progression/rebelles.js';
import { type Posable, posablesDuCours } from '../../domaine/seances/heute.js';
import { departDuPlanning, planningDuCours } from '../../domaine/seances/planning.js';
import { ouvertureSuivante, unitesDuPlanning } from '../../domaine/seances/rythme.js';
import { modulesDesPosables } from '../../domaine/seances/semestre.js';
import type { ReussiteObservee } from './mesures.js';

/*
 * La projection de la charge jusqu'à l'examen (M3, rapport de suivi). Elle part de l'état du jour et
 * simule jour après jour : les éléments dus sont répondus, puis `nouvellesParJour` éléments jamais
 * vus sont découverts. Le verdict de chaque réponse se tire d'un hasard à
 * graine, et le résultat est la moyenne de 12 tirages : la même graine rend la même projection.
 *
 * - Leitner suit les intervalles du manifeste, et la réussite observée dans le journal : par boîte
 *   d'avant pour une révision, des premières réponses pour une découverte.
 * - FSRS se simule avec `ts-fsrs` réglé comme le rejeu (poids du cours, dernière révision d'avant
 *   l'examen). Sa réussite est la rétention visée du cours : c'est une hypothèse, que le rapport dit.
 * - Une faute se redonne une fois le même jour, avec la réussite observée des réponses redonnées le
 *   même jour. Une seconde faute remet l'élément au lendemain.
 * - Un élément déjà rebelle (M6) quand il est manqué ne se redonne pas le même jour : il revient le
 *   lendemain. Ses fautes se comptent par la règle du cours, depuis le journal, puis dans le tirage.
 * - Les découvertes suivent le planning du cours, s'il en a un : seuls les modules ouverts ce jour-là,
 *   dans l'ordre de « Heute » (M13-D1). Sans planning, elles suivent l'ordre du cours. Limites : ni le
 *   programme décalé par la personne, ni ses jours libres, ni son temps du jour ne sont modélisés.
 * - Une notion dont la carte porte des questions (ADR-0020) part de l'échéance du rejeu, puis se simule
 *   comme une définition : ni montée de niveau, ni borne de trois semaines. Le rapport le dit.
 * Une fonction pure : ni horloge, ni hasard caché.
 */

export const TIRAGES = 12;
const RETENTION_PAR_DEFAUT = 0.9;
const JOURS_PAR_SEMAINE = 7;
/** La stabilité, en jours, d'où un élément FSRS est dit sûr : la boîte 4 (M1-D4). */
const STABILITE_SURE = 8;
const BOITE_SURE = 4;
const BOITE_MAXIMALE = 5;

export interface OptionsDeProjection {
  /** Le jour du rapport, `AAAA-MM-JJ` : la simulation commence ce jour-là. */
  aujourdhui: string;
  /** Le jour de l'examen : la simulation s'arrête la veille, et la part sûre se lit ce jour-là. */
  jusquau: string;
  nouvellesParJour: number;
  algorithme: 'leitner' | 'fsrs';
  /** La graine du premier tirage ; les suivants la prennent à la suite. */
  graine: number;
  reussite: ReussiteObservee;
}

export interface Projection {
  /** Le nombre de jours simulés : d'aujourd'hui à la veille de l'examen. */
  jours: number;
  /** Les réponses de chaque jour simulé, en moyenne sur les tirages. */
  chargeParJour: number[];
  /** Les réponses par jour, en moyenne, sur toute la période. */
  chargeMoyenne: number;
  /** La moyenne par jour de chaque semaine de la période, la dernière pouvant être plus courte. */
  parSemaine: { debut: string; moyenne: number }[];
  /** Le jour où tout le cours est vu ; `null` s'il ne l'est pas avant l'examen. */
  jourToutVu: string | null;
  /** La part des éléments vus à l'examen, en moyenne. */
  partVue: number;
  /** La part des éléments sûrs à l'examen : boîtes 4 et 5 (Leitner), stabilité d'au moins 8 jours (FSRS). */
  partSure: number;
}

/**
 * Ce que chaque algorithme sait d'un élément vu : où il en est, et quand le revoir. Un jour est ici un
 * rang : 0 le jour du rapport, négatif avant lui.
 */
interface Suivi {
  echeance: number;
  /** La dernière réponse était juste. */
  juste: boolean;
  /** Leitner : la boîte, de 1 à 5. */
  boite: number;
  /** FSRS : la carte de la bibliothèque. */
  carte?: CarteFsrs;
}

interface Tirage {
  charge: number[];
  vues: number;
  sures: number;
}

/** Ce qui change d'un algorithme à l'autre : l'effet d'une réponse, et le seuil du « sûr ». */
interface Algorithme {
  depart: (journal: readonly Evenement[], ids: ReadonlySet<string>) => Map<string, Suivi>;
  repondre: (unite: string, suivi: Suivi | undefined, jour: number, juste: boolean) => Suivi;
  /** La probabilité de rappel d'une révision, d'après l'élément tel qu'il était. */
  reussite: (suivi: Suivi) => number;
  sur: (suivi: Suivi) => boolean;
}

function algorithmeLeitner(cours: CoursPrepare, options: OptionsDeProjection): Algorithme {
  const { intervalles } = cours.cours.leitner;
  return {
    depart: (journal, ids) =>
      new Map(
        [...etatsDesUnites(journal, cours.cours.leitner, cransDesUnites(cours.unites))]
          .filter(([unite, etat]) => ids.has(unite) && etat.echeance !== null)
          .map(([unite, etat]) => [
            unite,
            {
              echeance: joursEntre(options.aujourdhui, etat.echeance as string),
              boite: etat.boite,
              // L'état de Leitner ne garde pas le verdict : une boîte 1 est une faute (ou une
              // première réponse juste, qui reviendra demain).
              juste: etat.boite > 1,
            },
          ]),
      ),
    repondre: (_unite, suivi, jour, juste) => {
      if (!juste) return { echeance: jour, boite: 1, juste: false };
      const boite = Math.min(BOITE_MAXIMALE, (suivi?.boite ?? 0) + 1);
      return {
        echeance: jour + (intervalles[boite] ?? 1),
        boite,
        juste: true,
      };
    },
    reussite: (suivi) => options.reussite.parBoite[suivi.boite] ?? 0.5,
    sur: (suivi) => suivi.boite >= BOITE_SURE,
  };
}

/** Les jours simulés, à partir de celui du rapport. */
const datesDe = (aujourdhui: string, jours: number): string[] =>
  Array.from({ length: jours }, (_, rang) => ajouterJours(aujourdhui, rang));

type Planificateur = ReturnType<typeof ordonnanceurFsrs>;

/**
 * Le même planificateur, chaque révision calculée une seule fois. Une révision ne dépend que de la
 * carte, du jour et du verdict : les éléments découverts le même jour, et les tirages qui partent des
 * mêmes cartes, suivent les mêmes chemins et partagent les mêmes objets. La mémoire vit le temps d'une
 * projection.
 */
export function planificateurAMemoire(planificateur: Planificateur): Planificateur {
  const neuves = new Map<number, CarteFsrs>();
  const revues = new Map<CarteFsrs, Map<number, ReturnType<Planificateur['review']>>>();
  return {
    ...planificateur,
    model: planificateur.model,
    newCard: (demande) => {
      const instant = Number(demande?.now);
      const connue = neuves.get(instant) ?? planificateur.newCard(demande);
      neuves.set(instant, connue);
      return connue;
    },
    review: (demande) => {
      const carte = demande.card as CarteFsrs;
      const deLaCarte = revues.get(carte) ?? new Map();
      revues.set(carte, deLaCarte);
      // Un jour est daté de son midi : l'instant plus la note (1 à 4) ne désigne qu'une révision.
      const cle = Number(demande.now) + demande.grade;
      const revue = deLaCarte.get(cle) ?? planificateur.review(demande);
      deLaCarte.set(cle, revue);
      return revue;
    },
  };
}

function algorithmeFsrs(cours: CoursPrepare, aujourdhui: string, jours: number): Algorithme {
  const memoire = memoireDuCours(cours.cours);
  const retention = memoire?.retention ?? RETENTION_PAR_DEFAUT;
  const examen = memoire?.examen;
  const reglages = { retention, parametres: memoire?.parametres, examen };
  const planificateur = planificateurAMemoire(ordonnanceurFsrs(reglages));
  const dates = datesDe(aujourdhui, jours);
  const reviser = (
    unite: string,
    suivi: Suivi | undefined,
    rang: number,
    juste: boolean,
    jour = dates[rang] as string,
  ): Suivi => {
    const { carte, intervalle } = reviserFsrs(
      planificateur,
      unite,
      suivi?.carte,
      jour,
      juste,
      examen,
    );
    return {
      echeance: juste ? rang + intervalle : rang,
      boite: 0,
      juste,
      carte,
    };
  };
  return {
    depart: (journal, ids) => {
      const depart = new Map<string, Suivi>();
      // L'échéance est celle du rejeu : une faute à un niveau haut, ou une question qui attend, la
      // changent sans toucher la mémoire.
      const etats = etatsFsrs(journal, reglages, cransDesUnites(cours.unites));
      for (const { unite, jours, justes, niveaux } of revuesDuJournal(journal)) {
        if (!ids.has(unite)) continue;
        let suivi: Suivi | undefined;
        jours.forEach((jour, rang) => {
          const juste = justes[rang] === true;
          if (juste || niveaux[rang] === undefined) suivi = reviser(unite, suivi, 0, juste, jour);
        });
        const { echeance } = etatDe(etats, unite);
        if (suivi !== undefined && echeance !== null) {
          depart.set(unite, { ...suivi, echeance: joursEntre(aujourdhui, echeance) });
        }
      }
      return depart;
    },
    repondre: reviser,
    reussite: () => retention,
    sur: (suivi) => suivi.juste && (suivi.carte?.stability ?? 0) >= STABILITE_SURE,
  };
}

/** Ce que tous les tirages partagent : rien n'y dépend du hasard. Un élément y est son rang dans le cours. */
interface Preparation {
  ids: readonly string[];
  algorithme: Algorithme;
  depart: ReadonlyMap<string, Suivi>;
  /** Le jour simulé de chaque rang. */
  dates: readonly string[];
  /** Les éléments découverts, jour par jour. */
  decouvertes: readonly (readonly number[])[];
  /** Les verdicts du journal qui comptent pour les fautes d'un élément. */
  verdicts: ReadonlyMap<string, Verdicts>;
  seuil: number;
  /** Les rebelles déjà répondus le jour du rapport : ils ne reviennent que le lendemain. */
  ecartes: ReadonlySet<string>;
}

interface Verdicts {
  jours: readonly string[];
  justes: readonly boolean[];
}

const AUCUN_VERDICT: Verdicts = { jours: [], justes: [] };

/** Les verdicts de chaque élément, sans les fautes à un niveau haut, que `fautesDuJournal` ignore aussi. */
function verdictsDuJournal(journal: readonly Evenement[]): ReadonlyMap<string, Verdicts> {
  return new Map(
    revuesDuJournal(journal).map(({ unite, jours, justes, niveaux }) => {
      const compte = (_: unknown, rang: number): boolean =>
        justes[rang] === true || niveaux[rang] === undefined;
      return [unite, { jours: jours.filter(compte), justes: justes.filter(compte) }];
    }),
  );
}

/**
 * Les éléments découverts chaque jour, `parJour` au plus, parmi ceux que le journal n'a jamais vus. Avec
 * un planning, un jour ne tire que dans les modules ouverts, dans l'ordre d'« Heute » ; cet ordre ne
 * change qu'à une ouverture. Un jour où tout ce qui est ouvert est vu ne découvre rien.
 */
function decouvertesParJour(
  cours: CoursPrepare,
  posables: readonly Posable[],
  connus: ReadonlyMap<string, Suivi>,
  dates: readonly string[],
  parJour: number,
  depart: string,
): number[][] {
  const modules = modulesDesPosables(cours);
  const neufs = posables.flatMap((posable, element) =>
    connus.has(posable.id)
      ? []
      : [
          {
            element,
            module: modules.get(posable.id) ?? '',
            sens: posable.genre === 'carte' ? posable.unite.sens : ('direct' as const),
          },
        ],
  );
  const planning = planningDuCours(cours.cours);
  const vus = new Set<number>();
  const ouvertsLe = (jour: string): number[] =>
    (planning === undefined ? neufs : unitesDuPlanning(planning, depart, jour, neufs))
      .map(({ element }) => element)
      .filter((element) => !vus.has(element));
  let file: number[] = [];
  let suivante: string | undefined;
  return dates.map((jour, rang) => {
    if (rang === 0 || (suivante !== undefined && jour >= suivante)) {
      file = ouvertsLe(jour);
      suivante = planning === undefined ? undefined : ouvertureSuivante(planning, depart, jour);
    }
    const duJour = file.slice(0, parJour);
    file = file.slice(parJour);
    for (const element of duJour) vus.add(element);
    return duJour;
  });
}

/** Une simulation, d'un hasard donné. */
function simuler(
  preparation: Preparation,
  options: OptionsDeProjection,
  jours: number,
  hasard: Hasard,
): Tirage {
  const { ids, algorithme, depart, dates, verdicts } = preparation;
  const suivis = ids.map((id) => depart.get(id));
  // Les verdicts du tirage, à la suite de ceux du journal, que tous les tirages partagent : le jour, positif
  // si la réponse est juste, négatif sinon, compté à partir de 1. Un nombre par réponse : un tirage en a
  // des dizaines de milliers.
  const simules: number[][] = ids.map(() => []);
  // Les réponses fausses de chaque élément, celles du journal comprises : jamais moins que ses fautes.
  const fausses = ids.map((id) => verdicts.get(id)?.justes.filter((juste) => !juste).length ?? 0);
  const charge: number[] = [];

  // L'agenda : pour chaque jour simulé, le rang dans le cours des éléments à y revoir. Un jour ne lit
  // que les siens, au lieu de parcourir tout le cours. Une échéance d'après l'examen n'y entre pas.
  const agenda: number[][] = Array.from({ length: jours }, () => []);
  suivis.forEach((suivi, element) => {
    if (suivi === undefined) return;
    const auPlusTot = preparation.ecartes.has(ids[element] as string) ? 1 : 0;
    agenda[Math.max(auPlusTot, suivi.echeance)]?.push(element);
  });

  /** Vrai quand l'élément est rebelle, d'après ses verdicts jusqu'ici. Ne se lit qu'après une faute. */
  const rebelle = (element: number): boolean => {
    // Sans assez de réponses fausses, il ne peut pas l'être : la règle ne se rejoue que pour les autres.
    if ((fausses[element] ?? 0) < preparation.seuil) return false;
    const { jours: duJournal, justes } = verdicts.get(ids[element] as string) ?? AUCUN_VERDICT;
    const ici = simules[element] ?? [];
    const etat = etatDeRebelle(
      [...duJournal, ...ici.map((verdict) => dates[Math.abs(verdict) - 1] as string)],
      [...justes, ...ici.map((verdict) => verdict > 0)],
    );
    return estRebelle(etat, preparation.seuil);
  };

  const noter = (element: number, jour: number, juste: boolean): void => {
    simules[element]?.push(juste ? jour + 1 : -(jour + 1));
    if (!juste) fausses[element] = (fausses[element] ?? 0) + 1;
  };

  /**
   * Répond une fois, et redonne une fois le même jour après une faute, sauf à un élément qui était déjà
   * rebelle (T2-D3). Rend le nombre de réponses.
   */
  const repondre = (element: number, jour: number, probabilite: number): number => {
    const id = ids[element] as string;
    const premiere = hasard() < probabilite;
    let suivi = algorithme.repondre(id, suivis[element], jour, premiere);
    // Lu avant de ranger la réponse, comme dans la séance ; et seulement après une faute.
    const redonne = !premiere && !rebelle(element);
    noter(element, jour, premiere);
    if (redonne) {
      const reprise = hasard() < options.reussite.memeJour;
      noter(element, jour, reprise);
      suivi = algorithme.repondre(id, suivi, jour, reprise);
      // Une seconde faute remet l'élément au lendemain : il ne se redonne pas indéfiniment.
      if (!reprise) suivi = { ...suivi, echeance: jour + 1 };
    }
    suivis[element] = suivi;
    // Un intervalle nul ne ramène pas l'élément le jour même.
    agenda[Math.max(jour + 1, suivi.echeance)]?.push(element);
    return redonne ? 2 : 1;
  };

  for (let jour = 0; jour < jours; jour++) {
    let reponses = 0;
    // Dans l'ordre du cours : le hasard se tire dans cet ordre, et la même graine rend la même projection.
    const dus = (agenda[jour] ?? []).sort((a, b) => a - b);
    for (const element of dus) {
      reponses += repondre(element, jour, algorithme.reussite(suivis[element] as Suivi));
    }
    for (const element of preparation.decouvertes[jour] ?? []) {
      reponses += repondre(element, jour, options.reussite.premiere);
    }
    charge.push(reponses);
  }
  const vus = suivis.filter((suivi) => suivi !== undefined);
  return { charge, vues: vus.length, sures: vus.filter(algorithme.sur).length };
}

/** Le jour où le dernier des `neufs` éléments se découvre ; `null` si l'examen vient avant. */
function jourDeLaDerniere(
  neufs: number,
  decouvertes: readonly (readonly number[])[],
  dates: readonly string[],
): string | null {
  let reste = neufs;
  const rang = decouvertes.findIndex((duJour) => {
    reste -= duJour.length;
    return reste <= 0;
  });
  return dates[rang] ?? null;
}

const somme = (valeurs: readonly number[]): number => valeurs.reduce((a, b) => a + b, 0);

/**
 * La projection du `journal` d'une personne, pour `cours`, jusqu'à `options.jusquau`. Les éléments
 * sont les unités qui se posent seules.
 */
export function projeter(
  journal: readonly Evenement[],
  cours: CoursPrepare,
  options: OptionsDeProjection,
): Projection {
  const posables = posablesDuCours(cours);
  const ids = posables.map((posable) => posable.id);
  const connus = new Set(ids);
  const jours = Math.max(0, joursEntre(options.aujourdhui, options.jusquau));
  const algorithme =
    options.algorithme === 'fsrs'
      ? algorithmeFsrs(cours, options.aujourdhui, jours)
      : algorithmeLeitner(cours, options);
  const depart = algorithme.depart(journal, connus);
  const dates = datesDe(options.aujourdhui, jours);
  const decouvertes = decouvertesParJour(
    cours,
    posables,
    depart,
    dates,
    options.nouvellesParJour,
    departDuPlanning(journal, options.aujourdhui),
  );
  const seuil = seuilDesRebelles(cours.cours);
  const duJour = reponduesLe(journal, options.aujourdhui);
  const rebelles = unitesRebelles(posables, fautesDuJournal(journal), seuil);
  const preparation: Preparation = {
    ids,
    algorithme,
    depart,
    dates,
    decouvertes,
    verdicts: verdictsDuJournal(journal),
    seuil,
    ecartes: new Set([...rebelles].filter((id) => duJour.has(id))),
  };

  const tirages = Array.from({ length: TIRAGES }, (_, rang) =>
    simuler(preparation, options, jours, hasardDeterministe(options.graine + rang)),
  );
  const chargeParJour = Array.from(
    { length: jours },
    (_, rang) => somme(tirages.map((tirage) => tirage.charge[rang] ?? 0)) / TIRAGES,
  );
  const parSemaine: Projection['parSemaine'] = [];
  for (let debut = 0; debut < jours; debut += JOURS_PAR_SEMAINE) {
    const semaine = chargeParJour.slice(debut, debut + JOURS_PAR_SEMAINE);
    parSemaine.push({
      debut: ajouterJours(options.aujourdhui, debut),
      moyenne: somme(semaine) / semaine.length,
    });
  }
  const total = Math.max(1, ids.length);
  return {
    jours,
    chargeParJour,
    chargeMoyenne: jours === 0 ? 0 : somme(chargeParJour) / jours,
    parSemaine,
    jourToutVu: jourDeLaDerniere(ids.length - depart.size, decouvertes, dates),
    partVue: somme(tirages.map((tirage) => tirage.vues)) / TIRAGES / total,
    partSure: somme(tirages.map((tirage) => tirage.sures)) / TIRAGES / total,
  };
}

const moyenne = (valeurs: readonly number[]): number =>
  valeurs.length === 0 ? 0 : somme(valeurs) / valeurs.length;

/**
 * La moyenne de projections de même durée, une par personne : la charge par personne. Le jour où
 * tout est vu est celui de la personne médiane (les dates, `null` en dernier : rang `n / 2`), ou
 * `null` si la médiane ne le voit pas : ni la plus lente ni la plus rapide ne se lit dans la page.
 */
export function moyenneDeProjections(projections: readonly Projection[]): Projection {
  const [premiere] = projections;
  if (premiere === undefined) throw new RangeError('aucune projection à moyenner');
  const jours = premiere.jours;
  const dates = projections
    .map((projection) => projection.jourToutVu)
    .sort((a, b) => (a === null ? 1 : b === null ? -1 : a < b ? -1 : a > b ? 1 : 0));
  const jourToutVu = dates[Math.floor(dates.length / 2)] ?? null;
  return {
    jours,
    chargeParJour: Array.from({ length: jours }, (_, rang) =>
      moyenne(projections.map((projection) => projection.chargeParJour[rang] ?? 0)),
    ),
    chargeMoyenne: moyenne(projections.map((projection) => projection.chargeMoyenne)),
    parSemaine: premiere.parSemaine.map((semaine, rang) => ({
      debut: semaine.debut,
      moyenne: moyenne(projections.map((projection) => projection.parSemaine[rang]?.moyenne ?? 0)),
    })),
    jourToutVu,
    partVue: moyenne(projections.map((projection) => projection.partVue)),
    partSure: moyenne(projections.map((projection) => projection.partSure)),
  };
}
