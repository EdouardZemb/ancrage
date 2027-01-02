/*
 * Un contexte de cours factice pour les tests des onglets : le cours de test (`cours.fixture.ts`),
 * les textes allemands, un journal donné, et des fonctions espionnes (`vi.fn`) à la place de
 * l'enregistrement, de la synchronisation et de la navigation. Les états et les fautes viennent de la
 * copie tenue (`etatTenu`, du rejeu du cours), comme dans `useProgression` ; un cours vivant la tient à
 * côté de son journal, et une réponse y passe par `apresNouveaux`. Exclu de la construction, comme
 * tout `*.fixture.*`.
 */
import { act, render } from '@testing-library/preact';
import type { ComponentChild } from 'preact';
import { useMemo, useRef, useState } from 'preact/hooks';
import { vi } from 'vitest';
import { coursServiDeTest } from '../../domaine/cours/cours.fixture.js';
import { type Onglet, preparerCours } from '../../domaine/cours/prepare.js';
import type { CoursServi } from '../../domaine/cours/servi.js';
import { annulationDeTest } from '../../domaine/evenements.fixture.js';
import type { SaisiesDeFiche } from '../../domaine/feuilles/saisies.js';
import { hasardDeterministe } from '../../domaine/hasard.js';
import {
  AUCUN_JOUR_LIBRE,
  type JoursLibres,
  SANS_ABSENCE,
} from '../../domaine/journal/absences.js';
import type { Evenement, ModeDeReponse } from '../../domaine/journal/evenement.js';
import { apresNouveaux, etatTenu } from '../../domaine/progression/etat-tenu.js';
import { posablesDuCours } from '../../domaine/seances/heute.js';
import { APPAREIL_DE_TEST, idDeTest } from '../stockage/evenements.fixture.js';
import {
  type ContexteCours,
  ContexteDuCours,
  etatDOngletSur,
  oubliDOngletSur,
  type PredicatsDeSeance,
  seanceSousCleSur,
} from './contexte-cours.js';
import { rejeuDuCours } from './ordonnanceur-du-cours.js';
import { etatsEtales } from './points-du-cours.js';
import { preferencesParDefaut } from './preferences.js';
import { rebellesDuCours } from './rebelles-du-cours.js';
import { textesDuCours } from './textes-cours.js';

export const AUJOURDHUI_DE_TEST = '2026-10-17';

/**
 * Les fiches des tests, rendues sans réponse au journal : leur correction est ouverte, et elles se
 * déroulent question par question, sans passer par le premier remplissage (ancrage#241).
 */
export const FICHES_RENDUES: ReadonlyMap<string, SaisiesDeFiche> = new Map(
  ['fe000001', 'fe000002', 'fe000009'].map((id) => [id, { rendue: true, elements: {} }]),
);

export function contexteDeTest(
  options: {
    cours?: CoursServi;
    evenements?: Evenement[];
    aujourdhui?: string;
    /** La mémoire des onglets : la même d'un contexte à l'autre, pour rendre un onglet à nouveau. */
    memoire?: Map<string, unknown>;
    /** Les saisies des fiches remplies avant leur correction, par fiche. */
    saisies?: ReadonlyMap<string, SaisiesDeFiche>;
    /** Les saisies sont lues de l'appareil ; vrai par défaut. */
    saisiesLues?: boolean;
    /** Les éléments déjà signalés. */
    signales?: readonly string[];
    /** Les notes manquées que l'appareil garde, pour toute carte tirée (MU2-D4). */
    notesManquees?: readonly string[];
  } = {},
): ContexteCours {
  const cours = preparerCours(options.cours ?? coursServiDeTest());
  const evenements = options.evenements ?? [];
  const aujourdhui = options.aujourdhui ?? AUJOURDHUI_DE_TEST;
  const tenu = etatTenu(evenements, rejeuDuCours(cours));
  const memoire = options.memoire ?? new Map<string, unknown>();
  const predicats: PredicatsDeSeance = new Map();
  const oublier = oubliDOngletSur(memoire, predicats);
  return {
    cours,
    // Les libellés dans la langue du cours, comme `EcranCours` (décision 3).
    t: textesDuCours(cours.cours.langue, cours.cours.langueApprise),
    // La personne des tests est en allemand, comme le cours de test : un test qui veut une autre
    // langue la donne.
    langueDeLaPersonne: 'de',
    evenements,
    etats: etatsEtales(cours, tenu.etats, tenu.journal),
    aujourdhui,
    appareil: APPAREIL_DE_TEST,
    historiqueAttendu: false,
    ...rebellesDuCours(cours, posablesDuCours(cours), tenu.fautes, tenu.journal, aujourdhui),
    enregistrer: vi.fn(async () => true),
    annuler: vi.fn(async () => true),
    enregistrerExamen: vi.fn(async () => true),
    rendreLaFiche: vi.fn(async () => true),
    finDeSeance: vi.fn(),
    joursLibres: AUCUN_JOUR_LIBRE,
    absence: SANS_ABSENCE,
    changerAbsence: vi.fn(async () => true),
    objectifsAtteints: new Set(),
    cocherObjectif: vi.fn(async () => true),
    decalages: [],
    decalerLeProgramme: vi.fn(async () => true),
    preferences: preferencesParDefaut(cours),
    changerPreferences: vi.fn(),
    hasard: hasardDeterministe(1),
    aller: vi.fn(),
    saisies: {
      fiches: options.saisies ?? new Map(),
      lues: options.saisiesLues ?? true,
      ecrire: vi.fn(async () => true),
      retirer: vi.fn(async () => true),
      rendre: vi.fn(async () => true),
    },
    signalements: {
      faits: new Set(options.signales),
      signaler: vi.fn(async () => true),
    },
    notesManquees: {
      lire: vi.fn(async () => options.notesManquees ?? []),
      garder: vi.fn(async () => {}),
    },
    lireSon: vi.fn(async () => undefined),
    useEtatDOnglet: etatDOngletSur(memoire, predicats),
    oublierEtatDOnglet: vi.fn(oublier),
    seanceSousCle: seanceSousCleSur(memoire, predicats),
    prendreLeContenuNeuf: vi.fn(() => false),
    calculsGardes: new Map(),
    encartOuvert: false,
    // Ce qui défait la déclaration est un espion à lui, lu dans les résultats du premier.
    sansRienAutour: vi.fn(() => vi.fn()),
  };
}

