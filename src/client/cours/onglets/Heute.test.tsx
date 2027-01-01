// @vitest-environment happy-dom
import { createHash } from 'node:crypto';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CHAPITRE_1,
  CHAPITRE_2,
  coursAvecChampsDeCarte,
  coursServiDeTest,
} from '../../../domaine/cours/cours.fixture.js';
import { type CoursServi, memoireDuCours } from '../../../domaine/cours/servi.js';
import type { Evenement } from '../../../domaine/journal/evenement.js';
import { type SensChoisi, unitesDuChoix } from '../../../domaine/seances/cartes.js';
import {
  duesDuJour,
  type Posable,
  posablesDuCours,
  type SeanceDuJour,
  TAILLE_DE_SEANCE,
} from '../../../domaine/seances/heute.js';
import { neuvesDuJour } from '../../../domaine/seances/neuves.js';
import { departDuPlanning, planningDuCours } from '../../../domaine/seances/planning.js';
import { capaciteDuJour } from '../../../domaine/seances/portion.js';
import { revisionsDuJour } from '../../../domaine/seances/revisions.js';
import { modulesDesPosables } from '../../../domaine/seances/semestre.js';
import {
  AUJOURDHUI_DE_TEST,
  contexteDeTest,
  FICHES_RENDUES,
  rendreDansLeCours,
  rendreDansUnCoursVivant,
  reponseDeTest,
} from '../contexte-cours.fixture.js';
import {
  type ContexteCours,
  ContexteDuCours,
  etatDOngletSur,
  type PredicatsDeSeance,
  seanceDansLaMemoire,
} from '../contexte-cours.js';
import { heuteEnCours } from '../seances-en-cours.js';
import { formater, TEXTES_COURS } from '../textes-cours.js';
import { cleDuJour, type EtatDeHeute, Heute, questionDe } from './Heute.js';
import { boutons, choisir, cliquer, progression, texteDe } from './onglets.fixture.js';
import type { EtatDuPretest } from './PretestDeHeute.js';

afterEach(cleanup);

const t = TEXTES_COURS.de;

// Les unités du cours de test dont les tests parlent (données factices, écrites à la main).
const HERZ = 'c1000001';
const LEBER = 'c1000002';
const NIERE = 'c1000003';
const GASTRITIS = 'w0000001';
const MITTE = 'q0000002';
const ARTIKEL = 'e1000001';
const QCM = 'fb000007';

const IL_Y_A_UNE_SEMAINE = '2026-10-10';
const JOURS_DE_LA_SEMAINE = 7;

/** Les unités manquées il y a une semaine : à revoir aujourd'hui. */
function manquees(...unites: string[]) {
  return unites.map((unite, n) => reponseDeTest(n, unite, false, IL_Y_A_UNE_SEMAINE));
}

function coursSans(...types: CoursServi['modules'][number]['type'][]): CoursServi {
  const servi = coursServiDeTest();
  return { ...servi, modules: servi.modules.filter((module) => !types.includes(module.type)) };
}

function coursAvecNouvelles(nouvelles: number): CoursServi {
  const servi = coursServiDeTest();
  return { ...servi, leitner: { ...servi.leitner, nouvellesParSeance: nouvelles } };
}

/** Un contexte à la mémoire donnée, au hasard constant : « zerlegen », et le premier tirage. */
function contexteDe(
  options: {
    cours?: CoursServi;
    evenements?: Evenement[];
    memoire?: Map<string, unknown>;
    aujourdhui?: string;
  } = {},
): ContexteCours {
  const contexte = contexteDeTest(options);
  contexte.hasard = () => 0;
  return contexte;
}

/** Le contexte, avec ce chapitre choisi dans Karteikarten. */
function avecChapitre(contexte: ContexteCours, chapitre: string): ContexteCours {
  contexte.preferences = {
    ...contexte.preferences,
    cartes: { ...contexte.preferences.cartes, chapitre, saisie: false },
  };
  return contexte;
}

/** Le contexte d'une personne qui n'a pas de temps : la journée ne donne aucune carte neuve. */
function sansTemps(contexte: ContexteCours): ContexteCours {
  const { rythme } = contexte.preferences;
  contexte.preferences = { ...contexte.preferences, rythme: { ...rythme, temps: 0 } };
  return contexte;
}

function posable(contexte: ContexteCours, id: string): Posable {
  const trouve = posablesDuCours(contexte.cours).find((p) => p.id === id);
  if (trouve === undefined) throw new Error(`Aucun posable ${id}`);
  return trouve;
}

function sensDe(contexte: ContexteCours, id: string): string | undefined {
  return contexte.cours.unites.find((unite) => unite.id === id)?.sens;
}

/** La clé qu'aurait la séance du contexte : les dues, les neuves du jour, le quota. */
function cleDe(contexte: ContexteCours): string {
  const posables = posablesDuCours(contexte.cours);
  const dues = duesDuJour(posables, contexte.etats, contexte.aujourdhui);
  const { chapitre, sens } = contexte.preferences.cartes;
  const { but, temps } = contexte.preferences.rythme;
  const choisi = { but, capacite: capaciteDuJour(temps ?? 30) };
  const planning = planningDuCours(contexte.cours.cours);
  const lu =
    planning === undefined
      ? undefined
      : {
          planning,
          depart: departDuPlanning(contexte.evenements, contexte.aujourdhui),
          examen: memoireDuCours(contexte.cours.cours)?.examen,
        };
  const journal = {
    etats: contexte.etats,
    evenements: contexte.evenements,
    aujourdhui: contexte.aujourdhui,
  };
  const neuves = neuvesDuJour(contexte.cours, posables, journal, { chapitre, sens }, choisi, lu);
  const revisions =
    lu === undefined
      ? undefined
      : revisionsDuJour(posables, modulesDesPosables(contexte.cours), journal, lu);
  return cleDuJour(contexte.aujourdhui, dues, neuves.candidates, neuves.quota, revisions);
}

/** La mémoire de l'onglet, amorcée avec une file écrite à la main : le premier élément est posé. */
function amorcer(contexte: ContexteCours, memoire: Map<string, unknown>, ids: string[]): void {
  const file = ids.map((id) => posable(contexte, id));
  const seance: SeanceDuJour = { file, revenus: [], manques: [], faites: 0, justes: 0 };
  const etat: EtatDeHeute = {
    cle: cleDe(contexte),
    seance,
    question: questionDe(file[0], contexte.cours, contexte.hasard, contexte.etats),
    repondue: null,
  };
  memoire.set('heute', etat);
}

/** Une séance d'une seule carte, Herz, posée sur l'écran. */
function poserLaCarteSeule(): { contexte: ContexteCours; memoire: Map<string, unknown> } {
  const memoire = new Map<string, unknown>();
  const contexte = contexteDe({ memoire });
  amorcer(contexte, memoire, [HERZ]);
  rendreDansLeCours(<Heute />, contexte);
  return { contexte, memoire };
}

function etatGarde(memoire: Map<string, unknown>): EtatDeHeute {
  return memoire.get('heute') as EtatDeHeute;
}

function fileDe(memoire: Map<string, unknown>): string[] {
  return etatGarde(memoire).seance.file.map(({ id }) => id);
}

function sensDuMorpheme(contexte: ContexteCours, id: string): string {
  return contexte.cours.morphologie?.morphemes.find((m) => m.id === id)?.sens ?? '';
}

/** Le cours de test, avec ces champs de manifeste en plus (planning, mémoire). */
function coursAvec(champs: { planning?: unknown; memoire?: unknown }): CoursServi {
  return { ...coursServiDeTest(), ...champs };
}

const SEMAINES = {
  etapes: [
    { titre: 'Woche 1', semaine: 1, modules: [CHAPITRE_1] },
    { titre: 'Woche 2', semaine: 2, modules: [CHAPITRE_2] },
  ],
};

/** Une étape 2 datée du 18/10, le lendemain du jour de test. */
const SEANCES = {
  etapes: [
    { titre: 'Tag 1', seance: '2026-10-17', modules: [CHAPITRE_1] },
    { titre: 'Tag 2', seance: '2026-10-18', modules: [CHAPITRE_2] },
  ],
};

/** Un événement plus ancien, sur une unité hors du cours : seul le départ du planning change. */
const PLUS_ANCIEN = reponseDeTest(0, 'zz000000', true, IL_Y_A_UNE_SEMAINE);

function duChapitre(contexte: ContexteCours, chapitre: string): Set<string> {
  return new Set(unitesDuChoix(contexte.cours, chapitre, 'mix').map(({ id }) => id));
}

function memoireAvecExamen(examen: string) {
  return { algorithme: 'fsrs', retention: 0.9, examen };
}

const COMPTE_A_REBOURS = /Prüfung/;

/** Les trois écrans de l'onglet, chacun posé sur le cours donné, et le journal s'il y en a un. */
const ECRANS: Record<string, (cours: CoursServi, evenements?: Evenement[]) => void> = {
  seance: (cours, evenements) => rendreDansLeCours(<Heute />, contexteDe({ cours, evenements })),
  fin: (cours, evenements) => {
    const memoire = new Map<string, unknown>();
    const contexte = contexteDe({ cours, memoire, evenements });
    amorcer(contexte, memoire, [HERZ]);
    rendreDansLeCours(<Heute />, contexte);
    cliquer(t.cartes_retourner);
    cliquer(t.cartes_su);
    expect(screen.getByRole('heading', { name: t.heute_fin })).toBeTruthy();
  },
  rien: (cours, evenements) => {
    rendreDansLeCours(<Heute />, sansTemps(contexteDe({ cours, evenements })));
    expect(screen.getByRole('heading', { name: t.heute_rien })).toBeTruthy();
  },
};

/** Une empreinte courte d'un texte long : de quoi figer une clé et une file dans un test. */
function empreinte(texte: string): string {
  return createHash('sha1').update(texte).digest('hex').slice(0, 12);
}

const SANS_PLANNING: [string, () => Evenement[], string, { cle: string; file: string }][] = [
  ['compte_neuf', () => [], 'tous', { cle: 'd9b0d46df168', file: 'b90f25849d08' }],
  [
    'quelques_cartes_vues',
    () => [
      reponseDeTest(1, HERZ, true, '2026-10-16'),
      reponseDeTest(2, LEBER, true, '2026-10-17'),
      reponseDeTest(3, GASTRITIS, true, '2026-10-17'),
    ],
    'tous',
    { cle: '1abf42b4100b', file: '68a3b7fa330c' },
  ],
  [
    'des_dues_et_un_chapitre',
    () => manquees(HERZ, LEBER, GASTRITIS, MITTE),
    CHAPITRE_2,
    { cle: 'f02a78068df1', file: '2a5b389949a9' },
  ],
];

/** Joue une séance d'une seule carte, sue : l'écran de fin est affiché. */
function finirLaSeanceDeHerz(contexte: ContexteCours, memoire: Map<string, unknown>): void {
  amorcer(contexte, memoire, [HERZ]);
  rendreDansUnCoursVivant(<Heute />, contexte);

  cliquer(t.cartes_retourner);
  cliquer(t.cartes_su);

  expect(screen.getByRole('heading', { name: t.heute_fin })).toBeTruthy();
}

