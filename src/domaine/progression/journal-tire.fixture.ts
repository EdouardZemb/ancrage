/*
 * Les journaux tirés du test d'égalité de la copie tenue (M11-D6, M11-C6) : deux appareils, des
 * réponses datées d'avant, des doublons, des pré-tests et un examen, d'un hasard à graine. Écrits
 * à la main (invariant 7), sans aucun texte de cours. Exclu de la construction, comme tout
 * `*.fixture.ts`.
 */
import {
  examenRemisDeTest,
  pretestDeTest,
  reponseDeTest,
  reponseHauteDeTest,
} from '../evenements.fixture.js';
import { entier, type Hasard, hasardDeterministe, melanger } from '../hasard.js';
import type { Evenement } from '../journal/evenement.js';
import { horodatage } from '../journal/temps.js';
import { NIVEAUX_HAUTS, type NiveauHaut } from '../niveaux.js';

/** Les unités des journaux tirés : six cartes et leurs sens inverses. `t6`, hors de la liste, n'est répondue que par le cas (v). */
export const UNITES_TIREES: readonly string[] = Array.from({ length: 6 }, (_, rang) => [
  `t${rang}`,
  `t${rang}:inverse`,
]).flat();

const CHAPITRE_TIRE = 'ch';
const CARTES_DU_CHAPITRE = new Set(['t0', 't2', 't4']);

/** Le chapitre d'une unité tirée : `ch` pour t0, t2 et t4 (et leurs inverses), aucun sinon (`t6` compris). */
export function chapitreTire(unite: string): string | undefined {
  return CARTES_DU_CHAPITRE.has(unite.split(':')[0]) ? CHAPITRE_TIRE : undefined;
}

const APPAREIL_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const APPAREIL_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const DECALAGE_A = 60;
const DECALAGE_B = -300;

const DEBUT = Date.parse('2026-03-02T00:00:00.000Z');
const MINUTES = 10 * 24 * 60;
const MS_PAR_MINUTE = 60_000;
const REPONSES_TIREES = 30;
const PRETESTS = new Set([5, 11, 17, 23, 29]);
/** Une réponse tirée sur trois est à un niveau haut, sur une unité du chapitre ou non (ADR-0020). */
const PERIODE_DES_HAUTES = 3;

/** Les niveaux hauts des unités tirées : trois pour `t0` et `t1`, deux pour `t2`, aucun pour les autres. */
export function cransTires(unite: string): readonly NiveauHaut[] {
  if (unite === 't0' || unite === 't1') return NIVEAUX_HAUTS;
  return unite === 't2' ? ['discerner', 'transferer'] : [];
}

/** Une réponse (ou un examen) avant que son `id` soit tiré. */
interface Brouillon {
  appareil: 'A' | 'B';
  unite: string;
  instant: number;
  juste: boolean;
  pretest?: boolean;
  niveau?: NiveauHaut | undefined;
  examen?: boolean;
}

const instantTire = (hasard: Hasard): number => DEBUT + entier(MINUTES, hasard) * MS_PAR_MINUTE;
const uniteTiree = (hasard: Hasard): string => UNITES_TIREES[entier(UNITES_TIREES.length, hasard)];
const lire = (appareil: 'A' | 'B', instant: number): string =>
  horodatage(instant, appareil === 'A' ? DECALAGE_A : DECALAGE_B);