/** Le contexte de `dansLeCours`, bâti une fois : un rendu de plus ne change pas le cours. */
let contexteCommun: ContexteCours | undefined;

/**
 * `noeud` dans le cours de test, l'encart des nouveautés refermé ou, avec `encartOuvert`, encore
 * ouvert : pour `render` puis `rerender`, quand un test remplace ce qu'il a rendu.
 */
export function dansLeCours(noeud: ComponentChild, encartOuvert = false) {
  contexteCommun ??= contexteDeTest();
  return (
    <ContexteDuCours.Provider value={{ ...contexteCommun, encartOuvert }}>
      {noeud}
    </ContexteDuCours.Provider>
  );
}

/** Affiche un onglet dans ce contexte. */
export function rendreDansLeCours(onglet: ComponentChild, contexte: ContexteCours) {
  return render(<ContexteDuCours.Provider value={contexte}>{onglet}</ContexteDuCours.Provider>);
}

/**
 * Comme `rendreDansLeCours`, mais le journal et les préférences vivent, comme dans `EcranCours` :
 * une réponse enregistrée entre au journal (donc dans les états) et un changement de préférences
 * s'applique. Les fonctions espionnes du contexte donné reçoivent tout de même les appels.
 */
export function rendreDansUnCoursVivant(onglet: ComponentChild, contexte: ContexteCours) {
  function Vivant() {
    const [evenements, setEvenements] = useState(contexte.evenements);
    // La copie tenue, à côté du journal : une réponse y passe par `apresNouveaux`, par unité.
    const [tenu, setTenu] = useState(() =>
      etatTenu(contexte.evenements, rejeuDuCours(contexte.cours)),
    );
    const posables = useMemo(() => posablesDuCours(contexte.cours), []);
    const [preferences, setPreferences] = useState(contexte.preferences);
    const rang = useRef(0);
    const donnees = useRef(new Map<Promise<boolean>, Evenement>());
    const vivant = useMemo<ContexteCours>(
      () => ({
        ...contexte,
        evenements,
        etats: etatsEtales(contexte.cours, tenu.etats, tenu.journal),
        ...rebellesDuCours(
          contexte.cours,
          posables,
          tenu.fautes,
          tenu.journal,
          contexte.aujourdhui,
        ),
        preferences,
        enregistrer: (unite, juste, mode, niveau, vitesse, faute) => {
          rang.current += 1;
          const donnee = reponseDeTest(
            1000 + rang.current,
            unite,
            juste,
            contexte.aujourdhui,
            mode,
          );
          const reponse: Evenement =
            niveau === undefined && vitesse === undefined && faute === undefined
              ? donnee
              : {
                  ...donnee,
                  type: 'reponse',
                  resultat: {
                    juste,
                    mode,
                    ...(niveau === undefined ? {} : { niveau }),
                    ...(vitesse === undefined ? {} : { vitesse }),
                    ...(faute === undefined ? {} : { faute }),
                  },
                };
          setEvenements((courants) => [...courants, reponse]);
          setTenu((avant) => apresNouveaux(avant, [reponse]).tenu);
          const rangee =
            faute !== undefined
              ? contexte.enregistrer(unite, juste, mode, niveau, vitesse, faute)
              : vitesse !== undefined
                ? contexte.enregistrer(unite, juste, mode, niveau, vitesse)
                : niveau === undefined
                  ? contexte.enregistrer(unite, juste, mode)
                  : contexte.enregistrer(unite, juste, mode, niveau);
          donnees.current.set(rangee, reponse);
          return rangee;
        },
        annuler: async (rangee) => {
          const faite = await contexte.annuler(rangee);
          const annulee = donnees.current.get(rangee);
          if (faite && annulee !== undefined) {
            const annulation = annulationDeTest(2000 + rang.current, annulee, annulee.repondu_a);
            setEvenements((courants) => courants.filter((e) => e !== annulee));
            setTenu((avant) => apresNouveaux(avant, [annulation]).tenu);
          }
          return faite;
        },
        changerPreferences: (choisies) => {
          setPreferences(choisies);
          contexte.changerPreferences(choisies);
        },
      }),
      [evenements, tenu, preferences],
    );
    return <ContexteDuCours.Provider value={vivant}>{onglet}</ContexteDuCours.Provider>;
  }
  return render(<Vivant />);
}

