import type { Planning } from '../contenu/modele.js';
import type { Decalage, DecalageDuProgramme } from '../journal/evenement.js';
import { ajouterJours } from '../journal/temps.js';
import { jourDOuverture, ouvertureDe } from './planning.js';

/*
 * Le programme décalé par la personne (M26-D18 à M26-D21) : ce qui n'était pas ouvert le jour du geste
 * recule de semaines entières. Rien n'est gardé que les gestes ; les dates s'en dérivent.
 */

const AUCUN: readonly Decalage[] = [];

/** Les décalages qui valent : la liste entière du dernier réglage. `reglages` est dans l'ordre du journal. */
export function decalagesDuJournal(reglages: readonly DecalageDuProgramme[]): readonly Decalage[] {
  return reglages.at(-1)?.resultat.decalages ?? AUCUN;
}

/**
 * Un décalage appliqué à ce qui s'ouvre après `depuis` (M26-D19). Un programme en semaines suit le départ,
 * qui avance tant que rien n'est répondu : là, ce qui s'ouvre au départ ne recule pas non plus, sans quoi
 * la première étape se refermerait. Une date écrite, elle, ne suit pas le départ.
 */
function repousser(planning: Planning, depart: string, { depuis, semaines }: Decalage): Planning {
  /** La date et la semaine d'une étape ou d'un examen, repoussées ; telles quelles s'il est ouvert. */
  const recule = (date: string | undefined, semaine: number | undefined) => {
    const jour = jourDOuverture(date, semaine, depart);
    const auDepart = date === undefined && jour <= depart;
    const n = jour > depuis && !auDepart ? semaines : 0;
    return {
      date: date === undefined ? undefined : ajouterJours(date, 7 * n),
      semaine: semaine === undefined ? undefined : semaine + n,
    };
  };
  return {
    ...planning,
    etapes: planning.etapes.map((etape) => {
      const { date, semaine } = recule(etape.seance, etape.semaine);
      return { ...etape, seance: date, semaine };
    }),
    paliers: planning.paliers?.map((palier) =>
      palier.examen === undefined
        ? palier
        : {
            ...palier,
            examen: { ...palier.examen, ...recule(palier.examen.date, palier.examen.semaine) },
          },
    ),
  };
}

/**
 * Le planning aux dates de la personne : chaque décalage s'applique après ceux d'avant lui. Un cours qui
 * ne le permet pas, ou plus, garde ses dates (M26-D21), et l'examen final n'y est pas : il ne bouge pas.
 */
export function planningDecale(
  planning: Planning,
  depart: string,
  decalages: readonly Decalage[],
): Planning {
  if (planning.decalage !== true) return planning;
  return decalages.reduce((avant, decalage) => repousser(avant, depart, decalage), planning);
}

/** Ce qu'un geste change au programme, dit avant de le faire (M26-D20). */
export interface EffetDuDecalage {
  /** Ce qui finit le programme, parmi ce qui change de jour : la dernière étape, sinon un examen de palier. */
  fin: { quoi: 'etape' | 'examen'; avant: string; apres: string };
  /** Le programme changé passe l'examen final. */
  apresLExamen: boolean;
  /** Le nombre d'étapes à venir qui s'ouvrent aussitôt. */
  ouvertes: number;
}

/** Les jours où tout s'ouvre : les examens de palier, puis les étapes. Un décalage garde leur ordre. */
function ouvertures(planning: Planning, depart: string) {
  const examens = planning.paliers?.flatMap(({ examen }) =>
    examen === undefined
      ? // Stryker disable next-line ArrayDeclaration: équivalent, le même élément sans jour des deux côtés ne bouge pas.
        []
      : [
          {
            quoi: 'examen' as const,
            jour: jourDOuverture(examen.date, examen.semaine, depart),
          },
        ],
  );
  const etapes = planning.etapes.map((etape) => ({
    quoi: 'etape' as const,
    jour: ouvertureDe(etape, depart),
  }));
  return examens === undefined ? etapes : [...examens, ...etapes];
}

/** Ce que passer d'`avant` à `apres`, deux décalages du même planning, change ; `undefined` si rien ne bouge. */
export function effetDuDecalage(
  avant: Planning,
  apres: Planning,
  depart: string,
  aujourdhui: string,
  examen: string | undefined,
): EffetDuDecalage | undefined {
  const suivantes = ouvertures(apres, depart);
  const changes = ouvertures(avant, depart)
    .map(({ quoi, jour }, i) => ({ quoi, avant: jour, apres: suivantes[i].jour }))
    .filter((un) => un.avant !== un.apres);
  // Les étapes viennent en dernier : la dernière qui bouge l'emporte sur un examen de palier.
  const fin = changes.at(-1);
  if (fin === undefined) return undefined;
  return {
    fin,
    // Stryker disable next-line ConditionalExpression: seul `true` est équivalent, rien n'est après `undefined`.
    apresLExamen: examen !== undefined && changes.some((un) => un.apres > examen),
    ouvertes: changes.filter(
      (un) => un.quoi === 'etape' && un.avant > aujourdhui && un.apres <= aujourdhui,
    ).length,
  };
}
