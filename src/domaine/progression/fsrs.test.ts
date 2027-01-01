import { dateChrono, defineScheduler, Rating } from 'ts-fsrs';
import {
  schedulerDesiredRetentionMiddleware,
  schedulerScheduledDaysMiddleware,
} from 'ts-fsrs/middlewares';
import { FSRS6_DEFAULT_WEIGHTS, FSRS6Model } from 'ts-fsrs/models/fsrs-6';
import { expect, it, vi } from 'vitest';
import {
  examenRemisDeTest,
  pretestDeTest,
  reponseDeTest,
  reponseHauteDeTest,
  serieDeTest,
} from '../evenements.fixture.js';
import { hasardDeterministe } from '../hasard.js';
import type { Evenement } from '../journal/evenement.js';
import { ajouterJours } from '../journal/temps.js';
import { NIVEAUX_HAUTS, type NiveauHaut } from '../niveaux.js';
import { type EtatUnite, etatDe } from './etat.js';
import {
  boiteDeStabilite,
  type CarteFsrs,
  etatsFsrs,
  intervalleAvantExamen,
  type MemoireFsrs,
  memoiresFsrs,
  modeleFsrs,
  reviserFsrs,
  revuesDuJournal,
} from './fsrs.js';
import type { Cran } from './niveaux.js';

/*
 * NE PAS METTRE DE `describe` DANS CE FICHIER : voir le commentaire de `../acces.test.ts` (Stryker
 * ne retrouve pas un test placé dans une suite).
 *
 * Données factices, écrites à la main (invariant 7).
 */

const J0 = '2026-03-02';

