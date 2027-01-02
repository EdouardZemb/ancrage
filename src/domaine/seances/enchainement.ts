import { lireLangueApprise } from '../cartes/phrases.js';
import { elementsDeTache } from '../contenu/feuille.js';
import type { EtapeDePlanning, Planning } from '../contenu/modele.js';
import type { CoursPrepare, ModuleServiDe } from '../cours/prepare.js';
import {
  type Evenement,
  estPretest,
  estUneFauteHaute,
  horsDesRevisions,
  type Ouverture,
} from '../journal/evenement.js';
import { ajouterJours, jourDe } from '../journal/temps.js';
import { journalSansDoublon } from '../progression/etat.js';
import { type SensChoisi, unitesDuChoix } from './cartes.js';
import { chosesADire, JOURS_DU_DIALOGUE, questionsDeLaRegle } from './etapes-du-jour.js';
import { jourDOuverture, ouvertureDe } from './planning.js';
import { textesAnnotes } from './textes.js';

/*
 * Le programme qui suit l'effort (lot LG7) : une étape s'ouvre quand la précédente est faite. Ce qui est
 * ouvert est au journal, un fait par étape (LG7-D3) : rien ne se referme, même si le contenu change ou si
 * une réponse est annulée. Le reste se dérive du cours, du journal et du jour, qui sont des paramètres.
 */

/** Les jours que dure une étape, au moins (LG7-D5). */
export const JOURS_D_UNE_ETAPE = 3;

/** Une date que rien n'atteint : ce qui n'est pas ouvert, quand l'estimation n'est pas faite. */
const JAMAIS = '9990-01-01';

/** Des étapes de même date écrite, qui s'ouvrent et se finissent ensemble (LG7-D2). */
export type Pas = readonly EtapeDePlanning[];

/** Les pas du programme, dans l'ordre ; `planning` et `depart` sont ceux du cours, sans rien de changé. */
export function pasDuProgramme(planning: Planning, depart: string): Pas[] {
  const pas: EtapeDePlanning[][] = [];
  // Stryker disable next-line ArrayDeclaration: équivalent, la première étape ouvre toujours un pas
  let courant: EtapeDePlanning[] = [];
  let avant: string | undefined;
  for (const etape of planning.etapes) {
    const jour = ouvertureDe(etape, depart);
    if (jour !== avant) {
      courant = [];
      pas.push(courant);
    }
    courant.push(etape);
    avant = jour;
  }
  return pas;
}

/** Ce que le journal dit d'une unité : ses jours réussis, et si elle compte parmi les révisions. */
interface Vue {
  /** Vue par une révision, et non par la seule faute d'une question de niveau haut. */
  revisee: boolean;
  joursReussis: ReadonlySet<string>;
}

/** Le journal lu une fois, sans les pré-tests. */
export type VuesDuJournal = ReadonlyMap<string, Vue>;

/** Ce que le journal dit de chaque unité ; `avant` ne garde que les jours d'avant celui-là. */
export function vuesDuJournal(evenements: readonly Evenement[], avant = JAMAIS): VuesDuJournal {
  const vues = new Map<string, { revisee: boolean; joursReussis: Set<string> }>();
  for (const evenement of journalSansDoublon(evenements)) {
    if (evenement.type !== 'reponse' || estPretest(evenement)) continue;
    const jour = jourDe(evenement.repondu_a);
    if (jour >= avant) continue;
    const vue = vues.get(evenement.unite) ?? { revisee: false, joursReussis: new Set<string>() };
    if (!horsDesRevisions(evenement) && !estUneFauteHaute(evenement)) vue.revisee = true;
    if (evenement.resultat.juste) vue.joursReussis.add(jour);
    vues.set(evenement.unite, vue);
  }
  return vues;
}

/** Ce qui reste à faire d'une étape, ou d'un pas (LG7-D5) ; ce qu'elle n'a pas ne compte pas. */
export interface Reste {
  /** Les cartes jamais vues, au sens choisi. */
  cartes: number;
  /** Les questions de la règle jamais répondues. */
  regle: number;
  /** Les dialogues à réussir, chacun avec les jours qui lui manquent. */
  dialogues: readonly { texte: string; jours: number }[];
  /** Les choses à dire, une par étape qui en a. */
  dire: number;
  /** Les fiches pas encore rendues. */
  fiches: readonly ModuleServiDe<'feuille'>[];
}

/**
 * La fiche est rendue : la moitié au moins de ses éléments ont une réponse, hors de ce que la journée en
 * pose elle-même, la règle et les choses à dire. Une fiche qui n'a rien d'autre l'est toujours.
 */
function estRendue({ parties }: ModuleServiDe<'feuille'>, vues: VuesDuJournal): boolean {
  const siens = parties
    .filter(({ regle }) => regle !== true)
    .flatMap(({ taches }) => taches)
    .filter(({ genre }) => genre !== 'ouverte')
    .flatMap(elementsDeTache);
  return siens.filter(({ id }) => vues.has(id)).length * 2 >= siens.length;
}