describe('Heute', () => {
  it('une_file_melee_pose_chaque_element_a_la_maniere_de_son_onglet', () => {
    const memoire = new Map<string, unknown>();
    const contexte = contexteDe({ memoire });
    amorcer(contexte, memoire, [HERZ, GASTRITIS, MITTE, ARTIKEL, QCM]);
    rendreDansLeCours(<Heute />, contexte);
    expect(progression()).toContain('Heute: 0 gemacht, noch 5');

    // Une carte : elle se retourne, puis se juge.
    expect(document.querySelector('.card .front')?.textContent).toBe('Herz');
    cliquer(t.cartes_retourner);
    cliquer(t.cartes_su);
    expect(contexte.enregistrer).toHaveBeenLastCalledWith(HERZ, true, 'retournee');

    // Un mot : chaque partie se nomme, et le mot s'enregistre à la dernière.
    const mot = contexte.cours.morphologie?.mots.find(({ id }) => id === GASTRITIS);
    expect(mot).toBeDefined();
    for (const segment of mot?.segments ?? []) {
      expect(contexte.enregistrer).not.toHaveBeenCalledWith(
        GASTRITIS,
        expect.anything(),
        expect.anything(),
      );
      choisir(sensDuMorpheme(contexte, segment.morpheme));
    }
    expect(contexte.enregistrer).toHaveBeenLastCalledWith(GASTRITIS, true, 'choix');
    cliquer(t.suivante);

    // Un point de schéma : on le nomme parmi les propositions.
    choisir('Mitte');
    expect(contexte.enregistrer).toHaveBeenLastCalledWith(MITTE, true, 'choix');
    cliquer(t.suivante);

    // Un exercice à options.
    choisir('der');
    expect(contexte.enregistrer).toHaveBeenLastCalledWith(ARTIKEL, true, 'choix');
    cliquer(t.suivante);

    // Une question fermée de fiche.
    choisir('über dem Mass');
    expect(contexte.enregistrer).toHaveBeenLastCalledWith(QCM, true, 'choix');
    expect(contexte.enregistrer).toHaveBeenCalledTimes(5);
    cliquer(t.suivante);

    expect(screen.getByRole('heading', { name: t.heute_fin })).toBeTruthy();
    expect(
      screen.getByText(new RegExp(formater(t.heute_resultat, { justes: 5, faites: 5 }))),
    ).toBeTruthy();
  });

  it('un_exercice_a_saisie_se_pose_comme_dans_son_onglet', () => {
    const memoire = new Map<string, unknown>();
    const contexte = contexteDe({ memoire });
    amorcer(contexte, memoire, ['e2000001']);
    rendreDansLeCours(<Heute />, contexte);

    fireEvent.input(screen.getByLabelText(t.exercices_antwort), { target: { value: 'Musteri' } });
    fireEvent.submit(document.querySelector('form.typed') as HTMLFormElement);

    expect(contexte.enregistrer).toHaveBeenCalledTimes(1);
    expect(contexte.enregistrer).toHaveBeenCalledWith('e2000001', true, 'saisie');
  });

  it('une_carte_inverse_tapee_est_enregistree_avec_le_mode_saisie', () => {
    const memoire = new Map<string, unknown>();
    const contexte = contexteDe({ memoire });
    contexte.preferences = {
      ...contexte.preferences,
      cartes: { ...contexte.preferences.cartes, saisie: true },
    };
    amorcer(contexte, memoire, [`${HERZ}:inverse`]);
    rendreDansLeCours(<Heute />, contexte);

    fireEvent.input(screen.getByLabelText(t.cartes_saisie_etiquette), {
      target: { value: 'Herz' },
    });
    cliquer(t.cartes_verifier);
    cliquer(t.cartes_suivante);

    expect(contexte.enregistrer).toHaveBeenCalledExactlyOnceWith(`${HERZ}:inverse`, true, 'saisie');
  });

  it('la_premiere_reponse_jugee_fait_deja_une_seance_en_cours', () => {
    const memoire = new Map<string, unknown>();
    const contexte = contexteDe({ memoire });
    amorcer(contexte, memoire, [QCM, HERZ]);
    rendreDansLeCours(<Heute />, contexte);
    expect(heuteEnCours(etatGarde(memoire))).toBe(false);

    choisir('über dem Mass');

    // La file n'a pas encore avancé : seul le verdict en attente la tient.
    expect(etatGarde(memoire).seance.faites).toBe(0);
    expect(etatGarde(memoire).repondue).toBe(true);
    expect(heuteEnCours(etatGarde(memoire))).toBe(true);

    cliquer(t.suivante);

    expect(etatGarde(memoire).seance.faites).toBe(1);
    expect(etatGarde(memoire).repondue).toBeNull();
    expect(heuteEnCours(etatGarde(memoire))).toBe(true);
  });

  it('une_reponse_est_un_seul_geste_d_ecriture', () => {
    const memoire = new Map<string, unknown>();
    const contexte = contexteDe({ memoire });
    amorcer(contexte, memoire, [ARTIKEL, HERZ]);
    rendreDansLeCours(<Heute />, contexte);

    // Un mauvais choix : la réponse et son verdict s'écrivent ensemble.
    choisir('die');

    const apres = etatGarde(memoire);
    expect(apres.repondue).toBe(false);
    expect(apres.question).toEqual({
      genre: 'exercice',
      reponse: { juste: false, donnee: 'die' },
    });
    expect(contexte.enregistrer).toHaveBeenCalledTimes(1);
    expect(contexte.enregistrer).toHaveBeenCalledWith(ARTIKEL, false, 'choix');

    // La suite d'une faute : l'exercice va en fin de file, une fois.
    cliquer(t.suivante);

    expect(fileDe(memoire)).toEqual([HERZ, ARTIKEL]);
    expect(etatGarde(memoire).seance.revenus).toEqual([ARTIKEL]);
    expect(etatGarde(memoire).repondue).toBeNull();
  });

  it('une_carte_repondue_ailleurs_avant_le_premier_geste_sort_de_la_file', () => {
    const memoire = new Map<string, unknown>();
    const avant = contexteDe({ memoire, evenements: manquees(HERZ, LEBER) });
    rendreDansLeCours(<Heute />, avant);
    expect(fileDe(memoire).slice(0, 2).sort()).toEqual([HERZ, LEBER]);
    expect(progression()).toContain(`${formater(t.heute_compte, { dues: 2, neues: 13 })}`);
    cleanup();

    // Herz est répondue dans un autre onglet : elle n'est plus due.
    const evenements = [
      ...manquees(HERZ, LEBER),
      reponseDeTest(10, HERZ, true, AUJOURDHUI_DE_TEST),
    ];
    const apres = contexteDe({ memoire, evenements });
    rendreDansLeCours(<Heute />, apres);

    expect(fileDe(memoire)).not.toContain(HERZ);
    expect(fileDe(memoire)[0]).toBe(LEBER);
    expect(progression()).toContain(formater(t.heute_compte, { dues: 1, neues: 13 }));
  });

  it('apres_une_premiere_reponse_la_file_ne_suit_plus_le_journal', () => {
    const memoire = new Map<string, unknown>();
    const contexte = contexteDe({ memoire, evenements: manquees(HERZ, LEBER) });
    // La file est écrite à la main : Herz d'abord.
    amorcer(contexte, memoire, [HERZ, LEBER]);
    rendreDansLeCours(<Heute />, contexte);
    cliquer(t.cartes_retourner);
    cliquer(t.cartes_su);
    const garde = etatGarde(memoire);
    expect(fileDe(memoire)).toEqual([LEBER]);
    cleanup();

    // Leber est répondue ailleurs : la séance déjà commencée la garde.
    const evenements = [
      ...manquees(HERZ, LEBER),
      reponseDeTest(10, LEBER, true, AUJOURDHUI_DE_TEST),
    ];
    rendreDansLeCours(<Heute />, contexteDe({ memoire, evenements }));

    expect(etatGarde(memoire).seance).toBe(garde.seance);
    expect(fileDe(memoire)).toEqual([LEBER]);
  });

  it('la_ligne_compte_les_reponses_du_jour_deja_donnees_et_montre_une_barre', () => {
    // Deux réponses données ce jour-là avant la séance (un rechargement, un autre onglet) : la
    // ligne ne repart pas de zéro, et la barre avance d'autant (U1, partie D).
    const ceJour = (n: number, unite: string) =>
      reponseDeTest(100 + n, unite, true, `${AUJOURDHUI_DE_TEST}T07:0${n}:00.000Z`);
    const memoire = new Map<string, unknown>();
    const contexte = contexteDe({
      memoire,
      evenements: [...manquees(HERZ, LEBER), ceJour(1, GASTRITIS), ceJour(2, MITTE)],
    });
    amorcer(contexte, memoire, [HERZ, LEBER]);
    rendreDansLeCours(<Heute />, contexte);

    expect(progression()).toContain('Heute: 2 gemacht, noch 2');
    const barre = document.querySelector('progress.avance') as HTMLProgressElement;
    expect([barre.value, barre.max]).toEqual([2, 4]);
    expect(document.querySelector('.progressline strong')?.textContent).toBe(
      'Heute: 2 gemacht, noch 2',
    );

    cliquer(t.cartes_retourner);
    cliquer(t.cartes_su);
    expect(progression()).toContain('Heute: 3 gemacht, noch 1');
    const apres = document.querySelector('progress.avance') as HTMLProgressElement;
    expect([apres.value, apres.max]).toEqual([3, 4]);
  });

  it('une_faute_remet_l_element_en_fin_une_fois_puis_la_seance_finit', async () => {
    const { contexte } = poserLaCarteSeule();

    cliquer(t.cartes_retourner);
    cliquer(t.cartes_pas_su);

    // Elle revient une fois : la file compte toujours un élément, la carte est à neuf.
    expect(progression()).toContain('Heute: 1 gemacht, noch 1');
    expect(contexte.finDeSeance).not.toHaveBeenCalled();
    cliquer(t.cartes_retourner);
    cliquer(t.cartes_pas_su);

    expect(contexte.enregistrer).toHaveBeenCalledTimes(2);
    expect(contexte.enregistrer).toHaveBeenNthCalledWith(1, HERZ, false, 'retournee');
    expect(contexte.enregistrer).toHaveBeenNthCalledWith(2, HERZ, false, 'retournee');
    expect(screen.getByRole('heading', { name: t.heute_fin })).toBeTruthy();
    expect(
      screen.getByText(new RegExp(formater(t.heute_resultat, { justes: 0, faites: 1 }))),
    ).toBeTruthy();
    // La synchronisation attend que la dernière réponse soit rangée.
    await waitFor(() => expect(contexte.finDeSeance).toHaveBeenCalledTimes(1));
  });

  it('la_fin_dit_le_resultat_et_propose_la_suivante_quand_il_reste_des_dues', () => {
    const memoire = new Map<string, unknown>();
    const contexte = contexteDe({ memoire, evenements: manquees(HERZ, LEBER) });
    finirLaSeanceDeHerz(contexte, memoire);
    expect(
      screen.getByText(new RegExp(formater(t.heute_resultat, { justes: 1, faites: 1 }))),
    ).toBeTruthy();
    expect(screen.getByText(new RegExp(formater(t.heute_reste, { n: 1 })))).toBeTruthy();

    cliquer(t.heute_encore);

    // Une séance neuve d'après l'état du moment : Leber, encore due, d'abord.
    expect(screen.queryByRole('heading', { name: t.heute_fin })).toBeNull();
    expect(fileDe(memoire)[0]).toBe(LEBER);
    expect(etatGarde(memoire).seance.faites).toBe(0);
    // La ligne garde la réponse de la séance d'avant : le compte est celui du jour (U1, partie D).
    expect(progression()).toContain('Heute: 1 gemacht');
  });

  it('un_contenu_neuf_en_attente_prend_effet_a_la_seance_suivante', () => {
    // C'est lui qui recompose l'onglet : la séance d'avant n'en compose pas une sur l'ancien (H1-D5).
    const memoire = new Map<string, unknown>();
    const contexte = contexteDe({ memoire, evenements: manquees(HERZ, LEBER) });
    contexte.prendreLeContenuNeuf = vi.fn(() => true);
    finirLaSeanceDeHerz(contexte, memoire);
    expect(contexte.prendreLeContenuNeuf).not.toHaveBeenCalled();
    const finie = etatGarde(memoire).seance;

    cliquer(t.heute_encore);

    expect(contexte.prendreLeContenuNeuf).toHaveBeenCalledTimes(1);
    expect(etatGarde(memoire).seance).toBe(finie);
  });

  it('la_fin_sans_rien_de_du_dit_la_journee_faite_et_a_demain_sans_bouton', () => {
    const memoire = new Map<string, unknown>();
    // La fiche du cours de test est rendue, et il n'a pas de plan : la fin n'a rien à proposer
    // (U2-D31, dans `HeuteSuite.test.tsx`).
    const contexte = sansTemps(contexteDe({ memoire }));
    contexte.saisies = { ...contexte.saisies, fiches: FICHES_RENDUES };
    finirLaSeanceDeHerz(contexte, memoire);
    expect(screen.getByText(t.heute_fertig)).toBeTruthy();
    expect(screen.getByText(t.heute_rien_suite)).toBeTruthy();
    expect(screen.queryByText(/Noch \d+ fällig/)).toBeNull();
    expect(t.heute_fertig).toContain('Bis morgen!');
    // La journée s'arrête là (M16-D6) : ni ronde de plus, ni envoi vers l'aperçu. Seuls des réglages
    // repliés ont encore un bouton, et l'invitation à installer, tout en bas, qui n'est pas de la
    // séance (U2-D29), et l'annulation de la dernière réponse (U4-D10).
    const boutons = screen
      .queryAllByRole('button')
      .filter((b) => b.closest('details, .installer') === null)
      .map((b) => b.getAttribute('aria-label'));
    expect(boutons).toEqual([t.annuler_nom]);
  });

  it('le_resultat_dit_le_premier_coup_et_a_part_ce_qui_est_juste_au_retour', () => {
    const { contexte } = poserLaCarteSeule();

    cliquer(t.cartes_retourner);
    cliquer(t.cartes_pas_su);
    cliquer(t.cartes_retourner);
    cliquer(t.cartes_su);

    expect(contexte.enregistrer).toHaveBeenCalledTimes(2);
    expect(screen.getByText(/^0 von 1 auf Anhieb richtig\. 1 beim zweiten Mal\./)).toBeTruthy();
  });

  it('l_ecran_de_fin_n_attend_pas_le_rangement_pour_les_dues', async () => {
    const memoire = new Map<string, unknown>();
    const contexte = contexteDe({ memoire, evenements: manquees(HERZ, LEBER) });
    // Le rangement de la réponse est en cours : le journal montre encore Herz comme due.
    let ranger: (rangee: boolean) => void = () => undefined;
    contexte.enregistrer = vi.fn(
      () =>
        new Promise<boolean>((resolve) => {
          ranger = resolve;
        }),
    );
    amorcer(contexte, memoire, [HERZ]);
    rendreDansLeCours(<Heute />, contexte);

    cliquer(t.cartes_retourner);
    cliquer(t.cartes_su);

    expect(screen.getByRole('heading', { name: t.heute_fin })).toBeTruthy();
    expect(screen.getByText(new RegExp(formater(t.heute_reste, { n: 1 })))).toBeTruthy();
    expect(screen.queryByText(new RegExp(formater(t.heute_reste, { n: 2 })))).toBeNull();
    expect(contexte.enregistrer).toHaveBeenCalledTimes(1);
    expect(contexte.finDeSeance).not.toHaveBeenCalled();
    ranger(true);
    await waitFor(() => expect(contexte.finDeSeance).toHaveBeenCalledTimes(1));
  });

  it('le_lendemain_une_application_restee_ouverte_compose_une_seance_neuve', () => {
    const memoire = new Map<string, unknown>();
    const hier = contexteDe({ memoire });
    amorcer(hier, memoire, [HERZ]);
    rendreDansLeCours(<Heute />, hier);
    cliquer(t.cartes_retourner);
    cliquer(t.cartes_su);
    expect(screen.getByRole('heading', { name: t.heute_fin })).toBeTruthy();
    cleanup();

    rendreDansLeCours(<Heute />, contexteDe({ memoire, aujourdhui: '2026-10-18' }));

    expect(screen.queryByRole('heading', { name: t.heute_fin })).toBeNull();
    expect(etatGarde(memoire).cle.startsWith('2026-10-18|')).toBe(true);
    expect(etatGarde(memoire).seance.file.length).toBeGreaterThan(0);
    expect(etatGarde(memoire).seance.faites).toBe(0);
  });

  /* L'arrêt de la séance du jour (M12-D2 à M12-D5). */

  it('le_lien_d_arret_vient_apres_la_premiere_reponse', () => {
    const memoire = new Map<string, unknown>();
    const contexte = contexteDe({ memoire });
    amorcer(contexte, memoire, [HERZ, LEBER]);
    rendreDansLeCours(<Heute />, contexte);
    expect(screen.queryByRole('button', { name: t.heute_arreter })).toBeNull();
    expect(screen.queryByText(t.heute_arreter_suite)).toBeNull();

    cliquer(t.cartes_retourner);
    cliquer(t.cartes_su);

    expect(screen.getByRole('button', { name: t.heute_arreter })).toBeTruthy();
    expect(screen.getByText(t.heute_arreter_suite)).toBeTruthy();
  });

  it('le_lien_d_arret_parait_des_le_premier_verdict', () => {
    const memoire = new Map<string, unknown>();
    const contexte = contexteDe({ memoire });
    amorcer(contexte, memoire, [QCM, HERZ]);
    rendreDansLeCours(<Heute />, contexte);
    expect(screen.queryByRole('button', { name: t.heute_arreter })).toBeNull();

    choisir('über dem Mass');

    expect(etatGarde(memoire).seance.faites).toBe(0);
    expect(screen.getByRole('button', { name: t.heute_arreter })).toBeTruthy();
  });

  it('arreter_mene_a_l_ecran_de_fin_sans_rien_ecrire', () => {
    const memoire = new Map<string, unknown>();
    const contexte = contexteDe({ memoire });
    amorcer(contexte, memoire, [HERZ, LEBER, NIERE]);
    rendreDansLeCours(<Heute />, contexte);
    cliquer(t.cartes_retourner);
    cliquer(t.cartes_su);

    cliquer(t.heute_arreter);

    expect(contexte.enregistrer).toHaveBeenCalledExactlyOnceWith(HERZ, true, 'retournee');
    expect(screen.getByRole('heading', { name: t.heute_arretee })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: t.heute_fin })).toBeNull();
    expect(
      screen.getByText(new RegExp(formater(t.heute_resultat, { justes: 1, faites: 1 }))),
    ).toBeTruthy();
    expect(screen.getByText(new RegExp(formater(t.heute_laisses_n, { n: 2 })))).toBeTruthy();
    expect(screen.queryByText(/Noch \d+ fällig/)).toBeNull();
    expect(screen.getByRole('button', { name: t.heute_encore })).toBeTruthy();
    expect(etatGarde(memoire).seance.file).toEqual([]);
    expect(etatGarde(memoire).arretee).toBe(2);
    expect(etatGarde(memoire).question).toBeNull();
  });

  it('arreter_avec_un_seul_element_laisse_le_dit_au_singulier', () => {
    const memoire = new Map<string, unknown>();
    const contexte = contexteDe({ memoire });
    amorcer(contexte, memoire, [HERZ, LEBER]);
    rendreDansLeCours(<Heute />, contexte);
    cliquer(t.cartes_retourner);
    cliquer(t.cartes_su);

    cliquer(t.heute_arreter);

    expect(screen.getByText(new RegExp(t.heute_laisses_1))).toBeTruthy();
    expect(screen.queryByText(/Die übrigen/)).toBeNull();
  });

  it('arreter_une_tete_jugee_compte_sa_reponse', () => {
    const memoire = new Map<string, unknown>();
    const contexte = contexteDe({ memoire });
    amorcer(contexte, memoire, [QCM, HERZ]);
    rendreDansLeCours(<Heute />, contexte);
    choisir('über dem Mass');

    cliquer(t.heute_arreter);

    expect(contexte.enregistrer).toHaveBeenCalledExactlyOnceWith(QCM, true, 'choix');
    expect(
      screen.getByText(new RegExp(formater(t.heute_resultat, { justes: 1, faites: 1 }))),
    ).toBeTruthy();
    expect(screen.getByText(new RegExp(t.heute_laisses_1))).toBeTruthy();
    expect(etatGarde(memoire).repondue).toBeNull();
    expect(etatGarde(memoire).rebelle).toBeUndefined();
  });

  it('arreter_apres_une_faute_compte_l_element_une_fois', () => {
    const memoire = new Map<string, unknown>();
    const contexte = contexteDe({ memoire });
    amorcer(contexte, memoire, [HERZ, LEBER]);
    rendreDansLeCours(<Heute />, contexte);
    cliquer(t.cartes_retourner);
    cliquer(t.cartes_pas_su);
    expect(fileDe(memoire)).toEqual([LEBER, HERZ]);

    cliquer(t.heute_arreter);

    expect(screen.getByText('0 von 1 auf Anhieb richtig.', { exact: false })).toBeTruthy();
    expect(screen.getByText(new RegExp(formater(t.heute_laisses_n, { n: 2 })))).toBeTruthy();
  });

  it('arreter_une_carte_a_saisir_jugee_range_sa_reponse', () => {
    const memoire = new Map<string, unknown>();
    const contexte = contexteDe({ memoire });
    contexte.preferences = {
      ...contexte.preferences,
      cartes: { ...contexte.preferences.cartes, saisie: true },
    };
    amorcer(contexte, memoire, [HERZ, `${HERZ}:inverse`, LEBER]);
    rendreDansLeCours(<Heute />, contexte);
    cliquer(t.cartes_retourner);
    cliquer(t.cartes_su);
    // La carte inverse est tapée fausse : le verdict est affiché, la réponse attend « Weiter ».
    fireEvent.input(screen.getByLabelText(t.cartes_saisie_etiquette), {
      target: { value: 'Xyz' },
    });
    cliquer(t.cartes_verifier);
    expect(contexte.enregistrer).toHaveBeenCalledTimes(1);

    cliquer(t.heute_arreter);

    expect(contexte.enregistrer).toHaveBeenCalledTimes(2);
    expect(contexte.enregistrer).toHaveBeenLastCalledWith(`${HERZ}:inverse`, false, 'saisie');
    expect(
      screen.getByText(new RegExp(formater(t.heute_resultat, { justes: 1, faites: 2 }))),
    ).toBeTruthy();
    // La carte manquée revient une fois, mais l'arrêt la laisse avec Leber.
    expect(screen.getByText(new RegExp(formater(t.heute_laisses_n, { n: 2 })))).toBeTruthy();
  });

  it('arreter_sans_rien_laisser_montre_la_fin', async () => {
    const memoire = new Map<string, unknown>();
    const contexte = contexteDe({ memoire });
    amorcer(contexte, memoire, [QCM]);
    rendreDansLeCours(<Heute />, contexte);
    choisir('über dem Mass');

    cliquer(t.heute_arreter);

    expect(etatGarde(memoire).arretee).toBeUndefined();
    expect(screen.getByRole('heading', { name: t.heute_fin })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: t.heute_arretee })).toBeNull();
    await waitFor(() => expect(contexte.finDeSeance).toHaveBeenCalledTimes(1));
    await new Promise((fin) => setTimeout(fin, 10));
    expect(contexte.finDeSeance).toHaveBeenCalledTimes(1);
  });

  it('arreter_synchronise_une_fois', async () => {
    const memoire = new Map<string, unknown>();
    const contexte = contexteDe({ memoire });
    amorcer(contexte, memoire, [HERZ, LEBER]);
    rendreDansLeCours(<Heute />, contexte);
    cliquer(t.cartes_retourner);
    cliquer(t.cartes_su);
    expect(contexte.finDeSeance).not.toHaveBeenCalled();

    cliquer(t.heute_arreter);

    await waitFor(() => expect(contexte.finDeSeance).toHaveBeenCalledTimes(1));
    await new Promise((fin) => setTimeout(fin, 10));
    expect(contexte.finDeSeance).toHaveBeenCalledTimes(1);
  });

  it('une_seance_arretee_ne_retient_plus_la_mise_a_jour', () => {
    const memoire = new Map<string, unknown>();
    const predicats: PredicatsDeSeance = new Map();
    const base = contexteDe({ memoire });
    amorcer(base, memoire, [HERZ, LEBER]);
    const contexte: ContexteCours = { ...base, useEtatDOnglet: etatDOngletSur(memoire, predicats) };
    rendreDansLeCours(<Heute />, contexte);
    cliquer(t.cartes_retourner);
    cliquer(t.cartes_su);
    expect(seanceDansLaMemoire(memoire, predicats)).toBe('journalisee');

    cliquer(t.heute_arreter);

    expect(seanceDansLaMemoire(memoire, predicats)).toBeNull();
  });

  it('apres_l_arret_la_prochaine_ronde_reprend_les_laisses', () => {
    const memoire = new Map<string, unknown>();
    const contexte = contexteDe({ memoire });
    amorcer(contexte, memoire, [HERZ, LEBER]);
    rendreDansUnCoursVivant(<Heute />, contexte);
    cliquer(t.cartes_retourner);
    cliquer(t.cartes_su);
    cliquer(t.heute_arreter);

    cliquer(t.heute_encore);

    // Leber, neuve et pas vue, revient ; Herz, découverte aujourd'hui, ne revient pas.
    expect(fileDe(memoire)).toContain(LEBER);
    expect(fileDe(memoire)).not.toContain(HERZ);
    expect(etatGarde(memoire).arretee).toBeUndefined();
    expect(etatGarde(memoire).seance.faites).toBe(0);
    // Le quota ne perd que la carte découverte : les neuves du jour moins une.
    expect(progression()).toContain(formater(t.heute_compte, { dues: 0, neues: 14 }));
  });

  it('une_seance_entamee_hier_se_recompose_aujourd_hui', () => {
    const memoire = new Map<string, unknown>();
    const hier = contexteDe({ memoire });
    amorcer(hier, memoire, [HERZ, LEBER, NIERE]);
    rendreDansLeCours(<Heute />, hier);
    cliquer(t.cartes_retourner);
    cliquer(t.cartes_su);
    expect(etatGarde(memoire).seance.faites).toBe(1);
    cleanup();

    rendreDansLeCours(<Heute />, contexteDe({ memoire, aujourdhui: '2026-10-18' }));

    expect(etatGarde(memoire).cle.startsWith('2026-10-18|')).toBe(true);
    expect(etatGarde(memoire).seance.faites).toBe(0);
    expect(etatGarde(memoire).seance.file.length).toBeGreaterThan(0);
  });

  it('une_seance_arretee_hier_se_recompose_aujourd_hui', () => {
    const memoire = new Map<string, unknown>();
    const hier = contexteDe({ memoire });
    amorcer(hier, memoire, [HERZ, LEBER]);
    rendreDansLeCours(<Heute />, hier);
    cliquer(t.cartes_retourner);
    cliquer(t.cartes_su);
    cliquer(t.heute_arreter);
    expect(etatGarde(memoire).arretee).toBe(1);
    cleanup();

    rendreDansLeCours(<Heute />, contexteDe({ memoire, aujourdhui: '2026-10-18' }));

    expect(screen.queryByRole('heading', { name: t.heute_arretee })).toBeNull();
    expect(etatGarde(memoire).arretee).toBeUndefined();
    expect(etatGarde(memoire).cle.startsWith('2026-10-18|')).toBe(true);
    expect(etatGarde(memoire).seance.file.length).toBeGreaterThan(0);
  });

  it('l_ecran_d_arret_dit_le_compte_a_rebours', () => {
    const memoire = new Map<string, unknown>();
    const contexte = contexteDe({
      memoire,
      cours: coursAvec({ memoire: memoireAvecExamen('2026-12-01') }),
    });
    amorcer(contexte, memoire, [HERZ, LEBER]);
    rendreDansLeCours(<Heute />, contexte);
    cliquer(t.cartes_retourner);
    cliquer(t.cartes_su);

    cliquer(t.heute_arreter);

    expect(screen.getByRole('heading', { name: t.heute_arretee })).toBeTruthy();
    expect(screen.getByText(COMPTE_A_REBOURS)).toBeTruthy();
  });

  it('le_lien_d_arret_parait_sous_le_verdict_d_une_carte_a_saisir', () => {
    const memoire = new Map<string, unknown>();
    const contexte = contexteDe({ memoire });
    contexte.preferences = {
      ...contexte.preferences,
      cartes: { ...contexte.preferences.cartes, saisie: true },
    };
    amorcer(contexte, memoire, [`${HERZ}:inverse`, LEBER]);
    rendreDansLeCours(<Heute />, contexte);
    expect(screen.queryByRole('button', { name: t.heute_arreter })).toBeNull();

    fireEvent.input(screen.getByLabelText(t.cartes_saisie_etiquette), {
      target: { value: 'Herz' },
    });
    cliquer(t.cartes_verifier);

    expect(screen.getByRole('button', { name: t.heute_arreter })).toBeTruthy();
  });

  it('un_verdict_affiche_a_minuit_reste_jusqu_a_la_suite', () => {
    const memoire = new Map<string, unknown>();
    const hier = contexteDe({ memoire });
    amorcer(hier, memoire, [QCM, HERZ]);
    rendreDansLeCours(<Heute />, hier);
    choisir('über dem Mass');
    const cleDHier = etatGarde(memoire).cle;
    cleanup();

    rendreDansLeCours(<Heute />, contexteDe({ memoire, aujourdhui: '2026-10-18' }));

    expect(etatGarde(memoire).cle).toBe(cleDHier);
    expect(etatGarde(memoire).repondue).toBe(true);

    cliquer(t.suivante);

    expect(etatGarde(memoire).cle.startsWith('2026-10-18|')).toBe(true);
    expect(etatGarde(memoire).seance.faites).toBe(0);
  });

  it('le_verdict_d_une_carte_a_saisir_affiche_a_minuit_reste_jusqu_a_la_suite', () => {
    const memoire = new Map<string, unknown>();
    const hier = contexteDe({ memoire });
    hier.preferences = {
      ...hier.preferences,
      cartes: { ...hier.preferences.cartes, saisie: true },
    };
    amorcer(hier, memoire, [`${HERZ}:inverse`, LEBER]);
    rendreDansLeCours(<Heute />, hier);
    fireEvent.input(screen.getByLabelText(t.cartes_saisie_etiquette), {
      target: { value: 'Herz' },
    });
    cliquer(t.cartes_verifier);
    const cleDHier = etatGarde(memoire).cle;
    cleanup();

    const demain = contexteDe({ memoire, aujourdhui: '2026-10-18' });
    demain.preferences = hier.preferences;
    rendreDansLeCours(<Heute />, demain);

    expect(etatGarde(memoire).cle).toBe(cleDHier);
    cliquer(t.cartes_suivante);

    expect(demain.enregistrer).toHaveBeenCalledExactlyOnceWith(`${HERZ}:inverse`, true, 'saisie');
    expect(etatGarde(memoire).cle.startsWith('2026-10-18|')).toBe(true);
  });

  it('le_lien_d_arret_en_francais', () => {
    const fr = TEXTES_COURS.fr;
    const memoire = new Map<string, unknown>();
    const contexte = contexteDe({ memoire });
    contexte.t = fr;
    amorcer(contexte, memoire, [HERZ, LEBER, NIERE]);
    rendreDansLeCours(<Heute />, contexte);
    cliquer(fr.cartes_retourner);
    cliquer(fr.cartes_su);
    expect(screen.getByText(fr.heute_arreter_suite)).toBeTruthy();

    cliquer('Arrêter pour aujourd’hui');

    expect(screen.getByRole('heading', { name: fr.heute_arretee })).toBeTruthy();
    expect(screen.getByText(new RegExp(formater(fr.heute_laisses_n, { n: 2 })))).toBeTruthy();
  });

  it('une_carte_neuve_repondue_ailleurs_avant_le_premier_geste_sort_de_la_file', () => {
    const memoire = new Map<string, unknown>();
    rendreDansLeCours(<Heute />, contexteDe({ memoire }));
    const neuve = fileDe(memoire)[0];
    cleanup();

    // La carte neuve est répondue juste dans un autre onglet : elle n'est ni neuve ni due.
    const evenements = [reponseDeTest(10, neuve, true, AUJOURDHUI_DE_TEST)];
    rendreDansLeCours(<Heute />, contexteDe({ memoire, evenements }));

    expect(fileDe(memoire)).not.toContain(neuve);
  });

  it('le_stock_du_premier_jour_la_file_garde_vingt_et_l_en_tete_dit_toutes_les_dues', () => {
    const contexte = contexteDe();
    const ids = posablesDuCours(contexte.cours).map(({ id }) => id);
    expect(ids.length).toBeGreaterThan(TAILLE_DE_SEANCE);
    const evenements = manquees(...ids);
    rendreDansLeCours(<Heute />, contexteDe({ evenements }));

    expect(progression()).toBe(
      `${formater(t.heute_progression, {
        faites: 0,
        restantes: TAILLE_DE_SEANCE,
      })} · ${formater(t.heute_compte, { dues: ids.length, neues: 0 })}`,
    );
  });

  it('rien_de_du_ni_de_neuf_l_ecran_le_dit_et_mene_a_l_apercu', () => {
    const contexte = contexteDe({ cours: coursAvecNouvelles(0) });
    rendreDansLeCours(<Heute />, contexte);

    expect(screen.getByRole('heading', { name: t.heute_rien })).toBeTruthy();
    expect(screen.getByText(t.heute_rien_suite)).toBeTruthy();
    expect(screen.queryByRole('heading', { name: t.heute_fin })).toBeNull();

    cliquer(t.heute_vers_apercu);

    expect(contexte.aller).toHaveBeenCalledWith('apercu');
  });

  it('un_cours_sans_module_qui_se_pose_a_le_meme_ecran_sans_erreur', () => {
    const contexte = contexteDe({
      cours: coursSans('cartes', 'morphologie', 'schema', 'exercices', 'feuille'),
    });
    rendreDansLeCours(<Heute />, contexte);

    expect(screen.getByRole('heading', { name: t.heute_rien })).toBeTruthy();
    cliquer(t.heute_vers_apercu);
    expect(contexte.aller).toHaveBeenCalledWith('apercu');
  });

  it('le_compte_dit_les_dues_du_moment_et_les_cartes_neuves_de_la_seance', () => {
    const contexte = contexteDe({
      cours: coursAvecNouvelles(3),
      evenements: manquees(HERZ, LEBER),
    });
    rendreDansLeCours(<Heute />, contexte);

    expect(progression()).toBe(
      `${formater(t.heute_progression, { faites: 0, restantes: 5 })} · ${formater(t.heute_compte, {
        dues: 2,
        neues: 3,
      })}`,
    );
  });

  it('les_neuves_ne_viennent_que_du_chapitre_choisi_dans_les_cartes', () => {
    const memoire = new Map<string, unknown>();
    const contexte = contexteDe({ memoire });
    const [premier, second] = contexte.cours.chapitres.map(({ id }) => id);

    rendreDansLeCours(<Heute />, contexte);
    const duPremier = new Set(unitesDuChoix(contexte.cours, premier, 'mix').map(({ id }) => id));
    expect(fileDe(memoire).length).toBeGreaterThan(0);
    expect(fileDe(memoire).every((id) => duPremier.has(id))).toBe(true);
    cleanup();
    memoire.clear();

    rendreDansLeCours(<Heute />, avecChapitre(contexteDe({ memoire }), second));
    const duSecond = new Set(unitesDuChoix(contexte.cours, second, 'mix').map(({ id }) => id));
    expect(fileDe(memoire).length).toBeGreaterThan(0);
    expect(fileDe(memoire).every((id) => duSecond.has(id))).toBe(true);
  });

  it('le_plafond_du_jour_atteint_par_des_cartes_decouvertes_ailleurs_la_seance_n_a_aucune_neuve', () => {
    const contexte = contexteDe();
    const decouvertes = contexte.cours.unites
      .slice(0, 15)
      .map(({ id }, n) => reponseDeTest(n, id, true, AUJOURDHUI_DE_TEST));

    rendreDansLeCours(<Heute />, contexteDe({ evenements: decouvertes }));

    // Rien n'est dû (réponses justes d'aujourd'hui), et le plafond interdit toute neuve.
    expect(screen.getByRole('heading', { name: t.heute_rien })).toBeTruthy();
  });

  it('les_cartes_deja_decouvertes_aujourd_hui_retirent_leur_nombre_du_quota', () => {
    const contexte = contexteDe();
    const decouvertes = contexte.cours.unites
      .slice(0, 5)
      .map(({ id }, n) => reponseDeTest(n, id, true, AUJOURDHUI_DE_TEST));

    rendreDansLeCours(<Heute />, contexteDe({ evenements: decouvertes }));

    // 15 par jour, 5 découvertes : 10 neuves, prises dans les 10 cartes encore neuves du chapitre.
    expect(progression()).toContain(formater(t.heute_compte, { dues: 0, neues: 10 }));
  });

  it('une_carte_deja_vue_un_jour_d_avant_ne_pese_pas_sur_le_plafond_d_aujourd_hui', () => {
    const contexte = contexteDe();
    const vues = contexte.cours.unites
      .slice(0, 3)
      .map(({ id }, n) => reponseDeTest(n, id, true, IL_Y_A_UNE_SEMAINE));
    const aujourdhui = reponseDeTest(10, contexte.cours.unites[0].id, true, AUJOURDHUI_DE_TEST);

    rendreDansLeCours(<Heute />, contexteDe({ evenements: [...vues, aujourdhui] }));

    // Le quota reste de 15 : les 12 cartes neuves du chapitre (15 moins les 3 vues) y entrent.
    expect(progression()).toContain(formater(t.heute_compte, { dues: 2, neues: 12 }));
  });

  it('une_nachste_runde_apres_un_plafond_atteint_n_a_que_des_dues', () => {
    const memoire = new Map<string, unknown>();
    const contexte = contexteDe({
      cours: coursAvecNouvelles(1),
      evenements: manquees(HERZ, LEBER),
      memoire,
    });
    // Une carte neuve : sa réponse atteint le plafond de 1 par jour.
    amorcer(contexte, memoire, ['c1000003']);
    rendreDansUnCoursVivant(<Heute />, contexte);

    cliquer(t.cartes_retourner);
    cliquer(t.cartes_su);
    expect(screen.getByRole('heading', { name: t.heute_fin })).toBeTruthy();
    cliquer(t.heute_encore);

    expect(fileDe(memoire).sort()).toEqual([HERZ, LEBER]);
    expect(progression()).toContain(formater(t.heute_compte, { dues: 2, neues: 0 }));
  });

  it('un_changement_de_chapitre_avant_le_premier_geste_change_les_neuves_pas_apres', () => {
    const memoire = new Map<string, unknown>();
    const [premier, second] = contexteDe().cours.chapitres.map(({ id }) => id);
    const duSecond = new Set(unitesDuChoix(contexteDe().cours, second, 'mix').map(({ id }) => id));
    rendreDansLeCours(<Heute />, contexteDe({ memoire }));
    expect(fileDe(memoire).some((id) => duSecond.has(id))).toBe(false);
    cleanup();

    // Avant tout geste : le chapitre change dans les cartes, la séance se recompose.
    rendreDansLeCours(<Heute />, avecChapitre(contexteDe({ memoire }), second));
    expect(fileDe(memoire).every((id) => duSecond.has(id))).toBe(true);
    cleanup();

    // Après le premier geste, elle ne suit plus le choix.
    const contexte = avecChapitre(contexteDe({ memoire }), second);
    amorcer(contexte, memoire, [HERZ, LEBER]);
    rendreDansLeCours(<Heute />, contexte);
    cliquer(t.cartes_retourner);
    cliquer(t.cartes_su);
    const garde = etatGarde(memoire);
    cleanup();

    rendreDansLeCours(<Heute />, avecChapitre(contexteDe({ memoire }), premier));

    expect(etatGarde(memoire).seance).toBe(garde.seance);
    expect(fileDe(memoire)).toEqual([LEBER]);
  });

  it('l_etat_garde_retrouve_la_question_et_la_file_apres_un_detour', () => {
    const memoire = new Map<string, unknown>();
    const contexte = contexteDe({ memoire });
    amorcer(contexte, memoire, [HERZ, ARTIKEL, LEBER]);
    rendreDansLeCours(<Heute />, contexte);
    cliquer(t.cartes_retourner);
    cliquer(t.cartes_su);
    // L'exercice est posé ; on y répond, sans passer à la suite.
    choisir('der');
    const avant = progression();
    const garde = etatGarde(memoire);
    expect(heuteEnCours(garde)).toBe(true);
    cleanup();

    rendreDansLeCours(<Heute />, contexteDe({ memoire }));

    expect(etatGarde(memoire)).toBe(garde);
    expect(progression()).toBe(avant);
    expect(heuteEnCours(etatGarde(memoire))).toBe(true);
    // Le verdict est toujours là, et la suite mène à la carte suivante.
    cliquer(t.suivante);
    expect(fileDe(memoire)).toEqual([LEBER]);
  });

  // La clé du jour et la file d'un cours sans planning, figées d'avant le rythme (B-D1, B-D7) : une
  // clé qui changerait recomposerait une séance gardée à la mise à jour de l'application.
  it.each(SANS_PLANNING)(
    'sans_planning_la_cle_et_la_file_sont_celles_d_avant_%s',
    (_nom, journal, choix, attendu) => {
      const memoire = new Map<string, unknown>();
      const contexte = contexteDe({ memoire, evenements: journal() });
      if (choix !== 'tous') avecChapitre(contexte, choix);
      rendreDansLeCours(<Heute />, contexte);

      const releve = {
        cle: empreinte(etatGarde(memoire).cle),
        file: empreinte(fileDe(memoire).join(',')),
      };
      expect(releve).toEqual(attendu);
    },
  );

  it('sans_planning_les_candidates_et_le_compte_sont_ceux_d_aujourd_hui', () => {
    const memoire = new Map<string, unknown>();
    const contexte = contexteDe({ memoire });
    rendreDansLeCours(<Heute />, contexte);

    expect(fileDe(memoire).length).toBeGreaterThan(0);
    expect(etatGarde(memoire).cle).toBe(cleDe(contexte));
    expect(progression()).toContain(formater(t.heute_compte, { dues: 0, neues: 15 }));
    expect(screen.queryByText(COMPTE_A_REBOURS)).toBeNull();
  });

  it.each(['tous', CHAPITRE_1, CHAPITRE_2])(
    'avec_un_planning_les_neuves_viennent_des_modules_ouverts_quel_que_soit_le_choix_%s',
    (choix) => {
      const memoire = new Map<string, unknown>();
      const cours = coursAvec({ planning: SEMAINES });
      const contexte = avecChapitre(contexteDe({ memoire, cours }), choix);
      rendreDansLeCours(<Heute />, contexte);
      const ouvert = duChapitre(contexte, CHAPITRE_1);
      // Sept jours jusqu'à l'ouverture de la semaine 2 : ⌈n1 / 7⌉ cartes, les directes d'abord.
      const attendu = Math.ceil(ouvert.size / JOURS_DE_LA_SEMAINE);

      expect(fileDe(memoire)).toHaveLength(attendu);
      expect(fileDe(memoire).every((id) => ouvert.has(id))).toBe(true);
      expect(fileDe(memoire).every((id) => sensDe(contexte, id) === 'direct')).toBe(true);
      expect(progression()).toContain(formater(t.heute_compte, { dues: 0, neues: attendu }));
    },
  );

  it.each(['direct', 'inverse'] as const)(
    'le_sens_choisi_dans_karteikarten_vaut_aussi_avec_un_planning_%s',
    (sens) => {
      const memoire = new Map<string, unknown>();
      const contexte = contexteDe({ memoire, cours: coursAvec({ planning: SEMAINES }) });
      contexte.preferences = {
        ...contexte.preferences,
        cartes: { ...contexte.preferences.cartes, sens },
      };
      rendreDansLeCours(<Heute />, contexte);
      const duSens = contexte.cours.unites.filter(
        (unite) => unite.module === CHAPITRE_1 && unite.sens === sens,
      );

      expect(fileDe(memoire)).toHaveLength(Math.ceil(duSens.length / JOURS_DE_LA_SEMAINE));
      expect(fileDe(memoire).every((id) => sensDe(contexte, id) === sens)).toBe(true);
    },
  );

  it('le_rythme_se_rattrape_les_jours_qui_restent', () => {
    const memoire = new Map<string, unknown>();
    // Départ le 14/10 : la semaine 2 ouvre le 21/10, quatre jours d'ici.
    const evenements = [reponseDeTest(0, 'zz000000', true, '2026-10-14')];
    const contexte = contexteDe({ memoire, evenements, cours: coursAvec({ planning: SEMAINES }) });
    rendreDansLeCours(<Heute />, contexte);

    expect(fileDe(memoire)).toHaveLength(Math.ceil(duChapitre(contexte, CHAPITRE_1).size / 4));
  });

  it('l_etape_en_cours_d_abord_et_le_retard_selon_le_but', () => {
    // Départ le 09/10 : la semaine 2 s'ouvre le 16/10, l'horizon est le 23/10, six jours d'ici.
    const evenements = [reponseDeTest(0, 'zz000000', true, '2026-10-09')];
    const cours = coursAvec({ planning: SEMAINES });
    const file = (but: 'cours' | 'rattrapage') => {
      const memoire = new Map<string, unknown>();
      const contexte = contexteDe({ memoire, evenements, cours });
      contexte.preferences = { ...contexte.preferences, rythme: { but, temps: 30 } };
      rendreDansLeCours(<Heute />, contexte);
      cleanup();
      return new Set(fileDe(memoire));
    };
    // Dix cartes de la semaine 2 sur six jours, puis quinze de la semaine 1.
    expect(file('cours')).toEqual(new Set(['c2000001', 'c2000002']));
    expect(file('rattrapage')).toEqual(new Set(['c2000001', 'c2000002', HERZ, LEBER, NIERE]));
  });

  it('l_accueil_avant_la_toute_premiere_reponse', () => {
    const accueil = () => screen.queryByText(/^Willkommen!/);
    const contexte = contexteDeTest({ cours: coursAvec({ planning: SEMAINES }) });
    rendreDansUnCoursVivant(<Heute />, contexte);
    expect(accueil()?.textContent).toBe(
      `${t.heute_willkommen} Neue Karten kommen zuerst aus der aktuellen Etappe. ` +
        'Den ganzen Plan findest du unter «Lernplan».',
    );
    cleanup();

    // Sans planning, rien sur le Lernplan, que ce cours n'a pas.
    rendreDansLeCours(<Heute />, contexteDeTest());
    expect(accueil()?.textContent).toBe(t.heute_willkommen);
    cleanup();

    // Une seule réponse au journal, même ancienne, même hors du cours : plus d'accueil.
    const evenements = [reponseDeTest(0, 'zz000000', true, '2026-10-09')];
    rendreDansLeCours(<Heute />, contexteDeTest({ evenements }));
    expect(accueil()).toBeNull();
  });

  it('le_choix_et_le_jour_recalculent_les_neuves_sans_que_le_journal_change', () => {
    const memoire = new Map<string, unknown>();
    const modele = contexteDe({ memoire });
    // Le cours, le journal et les états sont les mêmes d'un rendu à l'autre : seuls le choix et le
    // jour changent, et seules leurs dépendances peuvent refaire le compte.
    const suivre = (contexte: ContexteCours, aujourdhui = modele.aujourdhui) => ({
      ...contexte,
      cours: modele.cours,
      etats: modele.etats,
      evenements: modele.evenements,
      aujourdhui,
    });
    const vue = rendreDansLeCours(<Heute />, modele);
    const rendre = (contexte: ContexteCours) =>
      vue.rerender(
        <ContexteDuCours.Provider value={contexte}>
          <Heute />
        </ContexteDuCours.Provider>,
      );
    const avecSens = (contexte: ContexteCours, sens: SensChoisi): ContexteCours => ({
      ...contexte,
      preferences: { ...contexte.preferences, cartes: { ...contexte.preferences.cartes, sens } },
    });

    const autreChapitre = suivre(avecChapitre(contexteDe({ memoire }), CHAPITRE_2));
    rendre(autreChapitre);
    expect(etatGarde(memoire).cle).toBe(cleDe(autreChapitre));

    const autreSens = suivre(
      avecSens(avecChapitre(contexteDe({ memoire }), CHAPITRE_2), 'inverse'),
    );
    rendre(autreSens);
    expect(etatGarde(memoire).cle).toBe(cleDe(autreSens));
  });

  it('le_jour_recalcule_les_neuves_sans_que_le_journal_change', () => {
    const memoire = new Map<string, unknown>();
    const modele = contexteDe({
      memoire,
      cours: coursAvec({ planning: SEMAINES }),
      evenements: [PLUS_ANCIEN],
    });
    const vue = rendreDansLeCours(<Heute />, modele);
    const avant = etatGarde(memoire).cle;

    // Le lendemain : le départ ne bouge pas, seul le jour fait passer le rythme de 4 à 5.
    const demain = { ...modele, aujourdhui: '2026-10-18' };
    vue.rerender(
      <ContexteDuCours.Provider value={demain}>
        <Heute />
      </ContexteDuCours.Provider>,
    );

    expect(etatGarde(memoire).cle).toBe(cleDe(demain));
    expect(etatGarde(memoire).cle).not.toBe(avant);
  });

  it('les_decouvertes_du_jour_dans_le_planning_retirent_leur_nombre_du_rythme', () => {
    const memoire = new Map<string, unknown>();
    const evenements = [reponseDeTest(1, HERZ, true, '2026-10-17')];
    const contexte = contexteDe({ memoire, evenements, cours: coursAvec({ planning: SEMAINES }) });
    rendreDansLeCours(<Heute />, contexte);

    // Le rythme reste ⌈n1 / 7⌉, dont une carte est déjà vue aujourd'hui.
    const rythme = Math.ceil(duChapitre(contexte, CHAPITRE_1).size / JOURS_DE_LA_SEMAINE);
    expect(fileDe(memoire)).toHaveLength(rythme - 1);
  });

  it('avec_un_planning_ni_le_plafond_du_cours_ni_un_module_ferme_ne_bornent_l_etape', () => {
    const memoire = new Map<string, unknown>();
    const evenements = [reponseDeTest(1, 'c2000001', true, '2026-10-17')];
    const cours = { ...coursAvecNouvelles(1), planning: SEMAINES };
    rendreDansLeCours(<Heute />, contexteDe({ memoire, evenements, cours }));

    expect(fileDe(memoire)).toHaveLength(3);
  });

  it('une_reponse_de_pre_test_ne_change_ni_la_cle_ni_les_neuves', () => {
    const cours = coursAvec({ planning: SEMAINES });
    const pretest = reponseDeTest(1, HERZ, false, '2026-10-17', 'pretest');
    const releves = [[], [pretest]].map((evenements) => {
      const memoire = new Map<string, unknown>();
      rendreDansLeCours(<Heute />, contexteDe({ memoire, evenements, cours }));
      const releve = { cle: etatGarde(memoire).cle, file: fileDe(memoire) };
      cleanup();
      return releve;
    });

    expect(releves[1]).toEqual(releves[0]);
    expect(releves[0]?.file.length).toBeGreaterThan(0);
  });

  it('une_carte_due_d_un_module_ferme_est_posee', () => {
    const memoire = new Map<string, unknown>();
    const evenements = [reponseDeTest(0, 'c2000001', false, '2026-10-16')];
    const cours = coursAvec({ planning: SEMAINES });
    const contexte = avecChapitre(contexteDe({ memoire, evenements, cours }), CHAPITRE_2);
    rendreDansLeCours(<Heute />, contexte);

    // Le départ est le 16/10 : la semaine 2 n'ouvre que le 23/10, six jours d'ici.
    const neuves = Math.ceil(duChapitre(contexte, CHAPITRE_1).size / 6);
    expect(fileDe(memoire)).toHaveLength(1 + neuves);
    expect(fileDe(memoire)).toContain('c2000001');
    expect(progression()).toContain(formater(t.heute_compte, { dues: 1, neues: neuves }));
  });

  it('le_jour_de_l_ouverture_ses_cartes_neuves_entrent_dans_le_rythme', () => {
    const cours = coursAvec({ planning: SEANCES });
    const modele = contexteDe({ cours });
    const vues = duChapitre(modele, CHAPITRE_1);
    const evenements = [...vues].map((id, n) => reponseDeTest(n, id, true, '2026-10-16'));
    const deuxieme = duChapitre(modele, CHAPITRE_2);
    const neuvesDuDeuxieme = (aujourdhui: string) => {
      const memoire = new Map<string, unknown>();
      rendreDansLeCours(<Heute />, contexteDe({ memoire, cours, evenements, aujourdhui }));
      const nombre = fileDe(memoire).filter((id) => deuxieme.has(id)).length;
      cleanup();
      return nombre;
    };

    // Le 17/10, la seconde étape n'est pas ouverte ; le 18/10, ses cartes se répartissent sur les
    // sept jours qui suivent la dernière ouverture.
    expect(neuvesDuDeuxieme('2026-10-17')).toBe(0);
    expect(neuvesDuDeuxieme('2026-10-18')).toBe(Math.ceil(deuxieme.size / JOURS_DE_LA_SEMAINE));
  });

  it('une_etape_qui_s_ouvre_avant_le_premier_geste_recompose_la_seance', () => {
    const cours = coursAvec({ planning: SEMAINES });
    const memoire = new Map<string, unknown>();
    const vue = rendreDansLeCours(<Heute />, contexteDe({ memoire, cours }));
    const avant = etatGarde(memoire);

    // Un événement plus ancien arrive, dans la même vue : le départ recule d'une semaine, la
    // semaine 2 s'ouvre. Sans `cleanup`, la recomposition est éprouvée dans la même vue.
    const apres = contexteDe({ memoire, cours, evenements: [PLUS_ANCIEN] });
    vue.rerender(
      <ContexteDuCours.Provider value={apres}>
        <Heute />
      </ContexteDuCours.Provider>,
    );

    expect(etatGarde(memoire).cle).toBe(cleDe(apres));
    expect(etatGarde(memoire).cle).not.toBe(avant.cle);
    // Les cartes sont maintenant celles de la semaine 2.
    const deux = duChapitre(apres, CHAPITRE_2);
    expect(fileDe(memoire).every((id) => deux.has(id))).toBe(true);
    expect(avant.seance.file.some(({ id }) => deux.has(id))).toBe(false);
  });

  it('une_seance_entamee_ne_se_recompose_pas_quand_une_etape_s_ouvre', () => {
    const cours = coursAvec({ planning: SEMAINES });
    const memoire = new Map<string, unknown>();
    // Le choix « tous » : la clé change quand la semaine 2 s'ouvre.
    const contexte = avecChapitre(contexteDe({ memoire, cours }), 'tous');
    amorcer(contexte, memoire, [HERZ, LEBER]);
    rendreDansLeCours(<Heute />, contexte);
    cliquer(t.cartes_retourner);
    cliquer(t.cartes_su);
    const garde = etatGarde(memoire);
    cleanup();

    const apres = avecChapitre(contexteDe({ memoire, cours, evenements: [PLUS_ANCIEN] }), 'tous');
    expect(cleDe(apres)).not.toBe(garde.cle);
    rendreDansLeCours(<Heute />, apres);

    expect(etatGarde(memoire).seance).toBe(garde.seance);
    expect(fileDe(memoire)).toEqual([LEBER]);
  });

  it('un_planning_illisible_vaut_pas_de_planning', () => {
    // Le même planning que `SEMAINES`, qu'un seul champ rend illisible : il fermerait le chapitre 2.
    const [premiere, seconde] = SEMAINES.etapes;
    const illisible = { etapes: [premiere, { ...seconde, genre: 'inconnu' }] };
    const [sans, lu] = [undefined, illisible].map((planning) => {
      const memoire = new Map<string, unknown>();
      const cours = coursAvec({ planning });
      rendreDansLeCours(<Heute />, avecChapitre(contexteDe({ memoire, cours }), CHAPITRE_2));
      const file = fileDe(memoire);
      cleanup();
      return file;
    });

    // Rien n'est fermé : le chapitre 2, choisi, donne ses cartes neuves.
    expect(lu.length).toBeGreaterThan(0);
    expect(lu).toEqual(sans);
  });

  it.each([
    ['dix_jours', '2026-10-27', 'Noch 10 Tage bis zur Prüfung'],
    ['un_jour', '2026-10-18', 'Noch 1 Tag bis zur Prüfung'],
    ['le_jour_meme', '2026-10-17', 'Heute ist die Prüfung'],
  ])('le_compte_a_rebours_%s_se_dit_sur_chacun_des_trois_ecrans', (_nom, examen, texte) => {
    for (const ecran of Object.values(ECRANS)) {
      ecran(coursAvec({ memoire: memoireAvecExamen(examen) }));
      expect(screen.getAllByText(texte)).toHaveLength(1);
      cleanup();
    }
  });

  it.each([
    ['sans_examen', coursAvec({})],
    ['le_lendemain_de_l_examen', coursAvec({ memoire: memoireAvecExamen('2026-10-16') })],
  ])('le_compte_a_rebours_est_absent_%s_sur_chacun_des_trois_ecrans', (_nom, cours) => {
    for (const ecran of Object.values(ECRANS)) {
      ecran(cours);
      expect(screen.queryByText(COMPTE_A_REBOURS)).toBeNull();
      cleanup();
    }
  });

  // Le pré-test (M4, B-D11 à B-D16). Le départ est réglé par un événement hors du cours, au jour
  // donné : la semaine 2 de `SEMAINES` s'ouvre sept jours plus tard.
  describe('le_pretest', () => {
    const departLe = (jour: string) => [reponseDeTest(0, 'zz000000', true, jour)];
    const duPlanning = () => coursAvec({ planning: SEMAINES });
    const unitesDuChapitre2 = () =>
      contexteDe().cours.unites.filter((u) => u.module === CHAPITRE_2 && u.sens === 'direct');
    const offre = () => screen.queryByRole('button', { name: t.heute_pretest_starten });
    const phraseDeLOffre = (etape: string) => formater(t.heute_pretest_angebot, { etape });

    it('l_offre_se_dit_sur_les_trois_ecrans_deux_jours_avant_la_semaine_2', () => {
      for (const ecran of Object.values(ECRANS)) {
        ecran(duPlanning(), departLe('2026-10-12'));
        expect(offre()).toBeTruthy();
        expect(screen.getByText(phraseDeLOffre('Woche 2'))).toBeTruthy();
        expect(screen.getAllByText(t.heute_pretest_warum)).toHaveLength(1);
        cleanup();
      }
    });

    it.each([
      ['quatre_jours_avant_se_tait', '2026-10-14', false],
      ['trois_jours_avant_se_dit', '2026-10-13', true],
      ['un_jour_avant_se_dit', '2026-10-11', true],
      ['le_jour_de_l_ouverture_se_tait', '2026-10-10', false],
    ])('l_offre_suit_la_fenetre_%s', (_nom, depart, dite) => {
      for (const ecran of Object.values(ECRANS)) {
        ecran(duPlanning(), departLe(depart));
        expect(offre() !== null).toBe(dite);
        cleanup();
      }
    });

    it('pas_d_offre_sans_planning', () => {
      for (const ecran of Object.values(ECRANS)) {
        ecran(coursAvec({}), departLe('2026-10-12'));
        expect(offre()).toBeNull();
        expect(screen.queryByText(t.heute_pretest_warum)).toBeNull();
        cleanup();
      }
    });

    it('pas_d_offre_avant_une_etape_revision', () => {
      const [premiere, seconde] = SEMAINES.etapes;
      const planning = { etapes: [premiere, { ...seconde, genre: 'revision' }] };
      for (const ecran of Object.values(ECRANS)) {
        ecran(coursAvec({ planning }), departLe('2026-10-12'));
        expect(offre()).toBeNull();
        cleanup();
      }
    });

    it('pas_d_offre_apres_une_reponse_de_pretest_a_l_etape', () => {
      const evenements = [
        ...departLe('2026-10-12'),
        reponseDeTest(1, 'c2000001', false, '2026-10-17', 'pretest'),
      ];
      for (const ecran of Object.values(ECRANS)) {
        ecran(duPlanning(), evenements);
        expect(offre()).toBeNull();
        cleanup();
      }
    });

    it('pas_d_offre_en_pleine_seance', () => {
      const memoire = new Map<string, unknown>();
      const evenements = departLe('2026-10-12');
      const contexte = contexteDe({ memoire, cours: duPlanning(), evenements });
      amorcer(contexte, memoire, [HERZ, LEBER]);
      rendreDansLeCours(<Heute />, contexte);
      expect(offre()).toBeTruthy();
      cliquer(t.cartes_retourner);
      cliquer(t.cartes_su);

      expect(fileDe(memoire)).toEqual([LEBER]);
      expect(offre()).toBeNull();
      expect(screen.queryByText(t.heute_pretest_warum)).toBeNull();
    });

    it('pas_d_offre_apres_un_jugement_avant_la_suite', () => {
      // Une question à choix jugée, sa suite pas encore donnée : `faites` vaut encore 0, mais
      // `repondue` n'est plus `null`, et la séance est amorcée.
      const memoire = new Map<string, unknown>();
      const evenements = departLe('2026-10-12');
      const contexte = contexteDe({ memoire, cours: duPlanning(), evenements });
      amorcer(contexte, memoire, [QCM, HERZ]);
      rendreDansLeCours(<Heute />, contexte);
      expect(offre()).toBeTruthy();
      fireEvent.click(boutons()[0] as HTMLButtonElement);

      expect(etatGarde(memoire).repondue).not.toBeNull();
      expect(etatGarde(memoire).seance.faites).toBe(0);
      expect(offre()).toBeNull();
    });

    it('la_question_du_pretest_reste_la_meme_d_un_rendu_a_l_autre', () => {
      // Un hasard qui change à chaque tirage : avec celui des tests (`() => 0`), tout tirage
      // redonne la même chose et un tirage refait au rendu ne se verrait pas.
      let tirage = 1;
      const base = {
        ...contexteDe({ cours: duPlanning(), evenements: departLe('2026-10-12') }),
        hasard: () => {
          tirage = (tirage * 16807) % 2147483647;
          return tirage / 2147483647;
        },
      };
      const vue = rendreDansLeCours(<Heute />, base);
      cliquer(t.heute_pretest_starten);
      const lire = () => [
        document.querySelector('.card .front')?.textContent,
        boutons().map(texteDe).join('|'),
      ];
      const avant = lire();
      vue.rerender(
        <ContexteDuCours.Provider value={{ ...base, evenements: [...base.evenements] }}>
          <Heute />
        </ContexteDuCours.Provider>,
      );
      expect(lire()).toEqual(avant);
    });

    it('l_offre_suit_le_journal_les_etats_et_le_jour_d_une_meme_vue', () => {
      // Les mêmes objets `cours`, `etats` et `evenements` d'un rendu à l'autre : seule la valeur
      // éprouvée change, si bien qu'une dépendance oubliée au `useMemo` se voit.
      const base = contexteDe({ cours: duPlanning(), evenements: departLe('2026-10-12') });
      const vue = rendreDansLeCours(<Heute />, base);
      const rendre = (suivant: ContexteCours) =>
        vue.rerender(
          <ContexteDuCours.Provider value={suivant}>
            <Heute />
          </ContexteDuCours.Provider>,
        );
      expect(offre()).toBeTruthy();

      const vues = unitesDuChapitre2().map((u, n) =>
        reponseDeTest(n + 1, u.id, true, '2026-10-16'),
      );
      const decouvertes = contexteDe({
        cours: duPlanning(),
        evenements: [...base.evenements, ...vues],
      });
      rendre({ ...base, etats: decouvertes.etats });
      expect(offre()).toBeNull();

      rendre(base);
      expect(offre()).toBeTruthy();
      rendre({ ...base, aujourdhui: '2026-10-20' });
      expect(offre()).toBeNull();

      rendre(base);
      expect(offre()).toBeTruthy();
      const fait = reponseDeTest(99, 'c2000001', false, '2026-10-17', 'pretest');
      rendre({ ...base, evenements: [...base.evenements, fait] });
      expect(offre()).toBeNull();
    });

    function commencer() {
      const memoire = new Map<string, unknown>();
      const predicats: PredicatsDeSeance = new Map();
      const base = contexteDe({ memoire, cours: duPlanning(), evenements: departLe('2026-10-12') });
      const contexte: ContexteCours = {
        ...base,
        useEtatDOnglet: etatDOngletSur(memoire, predicats),
      };
      rendreDansUnCoursVivant(<Heute />, contexte);
      return { contexte, memoire, seance: () => seanceDansLaMemoire(memoire, predicats) };
    }

    /** Répond à `n` questions du pré-test, par la première option, et passe à la suivante. */
    function repondre(n: number): string[] {
      const posees: string[] = [];
      for (let i = 0; i < n; i++) {
        posees.push(document.querySelector('.card .front')?.textContent ?? '');
        fireEvent.click(boutons()[0] as HTMLButtonElement);
        cliquer(t.suivante);
      }
      return posees;
    }

    it('le_pretest_pose_cinq_cartes_distinctes_de_l_etape_au_sens_direct', () => {
      const { contexte } = commencer();
      cliquer(t.heute_pretest_starten);

      expect(screen.getByText(formater(t.heute_pretest_frage, { i: 1, n: 5 }))).toBeTruthy();
      const posees = repondre(5);
      const attendues = new Set(unitesDuChapitre2().map(({ question }) => question));
      expect(new Set(posees).size).toBe(5);
      for (const posee of posees) expect(attendues.has(posee)).toBe(true);
      // Chaque réponse est au journal, sous le mode `pretest`, sur l'unité directe d'une carte.
      const ids = new Set(unitesDuChapitre2().map(({ id }) => id));
      const appels = vi.mocked(contexte.enregistrer).mock.calls;
      expect(appels).toHaveLength(5);
      for (const [id, , mode] of appels) {
        expect(ids.has(id)).toBe(true);
        expect(mode).toBe('pretest');
      }
    });

    it('la_fin_du_pretest_dit_l_etape_et_ramene_a_la_seance_gardee', () => {
      const { memoire } = commencer();
      const garde = etatGarde(memoire);
      const question = document.querySelector('.card .front')?.textContent;
      cliquer(t.heute_pretest_starten);
      // La séance du jour reste gardée telle quelle pendant le pré-test.
      expect(etatGarde(memoire)).toBe(garde);
      repondre(5);

      expect(screen.getByRole('heading', { name: t.heute_pretest_fin })).toBeTruthy();
      expect(screen.getByText(formater(t.heute_pretest_fertig, { etape: 'Woche 2' }))).toBeTruthy();
      expect(document.body.textContent).not.toMatch(/richtig/i);
      cliquer(t.heute_pretest_zurueck);

      expect(memoire.get('heute/pretest')).toBeNull();
      expect(etatGarde(memoire)).toBe(garde);
      expect(document.querySelector('.card .front')?.textContent).toBe(question);
      expect(offre()).toBeNull();
    });

    it('commencer_le_pretest_fait_tomber_l_offre_d_annuler', () => {
      ECRANS.fin(duPlanning(), departLe('2026-10-12'));
      const annuler = () => screen.queryByRole('button', { name: t.annuler_nom });
      expect(annuler()).not.toBeNull();
      cliquer(t.heute_pretest_starten);
      repondre(5);
      cliquer(t.heute_pretest_zurueck);
      expect(screen.getByRole('heading', { name: t.heute_fin })).toBeTruthy();
      expect(annuler()).toBeNull();
    });

    it('la_seance_reste_gardee_quand_le_journal_grandit_des_reponses_de_pretest', () => {
      const memoire = new Map<string, unknown>();
      const predicats: PredicatsDeSeance = new Map();
      const base = {
        ...contexteDe({ memoire, cours: duPlanning(), evenements: departLe('2026-10-12') }),
        useEtatDOnglet: etatDOngletSur(memoire, predicats),
      };
      const vue = rendreDansLeCours(<Heute />, base);
      const garde = etatGarde(memoire);
      cliquer(t.heute_pretest_starten);
      repondre(5);
      // Le journal du parent grandit des cinq réponses ; un pré-test ne change pas les états.
      const pretests = vi
        .mocked(base.enregistrer)
        .mock.calls.map(([id, juste], n) =>
          reponseDeTest(2000 + n, id, juste, '2026-10-12', 'pretest'),
        );
      expect(pretests).toHaveLength(5);
      vue.rerender(
        <ContexteDuCours.Provider
          value={{ ...base, evenements: [...base.evenements, ...pretests] }}
        >
          <Heute />
        </ContexteDuCours.Provider>,
      );
      cliquer(t.heute_pretest_zurueck);

      expect(etatGarde(memoire)).toEqual(garde);
    });

    it('quitter_le_pretest_ramene_a_la_seance', () => {
      const { memoire } = commencer();
      const garde = etatGarde(memoire);
      cliquer(t.heute_pretest_starten);
      repondre(2);
      expect((memoire.get('heute/pretest') as EtatDuPretest).faites).toBe(2);
      cliquer(t.heute_pretest_zurueck);

      expect(memoire.get('heute/pretest')).toBeNull();
      expect(etatGarde(memoire)).toBe(garde);
      // Commencé puis quitté, il ne revient pas (B-D12).
      expect(offre()).toBeNull();
    });

    it('un_pretest_commence_retient_la_mise_a_jour', () => {
      const { seance } = commencer();
      expect(seance()).toBeNull();
      cliquer(t.heute_pretest_starten);
      expect(seance()).toBeNull();
      fireEvent.click(boutons()[0] as HTMLButtonElement);
      expect(seance()).toBe('journalisee');
      cliquer(t.suivante);
      repondre(4);
      // Fini : plus de question qui reste.
      expect(seance()).toBeNull();
    });

    it('la_derniere_reponse_synchronise_et_aucune_autre', async () => {
      const { contexte } = commencer();
      cliquer(t.heute_pretest_starten);
      repondre(4);
      await Promise.resolve();
      expect(contexte.finDeSeance).not.toHaveBeenCalled();
      fireEvent.click(boutons()[0] as HTMLButtonElement);
      await waitFor(() => expect(contexte.finDeSeance).toHaveBeenCalledTimes(1));
    });

    it('la_derniere_reponse_appelle_fin_de_seance_une_fois', async () => {
      const { contexte } = commencer();
      cliquer(t.heute_pretest_starten);
      repondre(4);
      fireEvent.click(boutons()[0] as HTMLButtonElement);
      await waitFor(() => expect(contexte.finDeSeance).toHaveBeenCalledTimes(1));
      cliquer(t.suivante);
      cliquer(t.heute_pretest_zurueck);
      await Promise.resolve();
      await Promise.resolve();
      expect(contexte.finDeSeance).toHaveBeenCalledTimes(1);
    });

    it('un_pretest_termine_ne_revient_pas_au_remontage_de_l_onglet', () => {
      const { contexte, memoire } = commencer();
      const question = document.querySelector('.card .front')?.textContent;
      cliquer(t.heute_pretest_starten);
      repondre(5);
      expect(screen.getByText(formater(t.heute_pretest_fertig, { etape: 'Woche 2' }))).toBeTruthy();

      cleanup();
      rendreDansUnCoursVivant(<Heute />, contexte);
      expect(screen.queryByText(formater(t.heute_pretest_fertig, { etape: 'Woche 2' }))).toBeNull();
      expect(memoire.get('heute/pretest')).toBeNull();
      expect(document.querySelector('.card .front')?.textContent).toBe(question);
    });

    it('un_pretest_en_cours_revient_tel_quel_au_remontage_de_l_onglet', () => {
      const { contexte } = commencer();
      cliquer(t.heute_pretest_starten);
      repondre(1);
      const posee = document.querySelector('.card .front')?.textContent;
      expect(screen.getByText(formater(t.heute_pretest_frage, { i: 2, n: 5 }))).toBeTruthy();

      cleanup();
      rendreDansUnCoursVivant(<Heute />, contexte);
      expect(screen.getByText(formater(t.heute_pretest_frage, { i: 2, n: 5 }))).toBeTruthy();
      expect(document.querySelector('.card .front')?.textContent).toBe(posee);
    });
  });
});

