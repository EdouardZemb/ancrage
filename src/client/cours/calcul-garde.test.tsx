// @vitest-environment happy-dom
import { act, cleanup } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CHAPITRE_1, CHAPITRE_2, coursServiDeTest } from '../../domaine/cours/cours.fixture.js';
import { preparerCours } from '../../domaine/cours/prepare.js';
import type { CoursServi } from '../../domaine/cours/servi.js';
import { posablesDuCours } from '../../domaine/seances/heute.js';
import { matinDuJour } from '../../domaine/seances/portion.js';
import { useCalculGarde, useCalculParMorceaux } from './calcul-garde.js';
import { contexteDeTest, rendreDansLeCours, reponseDeTest } from './contexte-cours.fixture.js';
import { type ContexteCours, ContexteDuCours } from './contexte-cours.js';
import { Apercu } from './onglets/Apercu.js';
import { Heute } from './onglets/Heute.js';
import { Progression } from './onglets/Progression.js';
import { usePlanningLu } from './planning-du-cours.js';
import { usePortionDuCours } from './portion-du-cours.js';

/*
 * Ce qui se garde pour le cours ouvert (H2-D6) : un onglet quitté puis rouvert ne refait pas le calcul du
 * matin. Un espion compte le travail. Données factices, écrites à la main (invariant 7).
 */

vi.mock('../../domaine/seances/portion.js', async (importer) => {
  const reel = await importer<typeof import('../../domaine/seances/portion.js')>();
  return { ...reel, matinDuJour: vi.fn(reel.matinDuJour) };
});

afterEach(() => {
  cleanup();
  vi.mocked(matinDuJour).mockClear();
});

it('passer_de_heute_a_fortschritt_et_revenir_ne_refait_pas_le_matin', () => {
  const contexte = contexteDeTest({
    evenements: [reponseDeTest(1, 'c1000001', true, '2026-10-10')],
  });
  for (const onglet of [<Heute />, <Progression />, <Apercu />, <Heute />, <Progression />]) {
    rendreDansLeCours(onglet, contexte);
    cleanup();
  }
  expect(matinDuJour).toHaveBeenCalledTimes(1);
});

/*
 * Chaque valeur que lisent la portion et le planning, changée seule, les autres gardées telles quelles :
 * ce qui est gardé doit rendre la même chose qu'un calcul fait de zéro, et non ce qu'il rendait avant.
 */
const semaine = (titre: string, seance: string, modules: string[]) => ({
  titre,
  seance,
  genre: 'cours',
  modules,
});

function coursAPlanning(): CoursServi {
  return {
    ...coursServiDeTest(),
    memoire: { algorithme: 'fsrs', retention: 0.9, examen: '2026-11-20' },
    planning: {
      decalage: true,
      etapes: [
        semaine('Woche 1', '2026-10-14', [CHAPITRE_1]),
        semaine('Woche 2', '2026-10-21', [CHAPITRE_2]),
      ],
    },
  } as CoursServi;
}

/**
 * Vingt-quatre unités vues une fois, huit par jour au début du mois, une journée de plus que la portion ;
 * puis quatre la veille, pas encore dues.
 */
function journalDeTest(cours: CoursServi) {
  // Pas de cartes à l'envers : ce sens-là reste neuf, et le rythme de l'étape en dépend.
  const ids = posablesDuCours(contexteDeTest({ cours }).cours)
    .filter(({ id }) => !id.endsWith(':inverse'))
    .slice(0, 28);
  const jours = ['2026-10-01', '2026-10-02', '2026-10-03', '2026-10-16'];
  return ids.map(({ id }, n) => reponseDeTest(n + 1, id, true, jours[Math.floor(n / 8)]));
}

function Sonde() {
  usePortionDuCours();
  usePlanningLu();
  return null;
}

/** Ce que les calculs ont rendu, par nom, en texte : tables et ensembles déroulés, fonctions tues. */
function rendusDe({ calculsGardes }: ContexteCours): Record<string, string | undefined> {
  const derouler = (_cle: string, valeur: unknown) =>
    valeur instanceof Map || valeur instanceof Set ? [...valeur] : valeur;
  return Object.fromEntries(
    [...calculsGardes].map(([nom, { rendu }]) => [nom, JSON.stringify(rendu, derouler)]),
  );
}

function lireTout(contexte: ContexteCours) {
  rendreDansLeCours(<Sonde />, contexte);
  cleanup();
  return rendusDe(contexte);
}

describe('une_valeur_changee_seule_change_ce_qui_est_garde', () => {
  const servi = coursAPlanning();
  const evenements = journalDeTest(servi);
  const memoire = new Map<string, unknown>();
  const depart = contexteDeTest({ cours: servi, evenements, memoire });
  const { preferences } = depart;

  it.each<[string, () => Partial<ContexteCours>]>([
    [
      'le contenu',
      () => ({
        cours: preparerCours({ ...servi, modules: servi.modules.slice(1) }),
      }),
    ],
    ['le jour', () => ({ aujourdhui: '2026-10-19' })],
    ['le journal', () => ({ evenements: evenements.slice(0, 3) })],
    ['les états', () => ({ etats: new Map() })],
    [
      'le sens',
      () => ({
        preferences: {
          ...preferences,
          cartes: { ...preferences.cartes, sens: 'direct' as const },
        },
      }),
    ],
    [
      'le temps',
      () => ({ preferences: { ...preferences, rythme: { ...preferences.rythme, temps: 15 } } }),
    ],
    ['un jour libre aujourd’hui', () => ({ joursLibres: () => true })],
    ['des jours libres à venir', () => ({ joursLibres: (jour) => jour > '2026-10-17' })],
    ['le décalage', () => ({ decalages: [{ depuis: '2026-10-15', semaines: 1 }] })],
  ])('%s', (_nom, autre) => {
    const calculsGardes = new Map();
    const avant = lireTout({ ...depart, calculsGardes });
    const garde = lireTout({ ...depart, ...autre(), calculsGardes });
    const deZero = lireTout({ ...depart, ...autre(), calculsGardes: new Map() });
    expect(garde).toEqual(deZero);
    expect(garde).not.toEqual(avant);
  });
});