function resteDUneEtape(
  cours: CoursPrepare,
  etape: EtapeDePlanning,
  sens: SensChoisi,
  vues: VuesDuJournal,
): Reste {
  const cite = new Set(etape.modules);
  const aVoir = ({ id }: { id: string }): boolean => vues.get(id)?.revisee !== true;
  const fiches = cours.feuilles.filter((fiche) => cite.has(fiche.id) && !estRendue(fiche, vues));
  const cartes = unitesDuChoix(cours, 'tous', sens).filter(
    (unite) => cite.has(unite.module) && aVoir(unite),
  ).length;
  // Ailleurs que dans un cours de langue, la journée ne pose ni règle, ni dialogue, ni chose à dire (LG5-D1).
  if (lireLangueApprise(cours.cours.langueApprise) === undefined) {
    return { cartes, regle: 0, dialogues: [], dire: 0, fiches };
  }
  const dialogues = textesAnnotes(cours)
    .filter(({ texte, module }) => texte.aEcouter === true && cite.has(module.id))
    .map(({ texte }) => ({
      texte: texte.id,
      jours: Math.max(0, JOURS_DU_DIALOGUE - (vues.get(texte.id)?.joursReussis.size ?? 0)),
    }))
    // Un seul suffit : le plus avancé, le premier à égalité.
    .sort((a, b) => a.jours - b.jours)
    .slice(0, 1)
    .filter(({ jours }) => jours > 0);
  const choses = chosesADire(cours, etape);
  return {
    cartes,
    regle: questionsDeLaRegle(cours, etape).filter(({ posable }) => aVoir(posable)).length,
    dialogues,
    dire: choses.length > 0 && choses.every(aVoir) ? 1 : 0,
    fiches,
  };
}

/** Ce qui reste d'un pas : la somme de ses étapes. */
export function resteDuPas(
  cours: CoursPrepare,
  pas: Pas,
  sens: SensChoisi,
  vues: VuesDuJournal,
): Reste {
  const restes = pas.map((etape) => resteDUneEtape(cours, etape, sens, vues));
  const somme = (de: (reste: Reste) => number): number =>
    restes.reduce((total, reste) => total + de(reste), 0);
  return {
    cartes: somme(({ cartes }) => cartes),
    regle: somme(({ regle }) => regle),
    dialogues: restes.flatMap(({ dialogues }) => dialogues),
    dire: somme(({ dire }) => dire),
    fiches: restes.flatMap(({ fiches }) => fiches),
  };
}

/** Plus rien ne reste. */
export function estFait({ cartes, regle, dialogues, dire, fiches }: Reste): boolean {
  return [cartes, regle, dialogues.length, dire, fiches.length].every((reste) => reste === 0);
}

/** Le jour d'ouverture écrit au journal, par étape et par palier : le premier fait foi (LG7-D3). */
export function ouverturesDuJournal(evenements: readonly Ouverture[]): ReadonlyMap<string, string> {
  const jours = new Map<string, string>();
  for (const { unite, resultat } of evenements) {
    const connu = jours.get(unite);
    // Stryker disable next-line EqualityOperator: équivalent, le même jour se range deux fois
    if (connu === undefined || resultat.depuis < connu) jours.set(unite, resultat.depuis);
  }
  return jours;
}

/** Ce qui est ouvert : le jour de chaque pas ouvert, dans l'ordre, et celui de chaque examen de palier. */
export interface Ouvertes {
  pas: readonly string[];
  examens: ReadonlyMap<string, string>;
}

/** Ce que lisent les ouvertures d'un jour. */
export interface PourOuvrir {
  planning: Planning;
  depart: string;
  aujourdhui: string;
  /** Les ouvertures du journal (`ouverturesDuJournal`). */
  posees: ReadonlyMap<string, string>;
  /** Le pas est fait ce jour-là : ne se demande que du dernier pas ouvert. */
  fait: (pas: Pas) => boolean;
}

/** Le jour de chaque pas ouvert par le journal, jusqu'au dernier qu'il nomme : ceux d'avant le sont aussi. */
function pasOuverts({ depart, aujourdhui, posees }: PourOuvrir, pas: readonly Pas[]): string[] {
  const poses = pas.map((etapes) =>
    // Stryker disable next-line StringLiteral: équivalent, aucune ouverture n'a cet identifiant
    etapes.flatMap(({ id }) => posees.get(id ?? '') ?? []),
  );
  const ouverts = poses.slice(0, poses.findLastIndex((jours) => jours.length > 0) + 1);
  if (ouverts.length > 0) {
    // Un pas ajouté au milieu d'un programme entamé s'est ouvert avec celui qui le suit. Une horloge en
    // avance n'ouvre rien pour plus tard : ce qui est au journal est ouvert.
    let suivant = aujourdhui;
    return ouverts
      .reverse()
      .map((jours) => {
        suivant = [...jours, suivant].sort()[0];
        return suivant;
      })
      .reverse();
  }
  const ecrites = pas.map(([premiere]) => ouvertureDe(premiere, depart));
  // Le jour où le cours reçoit la clé, ce que les dates écrites ont ouvert le reste (LG7-D4).
  const deja = depart < aujourdhui ? ecrites.filter((jour) => jour <= aujourdhui) : [];
  if (deja.length > 0) return deja;
  // Qui commence n'a que le premier pas, à sa date si elle est à venir.
  const [premiere] = ecrites;
  // Stryker disable next-line ConditionalExpression: équivalent, un planning a au moins une étape
  if (premiere === undefined || premiere > aujourdhui) return [];
  return [aujourdhui];
}

