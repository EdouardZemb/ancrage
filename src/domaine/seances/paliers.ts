import type { Palier, Planning } from '../contenu/modele.js';
import type { Coche, Evenement } from '../journal/evenement.js';
import type { EtapeDuSemestre } from './semestre.js';

/*
 * Les paliers d'un programme (M26-D11, M26-D14) : leurs étapes, leur avancement, ce qui les valide.
 * Tout se dérive du manifeste, du journal et du jour, que le domaine reçoit.
 */

/** Les objectifs cochés : pour chacun, sa dernière coche vaut. `coches` est dans l'ordre du journal. */
export function objectifsAtteints(coches: readonly Coche[]): ReadonlySet<string> {
  const atteints = new Set<string>();
  for (const { unite, resultat } of coches) {
    if (resultat.atteint) atteints.add(unite);
    else atteints.delete(unite);
  }
  return atteints;
}

/** Un examen a atteint la barre de son palier, en part de ses questions. */
export function atteintLaBarre(
  { points, questions }: { points: number; questions: number },
  barre: number,
): boolean {
  return points / questions >= barre;
}

/**
 * Les paliers dont un passage a atteint la barre (M26-D14). Un passage moins bon, avant ou après, ne
 * retire rien ; un examen libre ne nomme pas de palier, et n'en valide aucun.
 */
export function paliersValides(
  planning: Planning,
  evenements: readonly Evenement[],
): ReadonlySet<string> {
  const valide = (id: string, barre: number): boolean =>
    evenements.some(
      (evenement) =>
        // Stryker disable next-line ConditionalExpression: seul `true` est équivalent, une réponse n'a pas de palier.
        evenement.type === 'examen' &&
        evenement.resultat.palier === id &&
        atteintLaBarre(evenement.resultat, barre),
    );
  return new Set(
    planning.paliers?.flatMap(({ id, examen }) =>
      examen !== undefined && valide(id, examen.barre) ? [id] : [],
    ),
  );
}

export interface PalierDuProgramme {
  palier: Palier;
  /** Ses étapes, chacune avec son rang dans tout le programme, à partir de 1. */
  etapes: { etape: EtapeDuSemestre; rang: number }[];
  /** Le nombre de ses étapes ouvertes. */
  ouvertes: number;
  /** Ses objectifs, et combien sont cochés. */
  objectifs: number;
  atteints: number;
  /**
   * Celui que l'écran ouvre : le palier de l'étape en cours ; sans elle, le premier qui a un examen
   * non validé, sinon le dernier.
   */
  courant: boolean;
}

/** Les paliers du programme, dans l'ordre ; aucun si le planning n'en déclare pas. */
export function paliersDuProgramme(
  planning: Planning,
  etapes: readonly EtapeDuSemestre[],
  atteints: ReadonlySet<string>,
  valides: ReadonlySet<string>,
  aujourdhui: string,
): PalierDuProgramme[] {
  const { paliers = [] } = planning;
  const courant =
    etapes.find(({ enCours }) => enCours)?.etape.palier ??
    paliers.find(({ id, examen }) => examen !== undefined && !valides.has(id))?.id ??
    paliers.at(-1)?.id;
  return paliers.map((palier) => {
    const siennes = etapes.flatMap((etape, place) =>
      etape.etape.palier === palier.id ? [{ etape, rang: place + 1 }] : [],
    );
    const objectifs = siennes.flatMap(({ etape }) => etape.etape.objectifs ?? []);
    return {
      palier,
      etapes: siennes,
      ouvertes: siennes.filter(({ etape }) => etape.ouverture <= aujourdhui).length,
      objectifs: objectifs.length,
      atteints: objectifs.filter(({ id }) => atteints.has(id)).length,
      courant: palier.id === courant,
    };
  });
}