/** Les brouillons de A (les cinq d'un examen restent groupés), puis ceux de B, dans leur ordre de tirage. */
function brouillonsTires(hasard: Hasard): {
  a: Brouillon[][];
  b: Brouillon[];
  tardifs: Brouillon[];
} {
  const a: Brouillon[][] = [];
  const b: Brouillon[] = [];
  const instants: number[] = [];
  for (let rang = 0; rang < REPONSES_TIREES; rang++) {
    const appareil = hasard() < 0.6 ? 'A' : 'B';
    const brouillon: Brouillon = {
      appareil,
      unite: uniteTiree(hasard),
      instant: instantTire(hasard),
      juste: hasard() < 0.7,
      pretest: PRETESTS.has(rang),
      niveau:
        rang % PERIODE_DES_HAUTES === 0
          ? NIVEAUX_HAUTS[(rang / PERIODE_DES_HAUTES) % NIVEAUX_HAUTS.length]
          : undefined,
    };
    instants.push(brouillon.instant);
    if (appareil === 'A') a.push([brouillon]);
    else b.push(brouillon);
  }
  // (i) le jour qui recule : le 6 mars chez A, puis le 5 mars chez B, à la même unité.
  const uniteDuRecul = uniteTiree(hasard);
  a.push([
    {
      appareil: 'A',
      unite: uniteDuRecul,
      instant: Date.parse('2026-03-05T23:30:00.000Z'),
      juste: true,
    },
  ]);
  b.push({
    appareil: 'B',
    unite: uniteDuRecul,
    instant: Date.parse('2026-03-06T00:30:00.000Z'),
    juste: false,
  });
  // (iii) le même instant, deux appareils, deux unités tirées.
  const instantCommun = instants[entier(instants.length, hasard)];
  a.push([{ appareil: 'A', unite: uniteTiree(hasard), instant: instantCommun, juste: true }]);
  b.push({ appareil: 'B', unite: uniteTiree(hasard), instant: instantCommun, juste: false });
  // (iv) un examen remis par A : quatre réponses à quatre unités distinctes, puis l'examen.
  const debutExamen = instantTire(hasard);
  const quatre = melanger(UNITES_TIREES, hasard).slice(0, 4);
  a.push([
    ...quatre.map((unite, rang) => ({
      appareil: 'A' as const,
      unite,
      instant: debutExamen + rang,
      juste: hasard() < 0.7,
    })),
    { appareil: 'A', unite: 'exam0001', instant: debutExamen + 4, juste: true, examen: true },
  ]);
  // (ii) et (v) : des réponses de B datées d'avant, qui n'arrivent qu'au dernier lot.
  const tardifs: Brouillon[] = [
    {
      appareil: 'B',
      unite: uniteDuRecul,
      instant: Date.parse('2026-03-01T12:00:00.000Z'),
      juste: true,
    },
    { appareil: 'B', unite: 't6', instant: Date.parse('2026-03-01T06:00:00.000Z'), juste: false },
  ];
  return { a, b, tardifs };
}

/** Un journal tiré par `hasardDeterministe(graine)`, en lots dans l'ordre d'arrivée (M11-C6). */
export function journalTire(graine: number): Evenement[][] {
  const hasard = hasardDeterministe(graine);
  const { a, b, tardifs } = brouillonsTires(hasard);
  const tous = [...a.flat(), ...b, ...tardifs];
  const numeros = melanger(
    Array.from({ length: tous.length }, (_, rang) => rang + 1),
    hasard,
  );
  const evenementDe = new Map<Brouillon, Evenement>();
  for (const [rang, brouillon] of tous.entries()) {
    const n = numeros[rang];
    const reponduA = lire(brouillon.appareil, brouillon.instant);
    const base = brouillon.examen
      ? examenRemisDeTest('cm5r8t23', n, reponduA)
      : brouillon.pretest
        ? pretestDeTest(n, brouillon.unite, brouillon.juste, reponduA)
        : brouillon.niveau !== undefined
          ? reponseHauteDeTest(n, brouillon.unite, brouillon.niveau, brouillon.juste, reponduA)
          : reponseDeTest(n, brouillon.unite, brouillon.juste, reponduA);
    evenementDe.set(brouillon, {
      ...base,
      appareil: brouillon.appareil === 'A' ? APPAREIL_A : APPAREIL_B,
    });
  }
  const lotsDeA = [...a]
    .sort((x, y) => x[0].instant - y[0].instant)
    .map((groupe) => groupe.map((brouillon) => evenementDe.get(brouillon) as Evenement));

  // Chaque événement de B tire son rang, de 0 à 8 événements d'A (l'examen en compte cinq), et
  // arrive après le premier lot d'A qui les a atteints, au dernier lot au plus tard ; ceux d'un
  // même moment font une synchronisation, qui renvoie aussi des copies d'événements déjà arrivés.
  const dernier = lotsDeA.length;
  const momentsDeB = new Map<number, Evenement[]>();
  for (const brouillon of b) {
    const rang = entier(9, hasard);
    let moment = 0;
    let vus = 0;
    while (vus < rang && moment < dernier) vus += lotsDeA[moment++].length;
    momentsDeB.set(moment, [
      ...(momentsDeB.get(moment) ?? []),
      evenementDe.get(brouillon) as Evenement,
    ]);
  }
  momentsDeB.set(dernier, [
    ...(momentsDeB.get(dernier) ?? []),
    ...tardifs.map((brouillon) => evenementDe.get(brouillon) as Evenement),
  ]);

  const lots: Evenement[][] = [];
  const arrives: Evenement[] = [];
  const poser = (lot: Evenement[], copies: number): void => {
    const rendus = Array.from({ length: arrives.length === 0 ? 0 : copies }, () => ({
      ...arrives[entier(arrives.length, hasard)],
    }));
    lots.push([...lot, ...rendus]);
    arrives.push(...lot);
  };
  const deB = (depuis: number, copies: number): void => {
    const lot = momentsDeB.get(depuis);
    if (lot !== undefined) poser(lot, copies);
  };
  deB(0, 1 + entier(2, hasard));
  for (const [rang, lot] of lotsDeA.entries()) {
    poser(lot, 0);
    deB(rang + 1, rang + 1 === dernier ? 2 : 1 + entier(2, hasard));
  }
  return lots;
}