// Les révisions de la séance à une étape de révision (M4, C-D8 à C-D14). Le cours de test aux
// intervalles [0, 3, 6, 9, 12, 15] : une carte répondue juste le 15/10 est en boîte 1, à revoir le
// 18/10, et à la moitié de son intervalle le 17/10. Les étapes sont datées, le planning ne dépend
// donc pas du journal.
describe('les_revisions', () => {
  const INTERVALLES = { intervalles: [0, 3, 6, 9, 12, 15], nouvellesParSeance: 15 };
  const LA_REVISION = 'Woche 3 – Wiederholung';
  const SIX = [HERZ, LEBER, 'c1000003', 'c2000001', 'c2000002', 'c2000003'];

  /** Trois étapes datées ; la troisième, ouverte aujourd'hui, est de ce genre. */
  const planningDe = (genre: 'revision' | 'cours' = 'revision') => ({
    etapes: [
      { titre: 'Woche 1', seance: '2026-10-10', genre: 'cours', modules: [CHAPITRE_1] },
      { titre: 'Woche 2', seance: '2026-10-13', genre: 'cours', modules: [CHAPITRE_2] },
      {
        titre: LA_REVISION,
        seance: '2026-10-17',
        genre,
        modules: genre === 'cours' ? ['sc000001'] : [],
      },
    ],
  });
  const leCours = (planning: unknown = planningDe()): CoursServi => ({
    ...coursServiDeTest(),
    leitner: INTERVALLES,
    planning,
  });
  const vues = (ids: string[], jour = '2026-10-15', depuis = 0) =>
    ids.map((id, n) => reponseDeTest(depuis + n, id, true, jour));
  const memoire = () => new Map<string, unknown>();
  const rendre = (ids: string[], planning: unknown = planningDe()) => {
    const m = memoire();
    const contexte = contexteDe({ memoire: m, cours: leCours(planning), evenements: vues(ids) });
    rendreDansLeCours(<Heute />, contexte);
    return { m, contexte };
  };
  // Les révisions que la séance a retenues, et qui sont bien dans sa file : une carte neuve de la
  // liste, qui n'a pas été vue, n'en est pas une.
  const desRevisions = (m: Map<string, unknown>) =>
    fileDe(m).filter((id) => etatGarde(m).revisions?.includes(id));
  /** Des éléments du cours, hors des six, répondus aujourd'hui : ils comptent dans la séance. */
  const repondusAujourdhui = (nombre: number) =>
    posablesDuCours(contexteDe({ cours: leCours() }).cours)
      .map(({ id }) => id)
      .filter((id) => !SIX.includes(id))
      .slice(0, nombre);

  it('a_une_etape_de_revision_la_seance_mele_des_revisions_des_etapes_ouvertes', () => {
    const { m, contexte } = rendre(SIX);

    expect(new Set(desRevisions(m))).toEqual(new Set(SIX));
    expect(etatGarde(m).revisions).toHaveLength(SIX.length);
    expect(new Set(etatGarde(m).revisions)).toEqual(new Set(SIX));
    expect(etatGarde(m).cle).toBe(cleDe(contexte));
    // Les cartes neuves restent en fin de file (M2-P2).
    const rangs = fileDe(m).map((id) => (SIX.includes(id) ? 0 : 1));
    expect(rangs).toEqual([...rangs].sort());
  });

  it('les_revisions_viennent_tour_a_tour_de_chaque_etape_ouverte', () => {
    // Dix-huit réponses aujourd'hui : il reste deux places, une par étape ouverte, les plus
    // fragiles d'abord, dans l'ordre du cours.
    const aujourdhui = repondusAujourdhui(TAILLE_DE_SEANCE - 2);
    const m = memoire();
    const evenements = [...vues(SIX), ...vues(aujourdhui, AUJOURDHUI_DE_TEST, SIX.length)];
    rendreDansLeCours(<Heute />, contexteDe({ memoire: m, cours: leCours(), evenements }));

    expect(aujourdhui).toHaveLength(TAILLE_DE_SEANCE - 2);
    expect(new Set(desRevisions(m))).toEqual(new Set([HERZ, 'c2000001']));
  });

  it('chaque_morceau_de_la_ligne_du_jour_est_insecable_dans_son_span', () => {
    // U2-D12 : la ligne se coupe à un « · », jamais avant le dernier mot. Son texte ne change pas.
    rendre(SIX);

    const morceaux = [...document.querySelectorAll('.progressline .morceau')].map(
      (morceau) => morceau.textContent,
    );
    expect(morceaux).toHaveLength(3);
    expect(morceaux.at(-1)).toBe(formater(t.heute_revisions, { n: SIX.length }));
    expect(morceaux.slice(0, 2).join(' · ')).toMatch(/^\d+ fällig · \d+ neu$/);
    const enGras = document.querySelector('.progressline strong')?.textContent;
    expect(progression()).toBe([enGras, ...morceaux].join(' · '));
  });

  it('la_ligne_de_compte_dit_les_revisions_et_l_etape', () => {
    rendre(SIX);

    expect(progression()).toContain(` · ${formater(t.heute_revisions, { n: SIX.length })}`);
    expect(screen.getByText(formater(t.heute_revision, { etape: LA_REVISION }))).toBeTruthy();
    expect(screen.getAllByText(/Wiederholung/)).toHaveLength(1);
  });

  it('une_revision_manquee_passe_dans_les_dues', () => {
    const m = memoire();
    const contexte = contexteDe({ memoire: m, cours: leCours(), evenements: vues([HERZ]) });
    const revision = posable(contexte, HERZ);
    const seance: SeanceDuJour = {
      file: [revision],
      revenus: [],
      manques: [],
      faites: 0,
      justes: 0,
    };
    m.set('heute', {
      cle: cleDe(contexte),
      seance,
      question: questionDe(revision, contexte.cours, contexte.hasard, contexte.etats),
      repondue: null,
      revisions: [HERZ],
    } satisfies EtatDeHeute);
    rendreDansUnCoursVivant(<Heute />, contexte);
    expect(progression()).toContain(formater(t.heute_revisions, { n: 1 }));
    expect(screen.getByText(formater(t.heute_revision, { etape: LA_REVISION }))).toBeTruthy();

    cliquer(t.cartes_retourner);
    cliquer(t.cartes_pas_su);
    // Le même mode qu'une réponse ordinaire de « Heute » (ADR-0013).
    expect(contexte.enregistrer).toHaveBeenLastCalledWith(HERZ, false, 'retournee');

    // Manquée, elle revient une fois et devient due : elle n'est plus une révision.
    expect(fileDe(m)).toEqual([HERZ]);
    expect(progression()).toContain(formater(t.heute_compte, { dues: 1, neues: 0 }));
    expect(progression()).not.toContain('Auffrischen');
    expect(screen.queryByText(/Etappen, gemischt/)).toBeNull();
  });

  it('pas_de_revision_a_une_etape_de_cours', () => {
    const { m, contexte } = rendre(SIX, planningDe('cours'));

    // Les six sont vues et pas dues : sans révision, aucune n'est dans la file.
    expect(fileDe(m).filter((id) => SIX.includes(id))).toEqual([]);
    expect(etatGarde(m).revisions).toBeUndefined();
    expect(etatGarde(m).cle).toBe(cleDe(contexte));
    expect(etatGarde(m).cle.split('|')).toHaveLength(4);
    expect(progression()).not.toContain('Auffrischen');
    expect(screen.queryByText(/Etappen, gemischt/)).toBeNull();
  });

  it('sans_revisable_l_etape_de_revision_compose_la_seance_d_une_etape_de_cours', () => {
    // Les mêmes objets d'un rendu à l'autre ; seul le planning change.
    const evenements: Evenement[] = [];
    const [revision, cours] = [planningDe(), planningDe('cours')].map((planning) => {
      const m = memoire();
      const contexte = contexteDe({ memoire: m, cours: leCours(planning), evenements });
      let tirages = 0;
      contexte.hasard = () => {
        tirages += 1;
        return 0;
      };
      rendreDansLeCours(<Heute />, contexte);
      const releve = {
        cle: etatGarde(m).cle,
        file: fileDe(m),
        ecran: document.body.textContent,
        tirages,
      };
      cleanup();
      return releve;
    });

    expect(revision).toEqual(cours);
    expect(revision?.cle.split('|')).toHaveLength(4);
    // Aucun tirage de plus que la séance seule : la composition et la question de tête (C-D11).
    expect(revision?.tirages).toBe(3);
  });

  it('avec_le_planning_relatif_les_revisions_suivent_le_depart_et_les_etapes_ouvertes', () => {
    const relatif = {
      etapes: [
        { titre: 'Woche 1', semaine: 1, modules: [CHAPITRE_1] },
        { titre: 'Woche 2', semaine: 2, modules: [CHAPITRE_2, 'sc000001'] },
        { titre: LA_REVISION, semaine: 3, genre: 'revision', modules: [] },
        { titre: 'Woche 4', semaine: 4, modules: ['ex000001'] },
      ],
    };
    const cours = leCours(relatif);
    const vus = vues([HERZ, 'c2000001', MITTE, ARTIKEL, GASTRITIS]);
    // Le départ, le 03/10, par une réponse hors du cours : la semaine 3 s'ouvre aujourd'hui.
    const ancre = reponseDeTest(99, 'zz000000', true, '2026-10-03');
    const m = memoire();
    rendreDansLeCours(<Heute />, contexteDe({ memoire: m, cours, evenements: [ancre, ...vus] }));

    // ARTIKEL, de la semaine 4 fermée, n'y est pas ; ni GASTRITIS, qu'aucune étape ne nomme.
    expect(new Set(desRevisions(m))).toEqual(new Set([HERZ, 'c2000001', MITTE]));
    expect(screen.getByText(formater(t.heute_revision, { etape: LA_REVISION }))).toBeTruthy();
    cleanup();

    // Sans l'ancre, le départ est le 15/10 : la semaine en cours est la première.
    const m2 = memoire();
    rendreDansLeCours(<Heute />, contexteDe({ memoire: m2, cours, evenements: vus }));
    expect(etatGarde(m2).revisions).toBeUndefined();
    expect(screen.queryByText(/Etappen, gemischt/)).toBeNull();
  });

  it('une_unite_repondue_hier_n_est_pas_revisee', () => {
    const m = memoire();
    // Hier, la moitié de l'intervalle (3 jours) n'est pas atteinte ; il y a deux jours, si.
    const evenements = [
      reponseDeTest(0, HERZ, true, '2026-10-16'),
      reponseDeTest(1, LEBER, true, '2026-10-15'),
    ];
    rendreDansLeCours(<Heute />, contexteDe({ memoire: m, cours: leCours(), evenements }));

    expect(desRevisions(m)).toEqual([LEBER]);
  });

  it.each([20, 25])(
    'apres_une_seance_pleine_le_rechargement_n_apporte_pas_de_revision_%i',
    (repondues) => {
      const m = memoire();
      const aujourdhui = repondusAujourdhui(repondues);
      const evenements = [...vues(SIX), ...vues(aujourdhui, AUJOURDHUI_DE_TEST, SIX.length)];
      rendreDansLeCours(<Heute />, contexteDe({ memoire: m, cours: leCours(), evenements }));

      expect(aujourdhui).toHaveLength(repondues);
      expect(fileDe(m).filter((id) => SIX.includes(id))).toEqual([]);
      expect(etatGarde(m).revisions).toBeUndefined();
    },
  );

  it('la_cle_porte_les_revisions_et_les_recompose_avant_le_premier_geste', () => {
    const m = memoire();
    const cours = leCours();
    const avant = contexteDe({ memoire: m, cours, evenements: vues([HERZ, LEBER]) });
    const vue = rendreDansLeCours(<Heute />, avant);
    const cle = etatGarde(m).cle;
    expect(cle).toBe(cleDe(avant));
    expect(cle.endsWith(`|${HERZ},${LEBER}`)).toBe(true);
    expect(new Set(desRevisions(m))).toEqual(new Set([HERZ, LEBER]));

    // LEBER est répondue juste aujourd'hui dans un autre onglet. Elle n'est ni due (boîte 2,
    // échéance le 23/10), ni neuve, ni découverte du jour : seules les révisions changent.
    const apres = contexteDe({
      memoire: m,
      cours,
      evenements: [...vues([HERZ, LEBER]), reponseDeTest(50, LEBER, true, AUJOURDHUI_DE_TEST)],
    });
    vue.rerender(
      <ContexteDuCours.Provider value={apres}>
        <Heute />
      </ContexteDuCours.Provider>,
    );

    expect(etatGarde(m).cle.split('|').slice(0, 4)).toEqual(cle.split('|').slice(0, 4));
    expect(etatGarde(m).cle).toBe(cleDe(apres));
    expect(etatGarde(m).cle).not.toBe(cle);
    expect(desRevisions(m)).toEqual([HERZ]);
  });

  it('une_seance_entamee_ne_change_pas_de_file_quand_une_revision_apparait', () => {
    const m = memoire();
    const cours = leCours();
    const contexte = contexteDe({ memoire: m, cours, evenements: vues([HERZ]) });
    amorcer(contexte, m, [HERZ, 'c1000004']);
    rendreDansLeCours(<Heute />, contexte);
    cliquer(t.cartes_retourner);
    cliquer(t.cartes_su);
    const garde = etatGarde(m);
    cleanup();

    const apres = contexteDe({ memoire: m, cours, evenements: vues([HERZ, LEBER]) });
    expect(cleDe(apres)).not.toBe(garde.cle);
    rendreDansLeCours(<Heute />, apres);

    expect(etatGarde(m).seance).toBe(garde.seance);
    expect(fileDe(m)).toEqual(['c1000004']);
  });

  it('la_cle_ne_change_pas_d_un_rendu_a_l_autre_du_meme_contexte', () => {
    const m = memoire();
    const contexte = contexteDe({ memoire: m, cours: leCours(), evenements: vues(SIX) });
    const vue = rendreDansLeCours(<Heute />, contexte);
    const avant = etatGarde(m);

    // Les mêmes objets d'un rendu à l'autre : la clé est la même, et la séance gardée telle quelle.
    vue.rerender(
      <ContexteDuCours.Provider value={{ ...contexte }}>
        <Heute />
      </ContexteDuCours.Provider>,
    );

    expect(etatGarde(m)).toBe(avant);
  });

  it('pendant_un_trou_du_planning_aucune_carte_neuve_au_dela_des_etapes_ouvertes', () => {
    // Un trou de 45 jours entre l'étape du 01/10 (CHAPITRE_1) et celle du 01/12 (CHAPITRE_2).
    const planning = {
      etapes: [
        { titre: 'Etappe 1', seance: '2026-10-01', genre: 'cours', modules: [CHAPITRE_1] },
        { titre: 'Etappe 2', seance: '2026-12-01', genre: 'cours', modules: [CHAPITRE_2] },
      ],
    };
    const cours = leCours(planning);
    const premier = contexteDe({ cours }).cours.unites.filter((u) => u.module === CHAPITRE_1);
    const fileAvec = (vus: typeof premier) => {
      const m = memoire();
      const evenements = vus.map(({ id }, n) => reponseDeTest(n, id, true, '2026-10-16'));
      rendreDansLeCours(<Heute />, contexteDe({ memoire: m, cours, evenements }));
      const file = fileDe(m);
      cleanup();
      return file;
    };

    // CHAPITRE_1 entièrement vu : rien n'est dû, et rien de neuf n'arrive de CHAPITRE_2.
    expect(fileAvec(premier)).toEqual([]);
    // Une carte de CHAPITRE_1 reste neuve : elle seule se pose.
    expect(fileAvec(premier.slice(1))).toEqual([premier[0]?.id]);
  });
});