it('un_contenu_neuf_refait_tout_ce_qui_vient_du_cours', () => {
  const contexte = contexteDeTest({ cours: coursAPlanning() });
  lireTout(contexte);
  const avant = new Map(contexte.calculsGardes);
  lireTout({ ...contexte, cours: preparerCours(coursAPlanning()) });
  for (const nom of ['ordonnanceur', 'memoires', 'posables', 'planning/cours']) {
    expect(contexte.calculsGardes.get(nom)?.rendu).toBeDefined();
    expect(contexte.calculsGardes.get(nom)?.rendu).not.toBe(avant.get(nom)?.rendu);
  }
});

it('un_calcul_garde_ne_se_refait_que_si_une_de_ses_valeurs_change', () => {
  const contexte = contexteDeTest();
  const calcul = vi.fn((a: number, b: number) => ({ somme: a + b }));
  const rendus: unknown[] = [];
  function Sonde({ a, b }: { a: number; b: number }) {
    rendus.push(useCalculGarde('somme', () => calcul(a, b), [a, b]));
    return null;
  }
  for (const [a, b] of [
    [1, 2],
    [1, 2],
    [1, 3],
    [4, 3],
  ]) {
    rendreDansLeCours(<Sonde a={a} b={b} />, contexte);
    cleanup();
  }
  expect(rendus).toEqual([{ somme: 3 }, { somme: 3 }, { somme: 4 }, { somme: 7 }]);
  expect(rendus[1]).toBe(rendus[0]);
  expect(calcul).toHaveBeenCalledTimes(3);
  // Un autre cours ouvert ne reçoit rien du premier.
  rendreDansLeCours(<Sonde a={4} b={3} />, contexteDeTest());
  expect(calcul).toHaveBeenCalledTimes(4);
});

describe('un calcul par morceaux', () => {
  /** Un calcul de `pas` morceaux, chacun aussi long que la place d'un morceau. */
  const calcul = vi.fn(function* (pas: number): Generator<void, string> {
    for (let i = 0; i < pas; i++) {
      faits++;
      horloge += 20;
      yield;
    }
    return `fini en ${pas}`;
  });
  let faits = 0;
  let horloge = 0;
  let rendus: unknown[] = [];
  function Morceaux({ pas }: { pas: number }) {
    rendus.push(useCalculParMorceaux('morceaux', () => calcul(pas), [pas]));
    return null;
  }
  const avancer = () => act(() => void vi.advanceTimersToNextTimer());
  const toutFaire = () => act(() => void vi.runAllTimers());

  beforeEach(() => {
    faits = 0;
    rendus = [];
    calcul.mockClear();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    vi.spyOn(performance, 'now').mockImplementation(() => horloge);
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('il_ne_fait_rien_pendant_l_affichage_et_rend_la_main_entre_deux_morceaux', () => {
    const contexte = contexteDeTest();
    rendreDansLeCours(<Morceaux pas={3} />, contexte);
    expect({ faits, rendus }).toEqual({ faits: 0, rendus: [undefined] });
    avancer();
    expect({ faits, rendus }).toEqual({ faits: 1, rendus: [undefined] });
    toutFaire();
    expect(rendus.at(-1)).toBe('fini en 3');
    // L'onglet rouvert reprend ce qui est gardé, sans rien recalculer.
    cleanup();
    rendus = [];
    rendreDansLeCours(<Morceaux pas={3} />, contexte);
    toutFaire();
    expect(rendus).toEqual(['fini en 3']);
    expect(calcul).toHaveBeenCalledTimes(1);
  });

  it('une_valeur_changee_le_recommence_et_quitter_l_ecran_l_arrete', () => {
    const contexte = contexteDeTest();
    const { rerender } = rendreDansLeCours(<Morceaux pas={50} />, contexte);
    avancer();
    expect(faits).toBe(1);
    rerender(
      <ContexteDuCours.Provider value={contexte}>
        <Morceaux pas={2} />
      </ContexteDuCours.Provider>,
    );
    toutFaire();
    expect(faits).toBe(1 + 2);
    expect(rendus.at(-1)).toBe('fini en 2');

    cleanup();
    rendreDansLeCours(<Morceaux pas={400} />, contexte);
    avancer();
    const quitte = faits;
    // Preact arrête les effets d'un écran quitté après l'affichage suivant.
    act(cleanup);
    vi.runAllTimers();
    expect(quitte).toBeGreaterThan(1 + 2);
    expect(faits).toBe(quitte);
  });
});