/** L'écart en jours entre deux jours `AAAA-MM-JJ`. */
function ecart(de: string, a: string): number {
  return (Date.parse(`${a}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) / 86_400_000;
}

/** Une réponse donnée à midi, heure locale, le `jour` dit. */
function repAMidi(n: number, unite: string, juste: boolean, jour: string): Evenement {
  return reponseDeTest(n, unite, juste, `${jour}T12:00:00.000+01:00`);
}

/** Des justes, chacune le jour d'échéance que rend la précédente : les jours de réponse et les intervalles. */
function justesALEcheance(
  unite: string,
  combien: number,
  retention = 0.9,
): { journal: Evenement[]; jours: string[]; intervalles: number[] } {
  const journal: Evenement[] = [];
  const jours: string[] = [];
  const intervalles: number[] = [];
  let jour = J0;
  for (let i = 0; i < combien; i++) {
    journal.push(repAMidi(i + 1, unite, true, jour));
    jours.push(jour);
    const echeance = etatsFsrs(journal, { retention: retention }).get(unite)?.echeance ?? '';
    intervalles.push(ecart(jour, echeance));
    jour = echeance;
  }
  return { journal, jours, intervalles };
}

it('une unité sans réponse est absente', () => {
  expect(etatsFsrs([], { retention: 0.9 }).size).toBe(0);
});

it('une première réponse juste', () => {
  const etat = etatsFsrs([repAMidi(1, 'u1', true, J0)], { retention: 0.9 }).get('u1');
  expect(etat?.boite).toBeGreaterThanOrEqual(1);
  expect(etat?.justes).toBe(1);
  expect(etat?.fausses).toBe(0);
  expect((etat?.echeance ?? '') > J0).toBe(true);
});

it("une faute rend l'unité due le jour même", () => {
  const jour = ajouterJours(J0, 3);
  const etat = etatsFsrs([repAMidi(1, 'u1', true, J0), repAMidi(2, 'u1', false, jour)], {
    retention: 0.9,
  }).get('u1');
  expect(etat).toEqual({ boite: 1, echeance: jour, justes: 1, fausses: 1 });
});

it("les justes espacées allongent l'intervalle", () => {
  const { intervalles } = justesALEcheance('u1', 4);
  for (let i = 1; i < intervalles.length; i++) {
    expect(intervalles[i]).toBeGreaterThan(intervalles[i - 1] ?? Number.POSITIVE_INFINITY);
  }
});

it("l'intervalle dépasse le plafond de Leitner", () => {
  const { intervalles } = justesALEcheance('u1', 4);
  expect(intervalles[3]).toBeGreaterThan(16);
});

it("l'ordre d'arrivée ne compte pas", () => {
  const journal = [
    repAMidi(1, 'u1', true, '2026-03-02'),
    repAMidi(2, 'u2', true, '2026-03-02'),
    repAMidi(3, 'u1', true, '2026-03-04'),
    repAMidi(4, 'u2', false, '2026-03-05'),
    repAMidi(5, 'u1', false, '2026-03-09'),
    repAMidi(6, 'u2', true, '2026-03-10'),
  ];
  const melange = [journal[3], journal[0], journal[5], journal[2], journal[4], journal[1]].filter(
    (e): e is Evenement => e !== undefined,
  );
  const endroit = etatsFsrs(journal, { retention: 0.9 });
  expect(endroit.size).toBe(2);
  expect(etatsFsrs([...journal].reverse(), { retention: 0.9 })).toEqual(endroit);
  expect(etatsFsrs(melange, { retention: 0.9 })).toEqual(endroit);
});

it("au même instant, l'ordre d'arrivée ne compte pas : l'`id` départage", () => {
  // Juste puis fausse, ou l'inverse, au même instant : le résultat dépend de l'ordre rejoué.
  const premiere = repAMidi(1, 'u1', true, '2026-03-02');
  const juste = repAMidi(2, 'u1', true, '2026-03-09');
  const fausse = repAMidi(3, 'u1', false, '2026-03-09');
  const endroit = etatsFsrs([premiere, juste, fausse], { retention: 0.9 });
  expect(etatsFsrs([premiere, fausse, juste], { retention: 0.9 })).toEqual(endroit);
  // Les deux `id` échangés, le départage s'inverse, et l'état avec lui.
  const inverses = [premiere, { ...juste, id: fausse.id }, { ...fausse, id: juste.id }];
  expect(etatsFsrs(inverses, { retention: 0.9 })).not.toEqual(endroit);
});

it("un doublon ne compte qu'une fois", () => {
  const premiere = repAMidi(1, 'u1', true, J0);
  const seconde = repAMidi(2, 'u1', true, ajouterJours(J0, 2));
  expect(etatsFsrs([premiere, seconde, seconde], { retention: 0.9 })).toEqual(
    etatsFsrs([premiere, seconde], { retention: 0.9 }),
  );
  expect(etatsFsrs([premiere, premiere], { retention: 0.9 }).get('u1')?.justes).toBe(1);
});

it("un examen n'y entre pas", () => {
  const journal = [repAMidi(1, 'u1', true, J0), repAMidi(2, 'u1', false, ajouterJours(J0, 1))];
  const avecExamen = [
    ...journal,
    examenRemisDeTest('cm5r8t23', 3, `${ajouterJours(J0, 2)}T10:00:00.000+01:00`),
  ];
  expect(etatsFsrs(avecExamen, { retention: 0.9 })).toEqual(etatsFsrs(journal, { retention: 0.9 }));
  expect(etatsFsrs(avecExamen, { retention: 0.9 }).has('exam0001')).toBe(false);
});

it("l'unité inverse est une autre unité", () => {
  const etats = etatsFsrs([repAMidi(1, 'u1', true, J0), repAMidi(2, 'u1:inverse', false, J0)], {
    retention: 0.9,
  });
  expect(etats.get('u1')).toMatchObject({ justes: 1, fausses: 0 });
  expect(etats.get('u1:inverse')).toEqual({ boite: 1, echeance: J0, justes: 0, fausses: 1 });
});

it('beaucoup de réponses le même jour', () => {
  const journal = [
    repAMidi(1, 'u1', false, J0),
    ...[2, 3, 4, 5, 6].map((n) => repAMidi(n, 'u1', true, J0)),
  ];
  const etat = etatsFsrs(journal, { retention: 0.9 }).get('u1');
  expect(etat?.boite).toBeGreaterThanOrEqual(1);
  expect(etat?.boite).toBeLessThanOrEqual(5);
  expect(etat?.echeance).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect((etat?.echeance ?? '') >= J0).toBe(true);
  const fautif = etatsFsrs([...journal, repAMidi(7, 'u1', false, J0)], { retention: 0.9 }).get(
    'u1',
  );
  expect(fautif?.echeance).toBe(J0);
});

it('23 h 59 puis 0 h 01', () => {
  const tard = etatsFsrs(
    [
      reponseDeTest(1, 'u1', true, '2026-03-02T23:59:00+01:00'),
      reponseDeTest(2, 'u1', true, '2026-03-03T00:01:00+01:00'),
    ],
    { retention: 0.9 },
  );
  const midi = etatsFsrs(
    [repAMidi(1, 'u1', true, '2026-03-02'), repAMidi(2, 'u1', true, '2026-03-03')],
    { retention: 0.9 },
  );
  expect(tard).toEqual(midi);
});

it('une rétention plus haute rapproche l’échéance', () => {
  const unJuste = [repAMidi(1, 'u1', true, J0)];
  const haute = etatsFsrs(unJuste, { retention: 0.95 }).get('u1')?.echeance ?? '';
  const basse = etatsFsrs(unJuste, { retention: 0.8 }).get('u1')?.echeance ?? '';
  expect(haute <= basse).toBe(true);
  const quatreHaute = justesALEcheance('u1', 4, 0.95);
  const quatreBasse = justesALEcheance('u1', 4, 0.8);
  const derniere = (r: { journal: Evenement[] }, retention: number): string =>
    etatsFsrs(r.journal, { retention: retention }).get('u1')?.echeance ?? '';
  expect(derniere(quatreHaute, 0.95) < derniere(quatreBasse, 0.8)).toBe(true);
});

it('le calcul est fixé', () => {
  const journal = [
    repAMidi(1, 'u1', true, '2026-03-02'),
    repAMidi(2, 'u1', true, '2026-03-04'),
    repAMidi(3, 'u1', false, '2026-03-11'),
    repAMidi(4, 'u1', true, '2026-03-11'),
    repAMidi(5, 'u1', true, '2026-03-13'),
  ];
  expect(etatsFsrs(journal, { retention: 0.9 }).get('u1')).toEqual({
    boite: 3,
    echeance: '2026-03-18',
    justes: 4,
    fausses: 1,
  });
});

it('boiteDeStabilite', () => {
  const attendu: [number, number][] = [
    [0.5, 1],
    [1.99, 1],
    [2, 2],
    [3.99, 2],
    [4, 3],
    [7.99, 3],
    [8, 4],
    [20.99, 4],
    [21, 5],
    [400, 5],
  ];
  for (const [stabilite, boite] of attendu) {
    expect(boiteDeStabilite(stabilite), String(stabilite)).toBe(boite);
  }
});

it('une faute puis une juste le même jour : le calcul est fixé', () => {
  const journal = [
    repAMidi(1, 'u1', true, '2026-03-02'),
    repAMidi(2, 'u1', false, '2026-03-04'),
    repAMidi(3, 'u1', true, '2026-03-04'),
    repAMidi(4, 'u1', true, '2026-03-05'),
    repAMidi(5, 'u1', true, '2026-03-07'),
    repAMidi(6, 'u1', true, '2026-03-11'),
  ];
  expect(etatsFsrs(journal, { retention: 0.9 }).get('u1')).toEqual({
    boite: 4,
    echeance: '2026-03-23',
    justes: 5,
    fausses: 1,
  });
});

it('deux fautes puis une juste le même jour : le calcul est fixé', () => {
  const journal = [
    repAMidi(1, 'u1', true, '2026-03-02'),
    repAMidi(2, 'u1', false, '2026-03-05'),
    repAMidi(3, 'u1', false, '2026-03-05'),
    repAMidi(4, 'u1', true, '2026-03-05'),
    repAMidi(5, 'u1', true, '2026-03-06'),
    repAMidi(6, 'u1', true, '2026-03-08'),
  ];
  expect(etatsFsrs(journal, { retention: 0.9 }).get('u1')).toEqual({
    boite: 2,
    echeance: '2026-03-10',
    justes: 4,
    fausses: 2,
  });
});

it("un jour local qui recule est ramené au dernier jour de l'unité", () => {
  // La seconde réponse est plus tardive en instant, mais son jour local est la veille.
  const avant = '2026-03-03T00:30:00.000+01:00';
  const apres = '2026-03-02T23:45:00.000-01:00';
  const reculee = etatsFsrs(
    [reponseDeTest(1, 'u1', true, avant), reponseDeTest(2, 'u1', true, apres)],
    { retention: 0.9 },
  );
  const memeJour = etatsFsrs(
    [
      reponseDeTest(1, 'u1', true, '2026-03-03T12:00:00.000+01:00'),
      reponseDeTest(2, 'u1', true, '2026-03-03T13:00:00.000+01:00'),
    ],
    { retention: 0.9 },
  );
  expect(reculee).toEqual(memeJour);
});

it('une faute dont le jour local recule est due le jour corrigé, pas la veille', () => {
  const etat = etatsFsrs(
    [
      reponseDeTest(1, 'u1', true, '2026-03-03T00:30:00.000+01:00'),
      reponseDeTest(2, 'u1', false, '2026-03-02T23:45:00.000-01:00'),
    ],
    { retention: 0.9 },
  ).get('u1');
  expect(etat?.echeance).toBe('2026-03-03');
  expect(etat?.fausses).toBe(1);
});

/** Quatre justes à l'échéance : le dernier jour de réponse, et l'intervalle de FSRS qui le suit. */
function quatreJustes(): { journal: Evenement[]; dernierJour: string; intervalle: number } {
  const { journal, jours, intervalles } = justesALEcheance('u1', 4);
  return {
    journal,
    dernierJour: jours[3] ?? J0,
    intervalle: intervalles[3] ?? 0,
  };
}

/** L'échéance de `u1` quand l'examen tombe `avant` jours après la dernière réponse. */
function echeanceAvecExamen(avant: number): string | null | undefined {
  const { journal, dernierJour } = quatreJustes();
  return etatsFsrs(journal, { retention: 0.9, examen: ajouterJours(dernierJour, avant) }).get('u1')
    ?.echeance;
}

/** Les identifiants de `combien` unités, de la forme de ceux du contenu. */
const unites = (combien: number): string[] =>
  Array.from({ length: combien }, (_, n) => `${(n * 7919 + 46656).toString(36)}cm5r8.direct`);

/** Une réussite prévue le jour de l'examen qui demande la dernière révision (M25-D9). */
const FRAGILE = () => 0.9;

it("avant l'examen : un intervalle qui s'arrête la veille au plus tard ne change pas", () => {
  for (const intervalle of [1, 10, 28, 29]) {
    expect(intervalleAvantExamen('u1', J0, intervalle, ajouterJours(J0, 30), FRAGILE)).toBe(
      intervalle,
    );
  }
  const { dernierJour, intervalle } = quatreJustes();
  expect(intervalle).toBeGreaterThan(22);
  expect(echeanceAvecExamen(intervalle + 1)).toBe(ajouterJours(dernierJour, intervalle));
  expect(echeanceAvecExamen(2 * intervalle)).toBe(ajouterJours(dernierJour, intervalle));
});

it("avant l'examen : une échéance qui tomberait ce jour-là ou après revient dans les 21 derniers jours", () => {
  // Les deux bords de la règle : le jour même de l'examen, et bien après.
  for (const intervalle of [30, 31, 400]) {
    const places = unites(500).map((unite) =>
      intervalleAvantExamen(unite, J0, intervalle, ajouterJours(J0, 30), FRAGILE),
    );
    // De 21 jours avant à la veille, bornes comprises, et rien au-delà.
    expect([...new Set(places)].sort((a, b) => a - b)).toEqual(
      Array.from({ length: 21 }, (_, n) => 9 + n),
    );
  }
});

it("avant l'examen : à 22 jours, la dernière révision tombe dès le lendemain au plus tôt", () => {
  const places = unites(500).map((unite) =>
    intervalleAvantExamen(unite, J0, 60, ajouterJours(J0, 22), FRAGILE),
  );
  expect(Math.min(...places)).toBe(1);
  expect(Math.max(...places)).toBe(21);
});

it("dans les 21 derniers jours, le jour de l'examen et après : l'intervalle est celui de FSRS", () => {
  for (const avant of [21, 20, 2, 1, 0, -1, -200]) {
    expect(intervalleAvantExamen('u1', J0, 60, ajouterJours(J0, avant), FRAGILE)).toBe(60);
  }
  expect(intervalleAvantExamen('u1', J0, 60, undefined, FRAGILE)).toBe(60);
  const { dernierJour, intervalle } = quatreJustes();
  expect(echeanceAvecExamen(21)).toBe(ajouterJours(dernierJour, intervalle));
  expect(echeanceAvecExamen(-1)).toBe(ajouterJours(dernierJour, intervalle));
});

it("avant l'examen : une carte qui sera sue ce jour-là garde son intervalle", () => {
  const examen = ajouterJours(J0, 30);
  const avec = (prevue: number) => intervalleAvantExamen('u1', J0, 60, examen, () => prevue);
  expect(avec(1)).toBe(60);
  expect(avec(0.95)).toBe(60);
  expect(avec(0.9499)).toBeLessThan(30);
  // La réussite se prévoit au jour de l'examen, et seulement pour qui reviendrait trop tard.
  const prevue = vi.fn(FRAGILE);
  intervalleAvantExamen('u1', J0, 60, examen, prevue);
  expect(prevue.mock.calls).toEqual([[30]]);
  prevue.mockClear();
  intervalleAvantExamen('u1', J0, 29, examen, prevue);
  intervalleAvantExamen('u1', J0, 60, ajouterJours(J0, 21), prevue);
  expect(prevue).not.toHaveBeenCalled();
});

/**
 * La réussite prévue à `jours` jours de la réponse, par la formule de FSRS-6, sans la bibliothèque :
 * R(t) = (1 + f × t / S) ^ -d, où d est le dernier poids, `oubli`, et f donne R(S) = 0,9.
 */
function reussitePrevue(jours: number, stabilite: number, oubli: number): number {
  const facteur = 0.9 ** (-1 / oubli) - 1;
  return (1 + (facteur * jours) / stabilite) ** -oubli;
}

/**
 * Les jours, de 22 à l'intervalle de FSRS, où l'examen laisse à `u1` son intervalle après quatre
 * justes, et ceux où il avance sa dernière révision, chacun d'accord avec `reussitePrevue`.
 */
function partDesExamens(reglages: { retention: number; parametres?: number[] }) {
  const journal = quatreJustes().journal;
  const { stabilite, jour } = memoiresFsrs(journal, reglages).get('u1') as MemoireFsrs;
  const sans = etatsFsrs(journal, reglages).get('u1')?.echeance ?? '';
  const oubli = (reglages.parametres ?? FSRS6_DEFAULT_WEIGHTS)[20];
  const garde: number[] = [];
  const avance: number[] = [];
  for (let avant = 22; avant <= ecart(jour, sans); avant++) {
    const examen = ajouterJours(jour, avant);
    const echeance = etatsFsrs(journal, { ...reglages, examen }).get('u1')?.echeance;
    (echeance === sans ? garde : avance).push(avant);
    const sue = reussitePrevue(avant, stabilite, oubli) >= 0.95;
    expect([avant, echeance === sans]).toEqual([avant, sue]);
  }
  return { garde, avance };
}

it("avant l'examen : le seuil lit la stabilité et les poids du cours", () => {
  const defaut = partDesExamens({ retention: 0.9 });
  expect(defaut.garde.length).toBeGreaterThan(0);
  expect(defaut.avance.length).toBeGreaterThan(0);
  // Un oubli plus rapide : le seuil tombe un autre jour.
  const parametres = [...FSRS6_DEFAULT_WEIGHTS];
  parametres[20] = 0.6;
  const rapide = partDesExamens({ retention: 0.9, parametres });
  expect(rapide.garde.length).toBeGreaterThan(0);
  expect(rapide.avance[0]).not.toBe(defaut.avance[0]);
  // À 95 % de rétention visée, une échéance d'après l'examen est déjà au-dessus du seuil : l'arrondi
  // des intervalles en laisse au plus le dernier jour.
  expect(partDesExamens({ retention: 0.95 }).avance.length).toBeLessThanOrEqual(1);
  const visee = partDesExamens({ retention: 0.97 });
  expect(visee.garde.length).toBeGreaterThan(0);
  expect(visee.avance).toEqual([]);
});

it('les dernières révisions se répartissent : aucun jour ne reçoit le double de la moyenne', () => {
  const combien = 2100;
  const parJour = new Map<number, number>();
  for (const unite of unites(combien)) {
    const place = intervalleAvantExamen(unite, J0, 400, ajouterJours(J0, 100), FRAGILE);
    parJour.set(place, (parJour.get(place) ?? 0) + 1);
  }
  const moyenne = combien / 21;
  expect(parJour.size).toBe(21);
  expect(Math.max(...parJour.values())).toBeLessThan(1.5 * moyenne);
  expect(Math.min(...parJour.values())).toBeGreaterThan(0.5 * moyenne);
});

it("le jour de la dernière révision ne dépend que de l'unité et de l'examen", () => {
  const examen = ajouterJours(J0, 200);
  for (const unite of unites(20)) {
    const jourPlace = (jour: string, intervalle: number) =>
      ajouterJours(jour, intervalleAvantExamen(unite, jour, intervalle, examen, FRAGILE));
    expect(jourPlace(ajouterJours(J0, 40), 300)).toBe(jourPlace(J0, 200));
  }
  // Écrit en dur : un autre calcul changerait les échéances de tous les appareils.
  expect(
    ['u1', 'u2', 'cm5r8t23.direct', 'cm5r8t23.inverse'].map((unite) =>
      intervalleAvantExamen(unite, J0, 300, examen, FRAGILE),
    ),
  ).toEqual([194, 185, 187, 180]);
});

it('aucun mur la veille : des cartes toujours sues ne reviennent pas toutes les derniers jours', () => {
  const examen = ajouterJours(J0, 150);
  const parJour = new Map<string, number>();
  const passagesALaFin = new Map<string, number>();
  const sures: number[] = [];
  const modele = modeleFsrs({ retention: 0.9 });
  const ids = unites(210);
  ids.forEach((unite, n) => {
    let carte: CarteFsrs | undefined;
    let jour = ajouterJours(J0, n % 70);
    while (jour < examen) {
      parJour.set(jour, (parJour.get(jour) ?? 0) + 1);
      if (jour >= ajouterJours(examen, -21)) {
        passagesALaFin.set(unite, (passagesALaFin.get(unite) ?? 0) + 1);
      }
      const revue = reviserFsrs(modele, unite, carte, jour, true, examen);
      carte = revue.carte;
      const derniere = jour;
      jour = ajouterJours(jour, revue.intervalle);
      // Celle qui n'y repasse pas sera sue à 95 % au moins (M25-D9).
      if (jour >= examen && !passagesALaFin.has(unite)) {
        sures.push(modele.forgettingCurve(revue.carte, ecart(derniere, examen)));
      }
    }
  });
  // Chaque autre carte repasse dans les trois dernières semaines, et une seule fois presque toujours.
  expect(passagesALaFin.size + sures.length).toBe(210);
  expect(sures.length).toBeGreaterThan(0);
  expect(Math.min(...sures)).toBeGreaterThanOrEqual(0.95);
  const passages = [...passagesALaFin.values()].reduce((a, b) => a + b, 0);
  expect(passages).toBeLessThan(1.2 * passagesALaFin.size);
  // Avec un plafond à la moitié des jours restants, les 210 seraient dues la veille.
  for (let avant = 1; avant <= 21; avant++) {
    expect(parJour.get(ajouterJours(examen, -avant)) ?? 0).toBeLessThan(30);
  }
});

it("la place d'avant l'examen ne touche que l'échéance, pas la stabilité", () => {
  const { journal, dernierJour, intervalle } = quatreJustes();
  // L'examen le jour de l'échéance : FSRS y prévoit la rétention visée, sous le seuil.
  const examen = ajouterJours(dernierJour, intervalle);
  const avec = etatsFsrs(journal, { retention: 0.9, examen }).get('u1');
  const sans = etatsFsrs(journal, { retention: 0.9 }).get('u1');
  expect(avec?.echeance).toBe(
    ajouterJours(
      dernierJour,
      intervalleAvantExamen('u1', dernierJour, intervalle, examen, FRAGILE),
    ),
  );
  expect(avec?.echeance).not.toBe(sans?.echeance);
  // La boîte se dérive de la stabilité, que la place ne touche pas.
  expect(avec?.boite).toBe(sans?.boite);
  expect(avec?.justes).toBe(sans?.justes);
});

it("une faute reste due le jour même, avant l'examen aussi", () => {
  const { journal, dernierJour } = quatreJustes();
  const faute = [...journal, repAMidi(5, 'u1', false, dernierJour)];
  const examen = ajouterJours(dernierJour, 22);
  expect(etatsFsrs(faute, { retention: 0.9, examen }).get('u1')?.echeance).toBe(dernierJour);
});

it('la place part du jour que le rejeu retient : un jour local qui recule est ramené', () => {
  // Trois justes : à 22 jours de l'examen, la réussite prévue est encore sous le seuil de 95 %.
  const { journal, jours } = justesALEcheance('u1', 3);
  const dernierJour = jours[2] ?? J0;
  // Plus tardive en instant, mais son jour local est la veille : le rejeu la compte au dernier jour.
  const recule = reponseDeTest(
    5,
    'u1',
    true,
    `${ajouterJours(dernierJour, -1)}T23:59:00.000-12:00`,
  );
  const reglages = { retention: 0.9, examen: ajouterJours(dernierJour, 21) };
  const etat = etatsFsrs([...journal, recule], reglages).get('u1');
  const { stabilite } = memoiresFsrs([...journal, recule], reglages).get('u1') as MemoireFsrs;
  expect(reussitePrevue(22, stabilite, FSRS6_DEFAULT_WEIGHTS[20])).toBeLessThan(0.95);
  // 21 jours restent depuis le jour retenu : rien ne se place (22 depuis la veille placerait).
  expect(etat?.echeance).toBe(
    etatsFsrs([...journal, recule], { retention: 0.9 }).get('u1')?.echeance,
  );
});

it('les poids par défaut sont ceux que l’on obtient sans rien dire', () => {
  const { journal } = quatreJustes();
  expect(etatsFsrs(journal, { retention: 0.9, parametres: [...FSRS6_DEFAULT_WEIGHTS] })).toEqual(
    etatsFsrs(journal, { retention: 0.9 }),
  );
});

it('des poids donnés changent les échéances', () => {
  const { journal } = quatreJustes();
  // Une première stabilité de « Good » bien plus longue (w[2]) allonge chaque intervalle.
  const poids = [...FSRS6_DEFAULT_WEIGHTS];
  poids[2] = 12;
  const par_defaut = etatsFsrs(journal, { retention: 0.9 }).get('u1');
  const ajuste = etatsFsrs(journal, { retention: 0.9, parametres: poids }).get('u1');
  expect(ajuste?.echeance).not.toBe(par_defaut?.echeance);
  expect((ajuste?.echeance ?? '') > (par_defaut?.echeance ?? '')).toBe(true);
  expect(ajuste?.justes).toBe(4);
});

it('le_modele_seul_rend_ce_que_rend_l_ordonnanceur_complet_de_la_bibliotheque', () => {
  const hasard = hasardDeterministe(20261230);
  const autresPoids = FSRS6_DEFAULT_WEIGHTS.map((poids, rang) => (rang < 4 ? poids * 1.3 : poids));
  for (const [retention, parametres] of [
    [0.8, undefined],
    [0.9, undefined],
    [0.95, autresPoids],
  ] as const) {
    const complet = defineScheduler({ model: FSRS6Model, chrono: dateChrono })
      .use(schedulerDesiredRetentionMiddleware)
      .use(schedulerScheduledDaysMiddleware)
      .create({
        config: {
          weights: parametres ?? FSRS6_DEFAULT_WEIGHTS,
          enableShortTerm: false,
          numRelearningSteps: 0,
          desiredRetention: retention,
        },
      });
    const modele = modeleFsrs({ retention, parametres });
    for (let n = 0; n < 60; n++) {
      let jour = J0;
      let seule: CarteFsrs | undefined;
      let carte: ReturnType<typeof complet.newCard> | undefined;
      for (let rang = 0; rang < 12; rang++) {
        // Des écarts courts surtout, le même jour compris, et quelques très longs.
        jour = ajouterJours(jour, Math.floor(hasard() ** 3 * 200));
        const juste = hasard() < 0.75;
        const now = new Date(`${jour}T12:00:00.000Z`);
        carte = complet.review({
          card: carte ?? complet.newCard({ now }),
          grade: juste ? Rating.Good : Rating.Again,
          now,
        }).card;
        const revue = reviserFsrs(modele, 'u1', seule, jour, juste, undefined);
        seule = revue.carte;
        expect([seule.stability, seule.difficulty, revue.intervalle]).toEqual([
          carte.stability,
          carte.difficulty,
          carte.scheduledDays,
        ]);
        expect(seule.jour).toBe(jour);
      }
    }
  }
});

it('revues_du_journal_saute_une_reponse_de_pretest', () => {
  const journal = [
    pretestDeTest(1, 'u1', false, `${J0}T09:00:00.000+01:00`),
    repAMidi(2, 'u1', true, J0),
    pretestDeTest(3, 'u2', true, `${J0}T13:00:00.000+01:00`),
    pretestDeTest(4, 'u1', false, `${J0}T14:00:00.000+01:00`),
    repAMidi(5, 'u1', false, ajouterJours(J0, 2)),
  ];

  // Une unité répondue en pré-test seulement (`u2`) n'a pas de suite de révisions.
  expect(revuesDuJournal(journal)).toEqual([
    {
      unite: 'u1',
      jours: [J0, ajouterJours(J0, 2)],
      justes: [true, false],
      niveaux: [undefined, undefined],
      series: [false, false],
    },
  ]);
});

it('l_etat_fsrs_d_un_journal_avec_pretests_est_celui_du_meme_journal_sans_eux', () => {
  const vrai = [
    repAMidi(1, 'u1', true, J0),
    repAMidi(2, 'u2', false, J0),
    repAMidi(3, 'u1', true, ajouterJours(J0, 4)),
    repAMidi(4, 'u2', true, ajouterJours(J0, 4)),
  ];
  const avecPretests = [
    pretestDeTest(10, 'u1', false, `${ajouterJours(J0, -1)}T12:00:00.000+01:00`),
    vrai[0],
    vrai[1],
    pretestDeTest(11, 'u1', false, `${ajouterJours(J0, 1)}T12:00:00.000+01:00`),
    pretestDeTest(12, 'u3', true, `${ajouterJours(J0, 2)}T12:00:00.000+01:00`),
    vrai[2],
    vrai[3],
    pretestDeTest(13, 'u2', false, `${ajouterJours(J0, 5)}T12:00:00.000+01:00`),
  ];

  const etats = etatsFsrs(avecPretests, { retention: 0.9 });

  expect(etats).toEqual(etatsFsrs(vrai, { retention: 0.9 }));
  expect(etats.has('u3')).toBe(false);
});

const TROIS_NIVEAUX = () => NIVEAUX_HAUTS;
const hauteAMidi = (n: number, unite: string, niveau: NiveauHaut, juste: boolean, jour: string) =>
  reponseHauteDeTest(n, unite, niveau, juste, `${jour}T12:00:00.000+01:00`);

/** Répond à l'échéance, `combien` fois, à la question du cran : le journal et l'état d'après chaque réponse. */
function justesAuCran(combien: number, examen?: string) {
  const journal: Evenement[] = [];
  const etats: EtatUnite[] = [];
  const jours: string[] = [];
  let jour = J0;
  let niveau: Cran = 'retenir';
  for (let n = 1; n <= combien; n++) {
    jours.push(jour);
    journal.push(
      niveau === 'retenir'
        ? repAMidi(n, 'u1', true, jour)
        : hauteAMidi(n, 'u1', niveau, true, jour),
    );
    const etat = etatDe(etatsFsrs(journal, { retention: 0.9, examen }, TROIS_NIVEAUX), 'u1');
    etats.push(etat);
    niveau = etat.notion?.niveau ?? 'retenir';
    jour = etat.echeance ?? '';
  }
  return { journal, etats, jours };
}

it('fsrs_une_carte_toujours_sue_monte_les_quatre_niveaux_a_trois_semaines_au_plus', () => {
  const { etats, jours, journal } = justesAuCran(5);
  expect(etats.map(({ notion }) => [notion?.niveau, notion?.reussi])).toEqual([
    ['retenir', false],
    ['discerner', false],
    ['expliquer', false],
    ['transferer', false],
    ['transferer', true],
  ]);
  expect(jours.map((jour) => ecart(J0, jour))).toEqual([0, 2, 13, 34, 55]);
  // La dernière question réussie, l'échéance est celle de la mémoire seule, qui n'a pas été bornée.
  const seule = etatDe(etatsFsrs(journal, { retention: 0.9 }), 'u1');
  expect(etats[4].echeance).toBe(seule.echeance);
  expect(ecart(jours[4], seule.echeance ?? '')).toBeGreaterThan(21);
  expect(seule).not.toHaveProperty('notion');
});

it('fsrs_le_meme_journal_avec_et_sans_questions_garde_memoire_boite_et_comptes', () => {
  const { journal, jours } = justesAuCran(4);
  const suite = [...journal, hauteAMidi(9, 'u1', 'transferer', false, ajouterJours(jours[3], 21))];
  const avec = etatDe(etatsFsrs(suite, { retention: 0.9 }, TROIS_NIVEAUX), 'u1');
  const sans = etatDe(etatsFsrs(suite, { retention: 0.9 }), 'u1');
  const { notion, ...memoire } = avec;
  expect(notion?.niveau).toBe('expliquer');
  expect(memoire).toStrictEqual(sans);
  expect(sans.echeance).toBe(ajouterJours(jours[3], 22));
  expect(sans.fausses).toBe(0);
});

it('fsrs_une_faute_haute_n_arrive_pas_a_la_bibliotheque', () => {
  const definitions = justesALEcheance('u1', 3).journal;
  const apres = repAMidi(9, 'u1', true, '2026-04-20');
  const manquee = hauteAMidi(8, 'u1', 'discerner', false, '2026-04-10');
  expect(etatsFsrs([...definitions, manquee, apres], { retention: 0.9 })).toEqual(
    etatsFsrs([...definitions, apres], { retention: 0.9 }),
  );
});

it('fsrs_une_reprise_du_jour_meme_ne_fait_pas_monter_une_notion_longtemps_sue', () => {
  const { journal, jours } = justesALEcheance('u1', 6);
  const jour = ajouterJours(jours[5], 1);
  const manquee = [...journal, repAMidi(20, 'u1', false, jour)];
  const reprise = [...manquee, repAMidi(21, 'u1', true, jour)];
  const etat = etatDe(etatsFsrs(reprise, { retention: 0.9 }, TROIS_NIVEAUX), 'u1');
  // Sa seule stabilité la ferait monter : elle est restée haute malgré la faute.
  expect(etat.boite).toBeGreaterThanOrEqual(4);
  expect(etat.notion?.niveau).toBe('retenir');
});

it('fsrs_la_plus_proche_de_la_borne_et_de_la_derniere_revision_l_emporte', () => {
  const { journal, etats, jours } = justesAuCran(3);
  const borne = ajouterJours(jours[2], 21);
  expect(etats[2].echeance).toBe(borne);
  const avec = (examen: string, crans?: typeof TROIS_NIVEAUX) =>
    etatDe(etatsFsrs(journal, { retention: 0.9, examen }, crans), 'u1').echeance ?? '';
  // L'examen proche ramène la révision avant la borne ; loin, la borne passe la première.
  const proche = ajouterJours(jours[2], 22);
  expect(avec(proche) < borne).toBe(true);
  expect(avec(proche, TROIS_NIVEAUX)).toBe(avec(proche));
  const loin = ajouterJours(jours[2], 40);
  expect(avec(loin) > borne).toBe(true);
  expect(avec(loin, TROIS_NIVEAUX)).toBe(borne);
});

it('revues_du_journal_dit_le_niveau_de_chaque_reponse', () => {
  const journal = [
    repAMidi(1, 'u1', true, J0),
    hauteAMidi(2, 'u1', 'expliquer', false, ajouterJours(J0, 1)),
  ];
  expect(revuesDuJournal(journal)[0].niveaux).toEqual([undefined, 'expliquer']);
});

/** La carte de la bibliothèque après des réponses données aux `jours`, justes ou non. */
function carteApres(reponses: readonly [jour: string, juste: boolean][], parametres?: number[]) {
  const modele = modeleFsrs({ retention: 0.9, parametres });
  let carte: CarteFsrs | undefined;
  for (const [jour, juste] of reponses) {
    carte = reviserFsrs(modele, 'u', carte, jour, juste, undefined).carte;
  }
  return carte;
}

it('memoires_fsrs_la_stabilite_et_le_jour_de_la_derniere_reponse', () => {
  const { journal, jours } = justesALEcheance('u1', 3);
  const manquee = repAMidi(9, 'u2', false, '2026-03-05');
  const memoires = memoiresFsrs([...journal, manquee], { retention: 0.9 });
  const attendue = carteApres(jours.map((jour) => [jour, true]))?.stability;
  const derniere = carteApres(jours.map((jour) => [jour, true]));
  expect(memoires.get('u1')).toEqual({
    stabilite: attendue,
    difficulte: derniere?.difficulty,
    jour: jours[2],
  });
  expect(attendue).toBeGreaterThan(21);
  // Une faute laisse une stabilité positive (M25-D6) : un rapport ne divise jamais par zéro.
  expect(memoires.get('u2')).toEqual({
    stabilite: FSRS6_DEFAULT_WEIGHTS[0],
    difficulte: FSRS6_DEFAULT_WEIGHTS[4],
    jour: '2026-03-05',
  });
  expect([...memoires.keys()]).toEqual(['u1', 'u2']);
  // Une faute après des justes : la stabilité qu'elle laisse, et son jour.
  const faute = repAMidi(10, 'u1', false, ajouterJours(jours[2], 30));
  const apres = memoiresFsrs([...journal, faute], { retention: 0.9 }).get('u1');
  expect(apres?.jour).toBe(ajouterJours(jours[2], 30));
  expect(apres?.stabilite).toBe(
    carteApres([
      ...jours.map((jour): [string, boolean] => [jour, true]),
      [apres?.jour ?? '', false],
    ])?.stability,
  );
  expect(apres?.stabilite).toBeGreaterThan(0);
  expect(apres?.stabilite).toBeLessThan(attendue ?? 0);
});

it('memoires_fsrs_une_faute_haute_laisse_la_memoire_d_avant', () => {
  const { journal, jours } = justesALEcheance('u1', 3);
  const jour = ajouterJours(jours[2], 5);
  const avant = memoiresFsrs(journal, { retention: 0.9 });
  expect(avant.get('u1')?.jour).toBe(jours[2]);
  // La faute à un niveau haut n'arrive pas à la mémoire (N3-D6) : ni sa stabilité, ni son jour.
  const manquee = hauteAMidi(8, 'u1', 'discerner', false, jour);
  expect(memoiresFsrs([...journal, manquee], { retention: 0.9 })).toEqual(avant);
  // Une réponse juste à un niveau haut, elle, y arrive.
  const reussie = memoiresFsrs([...journal, hauteAMidi(8, 'u1', 'discerner', true, jour)], {
    retention: 0.9,
  }).get('u1');
  expect(reussie?.jour).toBe(jour);
  expect(reussie?.stabilite).toBeGreaterThan(avant.get('u1')?.stabilite ?? 0);
  // Une notion qui n'a reçu qu'une faute haute n'a pas de mémoire.
  const seule = [hauteAMidi(1, 'u2', 'discerner', false, J0)];
  expect(memoiresFsrs(seule, { retention: 0.9 }).size).toBe(0);
});

it('memoires_fsrs_les_poids_du_cours_et_le_jour_que_le_rejeu_retient', () => {
  const poids = [...FSRS6_DEFAULT_WEIGHTS];
  poids[2] = 5;
  const journal = [repAMidi(1, 'u1', true, J0)];
  expect(memoiresFsrs(journal, { retention: 0.9, parametres: poids }).get('u1')).toMatchObject({
    stabilite: 5,
    jour: J0,
  });
  // Ni la rétention visée ni l'examen ne changent la mémoire : ils ne déplacent que l'échéance.
  const { journal: long } = justesALEcheance('u1', 4);
  expect(memoiresFsrs(long, { retention: 0.8, examen: ajouterJours(J0, 40) })).toEqual(
    memoiresFsrs(long, { retention: 0.9 }),
  );
  // Un jour local qui recule est ramené au dernier jour de l'unité, comme dans le rejeu des états.
  const recule = [
    repAMidi(1, 'u1', true, '2026-03-05'),
    reponseDeTest(2, 'u1', true, '2026-03-05T23:30:00.000-11:00'),
  ];
  expect(revuesDuJournal(recule)[0].jours).toEqual(['2026-03-05', '2026-03-05']);
  expect(memoiresFsrs(recule, { retention: 0.9 }).get('u1')?.jour).toBe('2026-03-05');
});

it('memoires_fsrs_les_crans_d_une_notion_ne_changent_pas_ce_que_la_memoire_recoit', () => {
  const { journal, jours } = justesAuCran(4);
  const suite = [...journal, hauteAMidi(9, 'u1', 'transferer', false, ajouterJours(jours[3], 21))];
  const etats = etatsFsrs(suite, { retention: 0.9 }, TROIS_NIVEAUX);
  // Seule la faute haute lui échappe : la boîte de l'état, calculé avec les crans, le confirme.
  expect(memoiresFsrs(suite, { retention: 0.9 }).get('u1')?.jour).toBe(jours[3]);
  expect(boiteDeStabilite(memoiresFsrs(suite, { retention: 0.9 }).get('u1')?.stabilite ?? 0)).toBe(
    etatDe(etats, 'u1').boite,
  );
});

it('fsrs_une_serie_manquee_est_due_le_lendemain_et_sa_memoire_recule_comme_une_faute', () => {
  const a = '2026-04-10T12:00:00.000+01:00';
  const reglages = { retention: 0.9 };
  const serie = etatDe(etatsFsrs([serieDeTest(1, 'u1', false, 12, a)], reglages), 'u1');
  const faute = etatDe(etatsFsrs([reponseDeTest(1, 'u1', false, a)], reglages), 'u1');
  expect(faute.echeance).toBe('2026-04-10');
  expect(serie).toStrictEqual({ ...faute, echeance: '2026-04-11' });
  expect(memoiresFsrs([serieDeTest(1, 'u1', false, 12, a)], reglages)).toEqual(
    memoiresFsrs([reponseDeTest(1, 'u1', false, a)], reglages),
  );
  expect(etatsFsrs([serieDeTest(1, 'u1', true, 40, a)], reglages)).toEqual(
    etatsFsrs([reponseDeTest(1, 'u1', true, a)], reglages),
  );
  expect(
    revuesDuJournal([serieDeTest(1, 'u1', false, 12, a), reponseDeTest(2, 'u1', true, a)])[0]
      .series,
  ).toEqual([true, false]);
});