/**
 * Comme `rendreDansUnCoursVivant`, avec plusieurs onglets entre lesquels `aller` (celui du contexte,
 * ou le retour rendu) passe : un seul est affiché à la fois, et la mémoire des onglets, elle, reste.
 */
export function rendreDansUnCoursNavigable(
  onglets: Partial<Record<Onglet, () => ComponentChild>>,
  depart: Onglet,
  contexte: ContexteCours,
) {
  let allerA: (onglet: Onglet) => void = () => {};
  const navigable: ContexteCours = {
    ...contexte,
    aller: (onglet) => {
      contexte.aller(onglet);
      allerA(onglet);
    },
  };
  function Onglets() {
    const [courant, setCourant] = useState<Onglet>(depart);
    allerA = setCourant;
    return <>{onglets[courant]?.()}</>;
  }
  const rendu = rendreDansUnCoursVivant(<Onglets />, navigable);
  return {
    ...rendu,
    /** La personne ouvre un autre onglet (par la barre d'onglets, par exemple). */
    aller: (onglet: Onglet) => {
      act(() => allerA(onglet));
    },
  };
}

/**
 * Un onglet que la personne quitte et retrouve : « ailleurs » le démonte (elle va voir un autre
 * onglet), « retour » le remonte. Ce que l'onglet garde de lui-même se voit à son retour.
 */
export function AllerRetour(props: { children: ComponentChild }) {
  const [ici, setIci] = useState(true);
  return (
    <>
      <button type="button" data-testid="ailleurs" onClick={() => setIci(false)}>
        ailleurs
      </button>
      <button type="button" data-testid="retour" onClick={() => setIci(true)}>
        retour
      </button>
      {ici && props.children}
    </>
  );
}

/** Les unités d'un module du cours du contexte : ses cartes, dans leurs deux sens. */
export function unitesDe(contexte: ContexteCours, module: string): string[] {
  return contexte.cours.unites.filter((unite) => unite.module === module).map(({ id }) => id);
}

const sur2 = (n: number): string => String(n).padStart(2, '0');

/**
 * Des événements du cours de test, écrits à la main (invariant 7) : le `n`-ième (de 0 à 3599)
 * porte l'identifiant `n` et la seconde `n` de 8 h, le jour donné.
 */
export function reponseDeTest(
  n: number,
  unite: string,
  juste: boolean,
  jour: string,
  mode?: ModeDeReponse,
): Evenement {
  return {
    id: idDeTest(n),
    cours: 'cs000001',
    unite,
    type: 'reponse',
    resultat: mode === undefined ? { juste } : { juste, mode },
    repondu_a: `${jour}T08:${sur2(Math.floor(n / 60))}:${sur2(n % 60)}.000+02:00`,
    appareil: APPAREIL_DE_TEST,
    v: 1,
  };
}

/** La fiche du cours de test a été rendue : le Quiz et la Prüfung posent ses questions. */
export function ficheOuverteDeTest(): Evenement {
  return reponseDeTest(3599, 'fb000008', true, '2026-10-01', 'anticipee');
}

export function examenDeTest(n: number, note: number, jour: string): Evenement {
  return {
    id: idDeTest(n),
    cours: 'cs000001',
    unite: 'ey000001',
    type: 'examen',
    resultat: { points: 15, questions: 20, note, minutes: 15, chapitres: 2 },
    repondu_a: `${jour}T08:${sur2(Math.floor(n / 60))}:${sur2(n % 60)}.000+02:00`,
    appareil: APPAREIL_DE_TEST,
    v: 1,
  };
}

/** Quatre réponses justes de suite, le 10/10/2026 : les unités données sont en boîte 4, donc sûres. */
export function sures(depart: number, ids: string[]): Evenement[] {
  return ids.flatMap((id, n) =>
    [0, 1, 2, 3].map((k) => reponseDeTest(depart + n * 4 + k, id, true, '2026-10-10')),
  );
}