describe('la_pose_des_cartes_de_la_seance', () => {
  const INVERSE = `${HERZ}:inverse`;
  const AUTRE_INVERSE = `${LEBER}:inverse`;

  /** Une séance d'une carte inverse, la saisie cochée : le lien « Lieber umdrehen » est offert. */
  function poserUneInverse(ids: string[] = [INVERSE], evenements: Evenement[] = []) {
    const memoire = new Map<string, unknown>();
    const contexte = contexteDe({ memoire, evenements });
    amorcer(contexte, memoire, ids);
    rendreDansLeCours(<Heute />, contexte);
    return { contexte, memoire };
  }

  const lien = (libelle: string) => screen.queryByRole('button', { name: libelle });

  it('une_inverse_a_portees_se_pose_par_choix_parmi_ses_portees', async () => {
    const DO = { portee: 'sol', notes: 'C' };
    const memoire = new Map<string, unknown>();
    const contexte = contexteDe({
      memoire,
      cours: coursAvecChampsDeCarte(coursServiDeTest(), HERZ, {
        musique: { reponse: DO, distracteurs: [{ portee: 'sol', notes: 'D' }] },
      }),
    });
    amorcer(contexte, memoire, [INVERSE, LEBER]);
    rendreDansLeCours(<Heute />, contexte);

    // Le verso se demande ; ni champ à taper, ni carte à retourner, ni lien de pose (MU1-D15).
    expect(document.querySelector('.card .front')?.textContent).toBe('Organ im Brustkorb');
    expect(screen.queryByLabelText(t.cartes_saisie_etiquette)).toBeNull();
    expect(lien(t.heute_retourner)).toBeNull();
    expect(screen.queryByRole('button', { name: t.cartes_retourner })).toBeNull();
    const options = [...document.querySelectorAll<HTMLButtonElement>('.options.en-portees button')];
    expect(options.map((x) => x.getAttribute('aria-label'))).toEqual([
      'Notenbeispiel 1',
      'Notenbeispiel 2',
    ]);
    // Aucune notation n'est écrite : chaque option est une portée.
    expect(options.every((x) => x.querySelector('.portee') !== null)).toBe(true);
    expect(document.querySelector('.options')?.textContent).not.toContain('sol');
    await waitFor(() =>
      expect(document.querySelectorAll('.options .portee[data-etat="dessinee"]')).toHaveLength(2),
    );
    // Les options tirées sont gardées avec la question : un rechargement ne les rebat pas.
    const tete = etatGarde(memoire).question;
    if (tete?.genre !== 'carte' || tete.choix === undefined) throw new Error('choix attendu');
    expect(tete.choix.options.toSorted()).toEqual(['sol : C', 'sol : D']);
    const bonne = tete.choix.options.indexOf('sol : C');
    fireEvent.click(options[bonne]);
    expect(contexte.enregistrer).toHaveBeenCalledWith(INVERSE, true, 'choix');
    expect(options[bonne].className).toBe('right');
    // Le verdict dit est sans note non plus.
    expect(document.querySelector('.hors-ecran')?.textContent).not.toContain('sol');
    cliquer(t.suivante);
    expect(document.querySelector('.card .front')?.textContent).toBe('Leber');
  });

  it('une_inverse_a_portees_manquee_ne_montre_sa_notation_ni_a_la_halte_ni_apres', async () => {
    const memoire = new Map<string, unknown>();
    const contexte = contexteDe({
      memoire,
      cours: coursAvecChampsDeCarte(coursServiDeTest(), HERZ, {
        musique: {
          reponse: { portee: 'sol', notes: 'C' },
          distracteurs: [{ portee: 'sol', notes: 'D' }],
        },
        emploie: [LEBER],
      }),
    });
    amorcer(contexte, memoire, [INVERSE, LEBER]);
    rendreDansLeCours(<Heute />, contexte);
    const tete = etatGarde(memoire).question;
    if (tete?.genre !== 'carte' || tete.choix === undefined) throw new Error('choix attendu');
    const options = [...document.querySelectorAll<HTMLButtonElement>('.options.en-portees button')];
    await waitFor(() =>
      expect(document.querySelectorAll('.options .portee[data-etat="dessinee"]')).toHaveLength(2),
    );
    fireEvent.click(options[tete.choix.options.indexOf('sol : D')]);
    expect(contexte.enregistrer).toHaveBeenCalledWith(INVERSE, false, 'choix');
    cliquer(t.suivante);

    // La halte dessine la réponse ; ni elle ni le lien de retour n'écrivent les notes (MU1-D15).
    const halte = document.querySelector('.card.halte');
    expect(halte?.querySelector('.back .portee')).not.toBeNull();
    expect(document.body.textContent).not.toContain('sol :');
    cliquer(t.descente_weiter);
    expect(document.body.textContent).not.toContain('sol :');
  });

  it('le_lien_parait_sous_une_carte_a_saisir_et_pas_ailleurs', () => {
    poserUneInverse();
    expect(screen.getByLabelText(t.cartes_saisie_etiquette)).toBeTruthy();
    expect(lien(t.heute_retourner)).toBeTruthy();
    expect(lien(t.heute_saisir)).toBeNull();
    cleanup();

    // Une unité directe se retourne déjà : aucun lien.
    const direct = new Map<string, unknown>();
    const contexteDirect = contexteDe({ memoire: direct });
    amorcer(contexteDirect, direct, [HERZ]);
    rendreDansLeCours(<Heute />, contexteDirect);
    expect(lien(t.heute_retourner)).toBeNull();
    expect(lien(t.heute_saisir)).toBeNull();
    cleanup();

    // Une carte à extrait de musique se tape aussi dans le sens direct (MU1-D14) : elle a le lien.
    const extrait = new Map<string, unknown>();
    const contexteExtrait = contexteDe({
      memoire: extrait,
      cours: coursAvecChampsDeCarte(coursServiDeTest(), HERZ, {
        musique: { question: { portee: 'sol', notes: 'C' } },
      }),
    });
    amorcer(contexteExtrait, extrait, [HERZ]);
    rendreDansLeCours(<Heute />, contexteExtrait);
    expect(screen.getByLabelText(t.cartes_saisie_etiquette)).toBeTruthy();
    expect(lien(t.heute_retourner)).toBeTruthy();
    cleanup();

    // Sans la préférence « Begriffe eintippen » : la carte est retournée, aucun lien.
    const sans = new Map<string, unknown>();
    const contexteSans = contexteDe({ memoire: sans });
    contexteSans.preferences = {
      ...contexteSans.preferences,
      cartes: { ...contexteSans.preferences.cartes, saisie: false },
    };
    amorcer(contexteSans, sans, [INVERSE]);
    rendreDansLeCours(<Heute />, contexteSans);
    expect(lien(t.heute_retourner)).toBeNull();
    expect(lien(t.heute_saisir)).toBeNull();
  });

  it('le_lien_disparait_quand_un_verdict_est_affiche', () => {
    poserUneInverse();
    fireEvent.input(screen.getByLabelText(t.cartes_saisie_etiquette), {
      target: { value: 'Leber' },
    });
    cliquer(t.cartes_verifier);

    expect(document.querySelector('.verdict')).toBeTruthy();
    expect(lien(t.heute_retourner)).toBeNull();
    expect(lien(t.heute_saisir)).toBeNull();
  });

  it('le_geste_pose_une_carte_a_retourner_sans_journal_ni_preference', () => {
    const { contexte } = poserUneInverse();
    const preferences = contexte.preferences;

    cliquer(t.heute_retourner);

    expect(screen.queryByLabelText(t.cartes_saisie_etiquette)).toBeNull();
    expect(screen.getByRole('button', { name: t.cartes_retourner })).toBeTruthy();
    expect(lien(t.heute_retourner)).toBeNull();
    expect(lien(t.heute_saisir)).toBeTruthy();
    expect(contexte.enregistrer).not.toHaveBeenCalled();
    expect(contexte.changerPreferences).not.toHaveBeenCalled();
    expect(contexte.preferences).toBe(preferences);
  });

  it('apres_le_geste_le_focus_n_est_plus_sur_le_lien_et_espace_retourne_la_carte', () => {
    poserUneInverse();
    (lien(t.heute_retourner) as HTMLElement).focus();

    cliquer(t.heute_retourner);

    expect(document.activeElement).not.toBe(lien(t.heute_saisir));
    expect(document.activeElement).toBe(document.body);
    expect(document.querySelector('.back')).toBeNull();
    fireEvent.keyDown(document.activeElement ?? document.body, { key: ' ' });
    expect(document.querySelector('.back')?.textContent).toBe('Herz');
    // La carte retournée : le lien de retour disparaît.
    expect(lien(t.heute_saisir)).toBeNull();
  });

  it('le_lien_de_retour_rend_la_saisie_et_le_geste_ne_repond_pas_a_la_carte', () => {
    const { contexte } = poserUneInverse();
    cliquer(t.heute_retourner);
    cliquer(t.heute_saisir);

    expect(screen.getByLabelText(t.cartes_saisie_etiquette)).toBeTruthy();
    expect(lien(t.heute_retourner)).toBeTruthy();
    expect(lien(t.heute_saisir)).toBeNull();
    expect(contexte.enregistrer).not.toHaveBeenCalled();
  });

  it('la_carte_suivante_et_la_serie_suivante_restent_retournees', () => {
    const memoire = new Map<string, unknown>();
    const contexte = contexteDe({
      memoire,
      evenements: manquees(INVERSE, AUTRE_INVERSE, `${NIERE}:inverse`),
    });
    amorcer(contexte, memoire, [INVERSE, AUTRE_INVERSE]);
    rendreDansUnCoursVivant(<Heute />, contexte);
    cliquer(t.heute_retourner);
    cliquer(t.cartes_retourner);
    cliquer(t.cartes_su);

    // La carte suivante reste retournée.
    expect(fileDe(memoire)).toEqual([AUTRE_INVERSE]);
    expect(screen.queryByLabelText(t.cartes_saisie_etiquette)).toBeNull();
    expect(screen.getByRole('button', { name: t.cartes_retourner })).toBeTruthy();
    cliquer(t.cartes_retourner);
    cliquer(t.cartes_su);

    // « Nächste Runde » : la série suivante aussi.
    expect(screen.getByRole('heading', { name: t.heute_fin })).toBeTruthy();
    cliquer(t.heute_encore);
    expect(screen.queryByLabelText(t.cartes_saisie_etiquette)).toBeNull();
    expect(screen.getByRole('button', { name: t.cartes_retourner })).toBeTruthy();
    expect(lien(t.heute_saisir)).toBeTruthy();
  });

  it('le_choix_tient_a_une_vraie_recomposition_et_a_un_remontage_pas_au_rechargement', () => {
    const memoire = new Map<string, unknown>();
    const contexte = contexteDe({ memoire });
    amorcer(contexte, memoire, [INVERSE]);
    rendreDansLeCours(<Heute />, contexte);
    cliquer(t.heute_retourner);
    const avant = etatGarde(memoire).cle;
    cleanup();

    // Le journal change avant le geste suivant : la clé du jour change, la séance se recompose.
    const evenements = manquees(INVERSE, AUTRE_INVERSE);
    rendreDansLeCours(<Heute />, contexteDe({ memoire, evenements }));
    expect(etatGarde(memoire).cle).not.toBe(avant);
    expect(fileDe(memoire).slice(0, 2)).toEqual([INVERSE, AUTRE_INVERSE]);
    expect(screen.queryByLabelText(t.cartes_saisie_etiquette)).toBeNull();
    expect(screen.getByRole('button', { name: t.cartes_retourner })).toBeTruthy();
    expect(lien(t.heute_saisir)).toBeTruthy();
    cleanup();

    // Un rechargement : la mémoire est neuve, la saisie revient.
    const neuve = new Map<string, unknown>();
    const apres = contexteDe({ memoire: neuve });
    amorcer(apres, neuve, [INVERSE]);
    rendreDansLeCours(<Heute />, apres);
    expect(screen.getByLabelText(t.cartes_saisie_etiquette)).toBeTruthy();
  });

  it('le_choix_n_est_pas_une_seance_en_cours', () => {
    const memoire = new Map<string, unknown>();
    const predicats: PredicatsDeSeance = new Map();
    const contexte = contexteDe({ memoire });
    contexte.useEtatDOnglet = etatDOngletSur(memoire, predicats);
    amorcer(contexte, memoire, [INVERSE]);
    rendreDansLeCours(<Heute />, contexte);
    cliquer(t.heute_retourner);

    expect(memoire.get('heute/pose')).toBe(true);
    // Aucun prédicat de séance pour ce choix : seul `heute` en pose un, et la séance n'est pas entamée.
    expect(predicats.has('heute/pose')).toBe(false);
    expect(predicats.has('heute')).toBe(true);
    expect(seanceDansLaMemoire(memoire, predicats)).toBeNull();
    expect(heuteEnCours(etatGarde(memoire))).toBe(false);
    expect(Object.keys(etatGarde(memoire)).sort()).toEqual(
      ['cle', 'question', 'repondue', 'seance'].sort(),
    );
  });
});