/** Ce qui est ouvert à ce jour (LG7-D3 à D5). */
export function ouvertesCeJour(pour: PourOuvrir): Ouvertes {
  const { planning, depart, aujourdhui, posees, fait } = pour;
  const pas = pasDuProgramme(planning, depart);
  const jours = pasOuverts(pour, pas);
  const courant = jours.length - 1;
  const ouverture = jours.at(-1);
  const courantFait = ouverture !== undefined && fait(pas[courant]);
  if (
    courantFait &&
    jours.length < pas.length &&
    ajouterJours(ouverture, JOURS_D_UNE_ETAPE) <= aujourdhui
  ) {
    jours.push(aujourdhui);
  }
  const examens = new Map<string, string>();
  // Stryker disable next-line ArrayDeclaration: équivalent, une chaîne n'a pas d'examen
  for (const { id, examen } of planning.paliers ?? []) {
    if (examen === undefined) continue;
    const dernier = pas.findLastIndex((etapes) => etapes.some(({ palier }) => palier === id));
    const ecrite = jourDOuverture(examen.date, examen.semaine, depart);
    const jour =
      posees.get(id) ??
      // Le jour où le cours reçoit la clé, un examen déjà ouvert garde sa date (LG7-D4).
      (posees.size === 0 && depart < aujourdhui && ecrite <= aujourdhui ? ecrite : undefined) ??
      jours[dernier + 1] ??
      (dernier === courant && courantFait ? aujourdhui : undefined);
    if (jour !== undefined) examens.set(id, jour);
  }
  return { pas: jours, examens };
}

/** Une ouverture à écrire au journal. */
export interface AOuvrir {
  unite: string;
  depuis: string;
}

/** Ce qui est ouvert sans être au journal : l'application l'y écrit. */
export function ouverturesAEcrire(
  { planning, depart, posees }: Omit<PourOuvrir, 'fait' | 'aujourdhui'>,
  ouvertes: Ouvertes,
): AOuvrir[] {
  const pas = pasDuProgramme(planning, depart);
  return [
    ...ouvertes.pas.flatMap((depuis, rang) =>
      pas[rang].flatMap(({ id }) => (id === undefined ? [] : [{ unite: id, depuis }])),
    ),
    ...[...ouvertes.examens].map(([unite, depuis]) => ({ unite, depuis })),
  ].filter(({ unite }) => !posees.has(unite));
}

/** Les étapes du pas qui suit, à ouvrir ce jour : ce qu'écrit « Ouvrir la suite » ; vide s'il n'y en a pas. */
export function suiteAOuvrir(
  planning: Planning,
  depart: string,
  ouvertes: Ouvertes,
  aujourdhui: string,
): AOuvrir[] {
  // Stryker disable next-line ArrayDeclaration: équivalent, une chaîne n'a pas d'identifiant
  const suivant = pasDuProgramme(planning, depart)[ouvertes.pas.length] ?? [];
  return suivant.flatMap(({ id }) => (id === undefined ? [] : [{ unite: id, depuis: aujourdhui }]));
}

/** Les jours estimés de ce qui n'est pas ouvert. */
export interface Prevues {
  /** Un jour par pas, à partir du premier qui n'est pas ouvert. */
  pas: readonly string[];
  /** Le jour où chaque palier sera fait, et son examen ouvert. */
  examens: ReadonlyMap<string, string>;
  /** Le jour où le dernier pas sera fait. */
  fin: string;
}

/**
 * Le planning aux dates de la personne (LG7-D6), que tous les écrans lisent : ce qui est ouvert à son
 * jour, le reste à son jour estimé. Sans `prevues`, seul ce qui est ouvert se distingue du reste.
 */
export function planningEnchaine(
  planning: Planning,
  depart: string,
  ouvertes: Ouvertes,
  prevues?: Prevues,
): Planning {
  const jours = [...ouvertes.pas, ...(prevues?.pas ?? [])];
  const etapes = pasDuProgramme(planning, depart).flatMap((pas, rang) =>
    pas.map(({ semaine: _, ...etape }) => ({ ...etape, seance: jours[rang] ?? JAMAIS })),
  );
  const paliers = planning.paliers?.map((palier) => {
    if (palier.examen === undefined) return palier;
    const { semaine: _, ...examen } = palier.examen;
    const date = ouvertes.examens.get(palier.id) ?? prevues?.examens.get(palier.id) ?? JAMAIS;
    return { ...palier, examen: { ...examen, date } };
  });
  return {
    ...planning,
    etapes,
    ...(paliers === undefined ? {} : { paliers }),
    ...(prevues === undefined ? {} : { fin: prevues.fin }),
  };
}
