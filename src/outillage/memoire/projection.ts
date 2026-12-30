import { cransDesUnites } from '../../domaine/cartes/questions.js';
import type { CoursPrepare } from '../../domaine/cours/prepare.js';
import { memoireDuCours } from '../../domaine/cours/servi.js';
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
import { posablesDuCours } from '../../domaine/seances/heute.js';
import type { ReussiteObservee } from './mesures.js';

/*
 * La projection de la charge jusqu'à l'examen (M3, rapport de suivi). Elle part de l'état du jour et
 * simule jour après jour : les éléments dus sont répondus, puis `nouvellesParJour` éléments jamais
 * vus sont découverts, dans l'ordre du cours. Le verdict de chaque réponse se tire d'un hasard à
 * graine, et le résultat est la moyenne de 12 tirages : la même graine rend la même projection.
 *
 * - Leitner suit les intervalles du manifeste, et la réussite observée dans le journal : par boîte
 *   d'avant pour une révision, des premières réponses pour une découverte.
 * - FSRS se simule avec `ts-fsrs` réglé comme le rejeu (poids du cours, dernière révision d'avant
 *   l'examen). Sa réussite est la rétention visée du cours : c'est une hypothèse, que le rapport dit.
 * - Une faute se redonne une fois le même jour, avec la réussite observée des réponses redonnées le
 *   même jour. Une seconde faute remet l'élément au lendemain. Limite : les éléments rebelles (M6),
 *   qui ne se redonnent pas le même jour, ne sont pas modélisés : la charge est surestimée d'autant.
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
  /** Le jour (index) où le dernier élément a été vu ; `null` s'il ne l'est pas. */
  toutVu: number | null;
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
  const dates = Array.from({ length: jours }, (_, rang) => ajouterJours(aujourdhui, rang));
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

/** Une simulation, d'un hasard donné. */
function simuler(
  depart: ReadonlyMap<string, Suivi>,
  ids: readonly string[],
  algorithme: Algorithme,
  options: OptionsDeProjection,
  jours: number,
  hasard: Hasard,
): Tirage {
  const suivis = ids.map((id) => depart.get(id));
  const jamaisVus = suivis.flatMap((suivi, element) => (suivi === undefined ? [element] : []));
  let prochain = 0;
  const charge: number[] = [];
  let toutVu: number | null = jamaisVus.length === 0 ? 0 : null;

  // L'agenda : pour chaque jour simulé, le rang dans le cours des éléments à y revoir. Un jour ne lit
  // que les siens, au lieu de parcourir tout le cours. Une échéance d'après l'examen n'y entre pas.
  const agenda: number[][] = Array.from({ length: jours }, () => []);
  suivis.forEach((suivi, element) => {
    if (suivi !== undefined) agenda[Math.max(0, suivi.echeance)]?.push(element);
  });

  /** Répond une fois, et redonne une fois le même jour après une faute. Rend le nombre de réponses. */
  const repondre = (element: number, jour: number, probabilite: number): number => {
    const id = ids[element] as string;
    const premiere = hasard() < probabilite;
    let suivi = algorithme.repondre(id, suivis[element], jour, premiere);
    if (!premiere) {
      const reprise = hasard() < options.reussite.memeJour;
      suivi = algorithme.repondre(id, suivi, jour, reprise);
      // Une seconde faute remet l'élément au lendemain : il ne se redonne pas indéfiniment.
      if (!reprise) suivi = { ...suivi, echeance: jour + 1 };
    }
    suivis[element] = suivi;
    // Un intervalle nul ne ramène pas l'élément le jour même.
    agenda[Math.max(jour + 1, suivi.echeance)]?.push(element);
    return premiere ? 1 : 2;
  };

  for (let jour = 0; jour < jours; jour++) {
    let reponses = 0;
    // Dans l'ordre du cours : le hasard se tire dans cet ordre, et la même graine rend la même projection.
    const dus = (agenda[jour] ?? []).sort((a, b) => a - b);
    for (const element of dus) {
      reponses += repondre(element, jour, algorithme.reussite(suivis[element] as Suivi));
    }
    const decouvertes = jamaisVus.slice(prochain, prochain + options.nouvellesParJour);
    prochain += decouvertes.length;
    for (const element of decouvertes) {
      reponses += repondre(element, jour, options.reussite.premiere);
    }
    charge.push(reponses);
    if (toutVu === null && prochain >= jamaisVus.length) toutVu = jour;
  }
  const vus = suivis.filter((suivi) => suivi !== undefined);
  return { charge, toutVu, vues: vus.length, sures: vus.filter(algorithme.sur).length };
}

const somme = (valeurs: readonly number[]): number => valeurs.reduce((a, b) => a + b, 0);

/**
 * La projection du `journal` d'une personne, pour `cours`, jusqu'à `options.jusquau`. Les éléments
 * sont les unités qui se posent seules, dans l'ordre du cours.
 */
export function projeter(
  journal: readonly Evenement[],
  cours: CoursPrepare,
  options: OptionsDeProjection,
): Projection {
  const ids = posablesDuCours(cours).map((posable) => posable.id);
  const connus = new Set(ids);
  const jours = Math.max(0, joursEntre(options.aujourdhui, options.jusquau));
  const algorithme =
    options.algorithme === 'fsrs'
      ? algorithmeFsrs(cours, options.aujourdhui, jours)
      : algorithmeLeitner(cours, options);
  const depart = algorithme.depart(journal, connus);

  const tirages = Array.from({ length: TIRAGES }, (_, rang) =>
    simuler(depart, ids, algorithme, options, jours, hasardDeterministe(options.graine + rang)),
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
  const toutVu = tirages[0]?.toutVu ?? null;
  const total = Math.max(1, ids.length);
  return {
    jours,
    chargeParJour,
    chargeMoyenne: jours === 0 ? 0 : somme(chargeParJour) / jours,
    parSemaine,
    jourToutVu: toutVu === null ? null : ajouterJours(options.aujourdhui, toutVu),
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
