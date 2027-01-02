// @vitest-environment happy-dom
import { act, cleanup, render, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { coursAvecFicheAVenirDeTest, coursServiDeTest } from '../../domaine/cours/cours.fixture.js';
import {
  type CoursPrepare,
  type ModuleServiDe,
  preparerCours,
} from '../../domaine/cours/prepare.js';
import { type CoursServi, seuilDesRebelles } from '../../domaine/cours/servi.js';
import {
  absenceDeTest,
  annulationDeTest,
  cocheDeTest,
  decalageDeTest,
} from '../../domaine/evenements.fixture.js';
import {
  type Evenement,
  type EvenementDuJournal,
  schemaEvenement,
  trierEvenements,
} from '../../domaine/journal/evenement.js';
import { ajouterJours } from '../../domaine/journal/temps.js';
import { posablesDuCours } from '../../domaine/seances/heute.js';
import { identifiantAppareil } from '../appareil.js';
import {
  annulerSynchrosProgrammees,
  demanderSyncArrierePlan,
  planifierApresReponse,
} from '../declencheurs.js';
import { fermerLesBasesDeTest, ouvrirBaseDeTest } from '../stockage/base-locale.fixture.js';
import type { BaseLocale } from '../stockage/base-locale.js';
import { ALICE, BERTHE } from '../stockage/evenements.fixture.js';
import {
  ajouterEvenement,
  evenementsDuCours,
  fileDuCours,
  journalDuCours,
  recevoirEvenements,
} from '../stockage/journal-local.js';
import {
  ecrireLaSaisie,
  fichesAvecSaisies,
  lireLesSaisies,
  rendreLaFiche,
} from '../stockage/saisies-locales.js';
import { synchroniserCours } from '../synchro.js';
import { reponseDeTest } from './contexte-cours.fixture.js';
import { ordonnanceurDuCours } from './ordonnanceur-du-cours.js';
import { ATTENTE_DE_L_HISTORIQUE_MS, useProgression } from './useProgression.js';

// La synchronisation est simulée ; la base de la page est celle du test.
vi.mock('../synchro.js', async (original) => ({
  ...(await original<typeof import('../synchro.js')>()),
  synchroniserCours: vi.fn(),
}));
vi.mock('../declencheurs.js', async (original) => {
  const reel = await original<typeof import('../declencheurs.js')>();
  return {
    ...reel,
    demanderSyncArrierePlan: vi.fn(async () => {}),
    // Le vrai, espionné : une réponse jugée programme l'envoi comme une réponse donnée (F4-E5).
    planifierApresReponse: vi.fn(reel.planifierApresReponse),
  };
});
const page = vi.hoisted(() => ({
  base: undefined as BaseLocale | undefined,
  // La lecture du journal local, retenue après avoir lu : résolue par défaut.
  apresLecture: Promise.resolve() as Promise<void>,
  // Le nombre de lectures du journal local depuis le début du test.
  lectures: 0,
  // Vrai : le recalcul de la copie (`apresNouveaux`) lève une exception du domaine.
  echecDuDomaine: false,
  // Vrai : le rejeu complet (`etatTenu`) d'un journal non vide lève, comme au lancement.
  echecDuLancement: false,
}));
vi.mock('../stockage/base-de-la-page.js', () => ({
  baseDeLaPage: async () => {
    if (page.base === undefined) throw new Error('base de test absente');
    return page.base;
  },
}));
vi.mock('../stockage/journal-local.js', async (original) => {
  const reel = await original<typeof import('../stockage/journal-local.js')>();
  return {
    ...reel,
    journalDuCours: async (...args: Parameters<typeof reel.journalDuCours>) => {
      const lus = await reel.journalDuCours(...args);
      page.lectures += 1;
      await page.apresLecture;
      return lus;
    },
  };
});
// Le vrai `posablesDuCours`, espionné : les posables ne se refont pas à chaque réponse.
vi.mock('../../domaine/seances/heute.js', async (original) => {
  const reel = await original<typeof import('../../domaine/seances/heute.js')>();
  return { ...reel, posablesDuCours: vi.fn(reel.posablesDuCours) };
});
vi.mock('../../domaine/progression/etat-tenu.js', async (original) => {
  const reel = await original<typeof import('../../domaine/progression/etat-tenu.js')>();
  return {
    ...reel,
    etatTenu: (...args: Parameters<typeof reel.etatTenu>) => {
      if (page.echecDuLancement && args[0].length > 0) throw new Error('panne du domaine');
      return reel.etatTenu(...args);
    },
    apresNouveaux: (...args: Parameters<typeof reel.apresNouveaux>) => {
      if (page.echecDuDomaine) throw new Error('panne du domaine');
      return reel.apresNouveaux(...args);
    },
  };
});

const cours = preparerCours(coursServiDeTest());
const ID = cours.cours.id;

type Progression = ReturnType<typeof useProgression>;
let courante: Progression | undefined;

function Sonde(props: { personne: string; cours: CoursPrepare; duReseau?: boolean }) {
  courante = useProgression(props.personne, props.cours, props.duReseau);
  return null;
}

function progression(): Progression {
  if (courante === undefined) throw new Error('la sonde n’est pas affichée');
  return courante;
}

/** Remet un examen de deux réponses : une choisie, juste, et une saisie, fausse. */
function remettreUnExamen() {
  return progression().enregistrerExamen(
    { points: 1, questions: 2, note: 3.5, minutes: 5, chapitres: 2 },
    [
      { unite: 'c2000001', juste: true, mode: 'choix' },
      { unite: 'w0000001', juste: false, mode: 'saisie' },
    ],
  );
}

async function afficher(personne = ALICE): Promise<BaseLocale> {
  render(<Sonde personne={personne} cours={cours} />);
  await waitFor(() => expect(progression().enCours).toBe(false));
  return page.base as BaseLocale;
}

/*
 * Le lot F4 : la fiche `fe000001` du cours de test, d'abord à venir, puis corrigée. Les saisies
 * sont celles d'une apprenante qui l'a remplie avant la correction.
 */
const FICHE = 'fe000001';
const SAISI_A = '2026-12-01T09:00:00.000+01:00';
const SAISI_B = '2026-12-01T09:02:00.000+01:00';

/** Le cours de test dont la fiche `fe000001` est encore à venir : ses réponses ne sont pas là. */
function coursAvecFicheAVenir(): CoursPrepare {
  return preparerCours(coursAvecFicheAVenirDeTest());
}

/** Le cours de test sans la fiche : elle n'est plus au cours, ni à venir ni corrigée. */
function coursSansFiche(): CoursPrepare {
  const servi = coursServiDeTest();
  servi.modules = servi.modules.filter((module) => module.type !== 'feuille');
  return preparerCours(servi);
}

/** Des saisies sur la fiche : deux jugeables, une question ouverte, une qui n'a plus de sens. */
async function remplirLaFiche(base: BaseLocale, personne = ALICE): Promise<void> {
  await ecrireLaSaisie(base, personne, ID, FICHE, 'fb000008', true, SAISI_A);
  await ecrireLaSaisie(base, personne, ID, FICHE, 'fb000007', 'schnell', SAISI_B);
  await ecrireLaSaisie(base, personne, ID, FICHE, 'fb000013', 'Sie entgiftet.', SAISI_A);
  await ecrireLaSaisie(base, personne, ID, FICHE, 'fb000011', ['tachy-', 'brady-'], SAISI_A);
  await rendreLaFiche(base, personne, ID, FICHE);
}

/** Les réponses anticipées d'un journal : [unité, juste, heure]. */
function anticipees(evenements: readonly EvenementDuJournal[]): [string, boolean, string][] {
  return evenements
    .filter((e) => e.type === 'reponse' && e.resultat.mode === 'anticipee')
    .map(
      (e) =>
        [e.unite, e.type === 'reponse' && e.resultat.juste, e.repondu_a] as [
          string,
          boolean,
          string,
        ],
    )
    .sort(([a], [b]) => a.localeCompare(b));
}

const JUGEES: [string, boolean, string][] = [
  ['fb000007', false, SAISI_B],
  ['fb000008', true, SAISI_A],
];

beforeEach(async () => {
  page.base = await ouvrirBaseDeTest();
  // Remis à zéro après l'attente : un appel resté en vol du test précédent ne compte pas ici.
  vi.mocked(synchroniserCours).mockReset();
  vi.mocked(synchroniserCours).mockResolvedValue({ etat: 'a_jour', enAttente: 0 });
  vi.mocked(demanderSyncArrierePlan).mockClear();
  vi.mocked(planifierApresReponse).mockClear();
  vi.mocked(posablesDuCours).mockClear();
  page.apresLecture = Promise.resolve();
  page.lectures = 0;
  page.echecDuDomaine = false;
  page.echecDuLancement = false;
});

afterEach(() => {
  cleanup();
  // Une synchronisation programmée par un test ne part pas pendant le suivant.
  annulerSynchrosProgrammees();
  vi.useRealTimers();
  courante = undefined;
  fermerLesBasesDeTest();
  localStorage.clear();
  Reflect.deleteProperty(document, 'visibilityState');
});

describe('useProgression', () => {
  it('montage_lit_le_journal_local_puis_synchronise', async () => {
    const base = page.base as BaseLocale;
    const deja = reponseDeTest(1, 'c1000001', true, '2026-10-10');
    await ajouterEvenement(base, ALICE, deja);
    // Ce que la synchronisation rapporte d'un autre appareil entre aussi dans l'état.
    const dAilleurs = reponseDeTest(2, 'c1000002', true, '2026-10-11');
    vi.mocked(synchroniserCours).mockImplementation(async (b, personne, idCours) => {
      await recevoirEvenements(b, personne, idCours, [dAilleurs], 1);
      return { etat: 'a_jour', enAttente: 0 };
    });

    await afficher();

    expect(synchroniserCours).toHaveBeenCalledTimes(1);
    expect(synchroniserCours).toHaveBeenCalledWith(base, ALICE, ID);
    expect(progression().evenements).toEqual([deja, dAilleurs]);
    expect(progression().etats.get('c1000001')?.boite).toBe(1);
    expect(progression().etats.get('c1000002')?.boite).toBe(1);
    expect(progression().synchro).toBe('a_jour');
    expect(progression().enAttente).toBe(0);
  });

  /** Quatre justes, espacées de plus en plus, déjà au journal de l'appareil : l'échéance qu'en tire le cours. */
  async function echeanceDuCours(servi: CoursServi): Promise<string | null | undefined> {
    const jours = ['2026-10-01', '2026-10-03', '2026-10-08', '2026-10-21'];
    for (const [i, jour] of jours.entries()) {
      await ajouterEvenement(
        page.base as BaseLocale,
        ALICE,
        reponseDeTest(i + 1, 'c1000001', true, jour),
      );
    }
    render(<Sonde personne={ALICE} cours={preparerCours(servi)} />);
    await waitFor(() => expect(progression().enCours).toBe(false));
    return progression().etats.get('c1000001')?.echeance;
  }

  it('echeance_en_leitner', async () => {
    // Leitner : la boîte 4, huit jours après la dernière juste.
    expect(await echeanceDuCours(coursServiDeTest())).toBe('2026-10-29');
  });

  it('echeance_en_fsrs', async () => {
    const fsrs = await echeanceDuCours({
      ...coursServiDeTest(),
      memoire: { algorithme: 'fsrs', retention: 0.9 },
    });
    // Bien au-delà des 16 jours de la dernière boîte de Leitner.
    expect((fsrs ?? '') > ajouterJours('2026-10-21', 16)).toBe(true);
  });

  it('charge_seulement_une_fois_le_journal_local_lu', async () => {
    const deja = reponseDeTest(1, 'c1000001', true, '2026-10-10');
    await ajouterEvenement(page.base as BaseLocale, ALICE, deja);
    // Chaque rendu de l'écran : un onglet qui se construit d'après le journal ne doit jamais voir
    // `charge` sans le journal.
    const rendus: [boolean, number][] = [];
    function Observe() {
      const { charge, evenements } = useProgression(ALICE, cours);
      rendus.push([charge, evenements.length]);
      return null;
    }

    render(<Observe />);
    expect(rendus[0]).toEqual([false, 0]);
    await waitFor(() => expect(rendus.at(-1)?.[0]).toBe(true));

    expect(rendus.at(-1)).toEqual([true, 1]);
    expect(rendus.some(([charge, nombre]) => charge && nombre === 0)).toBe(false);
  });

  it('enregistrer_ajoute_un_evenement_valide_et_recalcule', async () => {
    const base = await afficher();

    await act(async () => {
      await progression().enregistrer('c1000001:inverse', true, 'retournee');
    });

    const [evenement] = progression().evenements;
    expect(progression().evenements).toHaveLength(1);
    expect(schemaEvenement.safeParse(evenement).success).toBe(true);
    expect(evenement).toMatchObject({
      cours: ID,
      unite: 'c1000001:inverse',
      type: 'reponse',
      resultat: { juste: true, mode: 'retournee' },
      appareil: identifiantAppareil(),
      v: 1,
    });
    // Le jour de la réponse est le jour local : celui de `aujourdhui`.
    expect(evenement.repondu_a.slice(0, 10)).toBe(progression().aujourdhui);
    expect(progression().etats.get('c1000001:inverse')).toMatchObject({ boite: 1, justes: 1 });
    // Rangé au journal local et dans la file, sous la personne.
    expect(await evenementsDuCours(base, ALICE, ID)).toEqual([evenement]);
    expect(await fileDuCours(base, ALICE, ID)).toEqual([evenement]);
    expect(await evenementsDuCours(base, BERTHE, ID)).toEqual([]);
    expect(progression().enAttente).toBe(1);
    // Pas de synchronisation à chaque réponse : seulement au montage et en fin de séance.
    expect(synchroniserCours).toHaveBeenCalledTimes(1);
  });

  it('enregistrer_borne_la_vitesse_d_une_serie_avant_de_l_ecrire', async () => {
    const base = await afficher();

    await act(async () => {
      await progression().enregistrer('c1000001', true, 'choix', undefined, 999.4);
      await progression().enregistrer('c2000001', false, 'choix', undefined, 23.6);
    });

    const evenements = await evenementsDuCours(base, ALICE, ID);
    expect(evenements.every((e) => schemaEvenement.safeParse(e).success)).toBe(true);
    expect(
      evenements
        .map(({ unite, resultat }) => [unite, resultat])
        .sort(([a], [b]) => String(a).localeCompare(String(b))),
    ).toEqual([
      ['c1000001', { juste: true, mode: 'choix', vitesse: 240 }],
      ['c2000001', { juste: false, mode: 'choix', vitesse: 24 }],
    ]);
  });

  it('enregistrer_range_le_code_de_la_faute_d_une_phrase_composee', async () => {
    const base = await afficher();

    await act(async () => {
      await progression().enregistrer('c1000001', false, 'choix', undefined, undefined, 'cas');
    });

    const [evenement] = await evenementsDuCours(base, ALICE, ID);
    expect(evenement.resultat).toEqual({ juste: false, mode: 'choix', faute: 'cas' });
  });

  it('enregistrer_range_le_mode_dans_le_resultat_et_l_examen_celui_de_chaque_reponse', async () => {
    const base = await afficher();

    await act(async () => {
      await progression().enregistrer('c1000001', false, 'corrigee');
      await remettreUnExamen();
    });

    const evenements = await evenementsDuCours(base, ALICE, ID);
    expect(evenements.every((e) => schemaEvenement.safeParse(e).success)).toBe(true);
    expect(
      evenements
        .filter(({ type }) => type === 'reponse')
        .map(({ unite, resultat }) => [unite, resultat])
        // Deux réponses de la même milliseconde n'ont pas d'ordre garanti dans le journal.
        .sort(([a], [b]) => String(a).localeCompare(String(b))),
    ).toEqual([
      ['c1000001', { juste: false, mode: 'corrigee' }],
      ['c2000001', { juste: true, mode: 'choix' }],
      ['w0000001', { juste: false, mode: 'saisie' }],
    ]);
    // L'événement d'examen ne porte pas de mode.
    expect(evenements.find(({ type }) => type === 'examen')?.resultat).not.toHaveProperty('mode');
  });

  it('enregistrer_range_le_niveau_d_une_question_haute_et_pas_la_cle_sans_lui', async () => {
    const base = await afficher();
    await act(async () => {
      await progression().enregistrer('c1000001', true, 'montree', 'expliquer');
      await progression().enregistrer('c1000001', true, 'retournee');
    });
    const resultats = (await evenementsDuCours(base, ALICE, ID)).map(({ resultat }) => resultat);
    expect(resultats).toContainEqual({ juste: true, mode: 'montree', niveau: 'expliquer' });
    expect(resultats.map((r) => Object.keys(r).length).sort()).toEqual([2, 3]);
  });

  it('enregistrer_un_pretest_range_un_evenement_valide_que_aucun_etat_ne_compte', async () => {
    const base = await afficher();
    let rangee = false;
    const avantLePretest = progression();

    await act(async () => {
      rangee = await progression().enregistrer('c1000001', false, 'pretest');
    });

    expect(rangee).toBe(true);
    const [evenement] = await evenementsDuCours(base, ALICE, ID);
    expect(schemaEvenement.safeParse(evenement).success).toBe(true);
    expect(evenement.resultat).toEqual({ juste: false, mode: 'pretest' });
    // Le journal le garde et l'envoie, mais l'état ne le voit pas.
    expect(progression().enAttente).toBe(1);
    expect(progression().etats.has('c1000001')).toBe(false);
    // M11-D4, étape 3 : un pré-test change le journal, ni les états ni les fautes.
    expect(progression().etats).toBe(avantLePretest.etats);
    expect(progression().fautes).toBe(avantLePretest.fautes);
  });

  it('annuler_attend_la_reponse_puis_range_une_seule_annulation_qui_la_nomme', async () => {
    const base = await afficher();
    let gardee: Promise<boolean> | undefined;
    let annulees: boolean[] = [];
    await act(async () => {
      await progression().enregistrer('c1000002', true, 'retournee');
      // Pas encore rangée quand on l'annule, et deux fois.
      gardee = progression().enregistrer('c1000001', false, 'retournee');
      annulees = await Promise.all([progression().annuler(gardee), progression().annuler(gardee)]);
    });

    expect(annulees).toEqual([true, true]);
    const journal = await journalDuCours(base, ALICE, ID);
    const annulee = journal.find(({ unite, type }) => type === 'reponse' && unite === 'c1000001');
    const annulations = journal.filter(({ type }) => type === 'annulation');
    expect(annulations).toHaveLength(1);
    expect(schemaEvenement.safeParse(annulations[0]).success).toBe(true);
    expect(annulations[0]).toMatchObject({
      cours: ID,
      unite: 'c1000001',
      resultat: { reponse: annulee?.id },
      appareil: identifiantAppareil(),
    });
    // La réponse reste au journal, et ne compte plus nulle part.
    expect(journal).toHaveLength(3);
    expect(progression().evenements.map(({ unite }) => unite)).toEqual(['c1000002']);
    expect(progression().etats.has('c1000001')).toBe(false);
    // Hors ligne ou non, les trois attendent l'envoi, et il est programmé.
    expect(progression().enAttente).toBe(3);
    expect(planifierApresReponse).toHaveBeenCalledTimes(3);
  });

  it('annuler_une_reponse_que_l_appareil_a_refusee_n_ecrit_rien', async () => {
    const base = await afficher();
    let faite: boolean | undefined;
    page.base = undefined;
    await act(async () => {
      const refusee = progression().enregistrer('c1000001', true, 'retournee');
      await refusee;
      page.base = base;
      faite = await progression().annuler(refusee);
    });
    expect(faite).toBe(true);
    expect(await journalDuCours(base, ALICE, ID)).toEqual([]);
  });

  it('une_annulation_refusee_rend_faux_se_signale_et_se_refait', async () => {
    const base = await afficher();
    const faites: boolean[] = [];
    let donnee: Promise<boolean> = Promise.resolve(false);
    await act(async () => {
      donnee = progression().enregistrer('c1000001', true, 'retournee');
      await donnee;
      page.base = undefined;
      faites.push(await progression().annuler(donnee));
    });
    expect(progression().erreurEnregistrement).toBe(true);
    expect(progression().etats.get('c1000001')?.boite).toBe(1);

    page.base = base;
    await act(async () => {
      faites.push(await progression().annuler(donnee));
    });
    expect(faites).toEqual([false, true]);
    expect(progression().erreurEnregistrement).toBe(false);
    expect(progression().etats.has('c1000001')).toBe(false);
    expect(await journalDuCours(base, ALICE, ID)).toHaveLength(2);
  });

  it('annuler_ce_que_enregistrer_n_a_pas_rendu_ne_fait_rien', async () => {
    const base = await afficher();
    expect(await progression().annuler(Promise.resolve(true))).toBe(false);
    expect(await journalDuCours(base, ALICE, ID)).toEqual([]);
  });

  it('rangement_echoue_rend_faux_et_signale_l_erreur', async () => {
    const base = await afficher();
    expect(progression().erreurEnregistrement).toBe(false);
    const resultat = { points: 1, questions: 2, note: 3.5, minutes: 5, chapitres: 2 };
    let rangee: boolean | undefined;

    // Le stockage refuse (la base de la page est indisponible) : ni rejet, ni trace dans le journal.
    page.base = undefined;
    await act(async () => {
      rangee = await progression().enregistrer('c1000001', true, 'retournee');
    });
    expect(rangee).toBe(false);
    expect(progression().erreurEnregistrement).toBe(true);
    expect(progression().evenements).toEqual([]);
    expect(progression().enAttente).toBe(0);

    // L'examen remis de même.
    await act(async () => {
      rangee = await progression().enregistrerExamen(resultat, [
        { unite: 'c2000001', juste: true, mode: 'choix' },
      ]);
    });
    expect(rangee).toBe(false);
    expect(progression().erreurEnregistrement).toBe(true);
    expect(progression().evenements).toEqual([]);

    // Le stockage revient : la réponse suivante est rangée, et l'erreur s'efface.
    page.base = base;
    await act(async () => {
      rangee = await progression().enregistrer('c1000001', true, 'retournee');
    });
    expect(rangee).toBe(true);
    expect(progression().erreurEnregistrement).toBe(false);
    expect(progression().evenements).toHaveLength(1);
    expect(progression().enAttente).toBe(1);
  });

  it('rangement_reussi_rend_vrai', async () => {
    await afficher();
    let rangee: boolean | undefined;

    await act(async () => {
      rangee = await progression().enregistrer('c1000001', false, 'retournee');
    });
    expect(rangee).toBe(true);
    await act(async () => {
      rangee = await progression().enregistrerExamen(
        { points: 1, questions: 1, note: 4, minutes: 5, chapitres: 1 },
        [{ unite: 'c1000001', juste: true, mode: 'choix' }],
      );
    });
    expect(rangee).toBe(true);
    expect(progression().erreurEnregistrement).toBe(false);
  });

  it('enregistrer_examen_les_reponses_puis_l_examen_dans_l_ordre', async () => {
    const base = await afficher();
    const resultat = { points: 1, questions: 2, note: 3.5, minutes: 5, chapitres: 2 };

    await act(async () => {
      await progression().enregistrerExamen(resultat, [
        { unite: 'c2000001', juste: true, mode: 'choix' },
        { unite: 'w0000001', juste: false, mode: 'saisie' },
      ]);
    });

    const evenements = await evenementsDuCours(base, ALICE, ID);
    expect(evenements.map(({ type, unite }) => [type, unite])).toEqual([
      ['reponse', 'c2000001'],
      ['reponse', 'w0000001'],
      // L'unité d'un examen est l'identifiant du module `examen` (décision 8).
      ['examen', cours.examen?.id],
    ]);
    expect(evenements[2]).toMatchObject({ type: 'examen', resultat });
    // Des instants strictement croissants : l'ordre ne dépend pas des `id` tirés au hasard.
    const instants = evenements.map(({ repondu_a }) => Date.parse(repondu_a));
    expect(instants[0]).toBeLessThan(instants[1]);
    expect(instants[1]).toBeLessThan(instants[2]);
    expect(trierEvenements(progression().evenements)).toEqual(evenements);
    expect(progression().evenements).toEqual(evenements);
    expect(progression().etats.get('w0000001')).toMatchObject({ boite: 1, fausses: 1 });
    expect(progression().enAttente).toBe(3);
  });

  it('une_reponse_synchronise_trois_secondes_apres_la_derniere', async () => {
    await afficher();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

    await act(async () => {
      await progression().enregistrer('c1000001', true, 'retournee');
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
      await progression().enregistrer('c1000002', false, 'retournee');
      await vi.advanceTimersByTimeAsync(2999);
    });
    // Une seule synchronisation, celle du montage, tant que les réponses se suivent.
    expect(synchroniserCours).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(synchroniserCours).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
    await waitFor(() => expect(progression().enCours).toBe(false));
  });

  it('quitter_le_cours_dans_les_3_s_envoie_quand_meme', async () => {
    const { unmount } = render(<Sonde personne={ALICE} cours={cours} />);
    await waitFor(() => expect(progression().enCours).toBe(false));
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    await act(async () => {
      await progression().enregistrer('c1000001', true, 'retournee');
    });

    // L'écran est quitté avant les 3 s : la synchronisation programmée part tout de suite, pour
    // la même personne et le même cours (décision 15).
    unmount();
    await vi.waitFor(() => expect(synchroniserCours).toHaveBeenCalledTimes(2));
    expect(vi.mocked(synchroniserCours).mock.calls[1]?.slice(1)).toEqual([ALICE, ID]);
    // Et pas une seconde fois à l'échéance.
    await vi.advanceTimersByTimeAsync(5000);
    expect(synchroniserCours).toHaveBeenCalledTimes(2);
  });

  it('quitter_le_cours_hors_ligne_demande_la_synchronisation_en_arriere_plan', async () => {
    const { unmount } = render(<Sonde personne={ALICE} cours={cours} />);
    await waitFor(() => expect(progression().enCours).toBe(false));
    await act(async () => {
      await progression().enregistrer('c1000001', true, 'retournee');
    });
    vi.mocked(synchroniserCours).mockResolvedValue({ etat: 'hors_ligne', enAttente: 1 });

    // L'écran est quitté dans les 3 s, sans réseau : l'envoi part tout de suite, échoue, et le
    // service worker est chargé de le refaire au retour du réseau (décision 15).
    unmount();

    await vi.waitFor(() => expect(demanderSyncArrierePlan).toHaveBeenCalledTimes(1));
    expect(synchroniserCours).toHaveBeenCalledTimes(2);
  });

  it('retour_du_reseau_et_passage_en_arriere_plan_synchronisent', async () => {
    const { unmount } = render(<Sonde personne={ALICE} cours={cours} />);
    await waitFor(() => expect(progression().enCours).toBe(false));

    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    await waitFor(() => expect(synchroniserCours).toHaveBeenCalledTimes(2));
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await waitFor(() => expect(synchroniserCours).toHaveBeenCalledTimes(3));

    // L'écran quitté (une autre personne s'est connectée, par exemple), ses déclencheurs ne
    // synchronisent plus rien, pas même dans l'instant qui suit.
    unmount();
    window.dispatchEvent(new Event('online'));
    document.dispatchEvent(new Event('visibilitychange'));
    await new Promise((resolve) => setTimeout(resolve, 50));
    window.dispatchEvent(new Event('online'));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(synchroniserCours).toHaveBeenCalledTimes(3);
  });

  it('le_retour_sur_la_page_relit_le_jour', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 9, 17, 23, 30));
    await afficher();
    expect(progression().aujourdhui).toBe('2026-10-17');

    // La nuit passe, l'application reste ouverte en arrière-plan, puis revient au premier plan.
    vi.setSystemTime(new Date(2026, 9, 18, 7, 0));
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    await waitFor(() => expect(progression().aujourdhui).toBe('2026-10-18'));
  });

  it('apres_minuit_un_rebelle_repondu_la_veille_n_est_plus_ecarte', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 9, 17, 23, 30));
    const unite = 'c1000001';
    await afficher();
    // Sue une première fois, puis une faute par jour jusqu'au seuil : la dernière est du 17 octobre.
    const seuil = seuilDesRebelles(cours.cours);
    for (let n = 0; n <= seuil; n++) {
      vi.setSystemTime(new Date(2026, 9, 17 - seuil + n, 23, 30));
      await act(async () => {
        await progression().enregistrer(unite, n === 0, 'retournee');
      });
    }
    await waitFor(() => expect([...progression().ecartes]).toEqual([unite]));

    // Rien n'est répondu : seul le jour change, et le calcul en dépend.
    vi.setSystemTime(new Date(2026, 9, 18, 0, 5));
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    await waitFor(() => expect(progression().aujourdhui).toBe('2026-10-18'));
    expect([...progression().rebelles]).toEqual([unite]);
    expect(progression().ecartes.size).toBe(0);
  });

  it('le_demontage_retire_l_ecouteur_du_retour_sur_la_page', async () => {
    const poses = vi.spyOn(document, 'addEventListener');
    const retires = vi.spyOn(document, 'removeEventListener');
    const ecouteurs = (espion: { mock: { calls: unknown[][] } }) =>
      espion.mock.calls.filter(([type]) => type === 'visibilitychange').map(([, ecoute]) => ecoute);
    await afficher();
    expect(ecouteurs(poses).length).toBeGreaterThan(0);

    cleanup();

    // Preact retire les effets un peu après le démontage : ceux du test d'avant peuvent s'y ajouter.
    await waitFor(() =>
      expect(ecouteurs(retires)).toEqual(expect.arrayContaining(ecouteurs(poses))),
    );
    poses.mockRestore();
    retires.mockRestore();
  });

  it('hors_ligne_demande_la_synchronisation_en_arriere_plan', async () => {
    vi.mocked(synchroniserCours).mockResolvedValue({ etat: 'hors_ligne', enAttente: 1 });

    await afficher();

    expect(demanderSyncArrierePlan).toHaveBeenCalledTimes(1);
    // À jour, rien n'est demandé au service worker.
    vi.mocked(synchroniserCours).mockResolvedValue({ etat: 'a_jour', enAttente: 0 });
    act(() => progression().finDeSeance());
    await waitFor(() => expect(progression().synchro).toBe('a_jour'));
    expect(demanderSyncArrierePlan).toHaveBeenCalledTimes(1);
  });

  it('stockage_indisponible_se_signale', async () => {
    page.base = undefined;

    await afficher();

    expect(progression().stockageIndisponible).toBe(true);
    expect(progression().charge).toBe(true);
  });

  it('fin_de_seance_synchronise', async () => {
    await afficher();
    vi.mocked(synchroniserCours).mockResolvedValue({ etat: 'hors_ligne', enAttente: 2 });

    act(() => progression().finDeSeance());

    expect(progression().enCours).toBe(true);
    await waitFor(() => expect(progression().enCours).toBe(false));
    expect(synchroniserCours).toHaveBeenCalledTimes(2);
    expect(progression().synchro).toBe('hors_ligne');
    expect(progression().enAttente).toBe(2);
  });

  it('une_reponse_ne_recalcule_que_son_unite', async () => {
    const base = page.base as BaseLocale;
    await ajouterEvenement(base, ALICE, reponseDeTest(1, 'c1000001', true, '2026-10-10'));
    await ajouterEvenement(base, ALICE, reponseDeTest(2, 'c1000002', false, '2026-10-10'));
    await afficher();
    const avant = progression();

    await act(async () => {
      await progression().enregistrer('c1000001', false, 'retournee');
    });

    expect(progression().etats.get('c1000002')).toBe(avant.etats.get('c1000002'));
    expect(progression().fautes.get('c1000002')).toBe(avant.fautes.get('c1000002'));
    expect(progression().etats.get('c1000001')).not.toBe(avant.etats.get('c1000001'));
    expect(progression().etats.get('c1000001')).toEqual(
      ordonnanceurDuCours(cours)(progression().evenements).get('c1000001'),
    );
  });

  it('une_synchronisation_sans_nouveaute_ne_recalcule_rien', async () => {
    const base = page.base as BaseLocale;
    await ajouterEvenement(base, ALICE, reponseDeTest(1, 'c1000001', true, '2026-10-10'));
    await ajouterEvenement(base, ALICE, reponseDeTest(2, 'c1000002', false, '2026-10-11'));
    await afficher();
    const avant = progression();

    act(() => progression().finDeSeance());
    await waitFor(() => expect(progression().enCours).toBe(false));

    expect(synchroniserCours).toHaveBeenCalledTimes(2);
    expect(progression().evenements).toBe(avant.evenements);
    expect(progression().etats).toBe(avant.etats);
    expect(progression().fautes).toBe(avant.fautes);
    expect(progression().rebelles).toBe(avant.rebelles);
  });

  it('une_synchronisation_ne_relit_le_journal_que_s_il_a_change', async () => {
    const base = await afficher();
    expect(page.lectures).toBe(1);
    await act(async () => {
      await progression().enregistrer('c2000001', true, 'retournee');
    });
    act(() => progression().finDeSeance());
    await waitFor(() => expect(progression().enCours).toBe(false));
    // Sa propre réponse, l'écran la connaît déjà : rien n'est relu.
    expect(page.lectures).toBe(1);

    // Un autre onglet du navigateur range dans la même base : son événement se compte, et paraît.
    await ajouterEvenement(base, ALICE, reponseDeTest(2, 'c1000002', true, '2026-10-11'));
    act(() => progression().finDeSeance());
    await waitFor(() => expect(progression().evenements).toHaveLength(2));
    expect(page.lectures).toBe(2);
  });

  it('un_recalcul_qui_echoue_est_rattrape_par_la_synchronisation_suivante', async () => {
    const base = page.base as BaseLocale;
    await ajouterEvenement(base, ALICE, reponseDeTest(1, 'c1000001', true, '2026-10-10'));
    const erreur = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      // Au lancement, tout échoue : l'écran est vide.
      page.echecDuLancement = true;
      page.echecDuDomaine = true;
      await afficher();
      expect(progression().evenements).toHaveLength(0);
      page.echecDuLancement = false;
      page.echecDuDomaine = false;
      act(() => progression().finDeSeance());
      await waitFor(() => expect(progression().evenements).toHaveLength(1));

      // Puis sur une seule réponse, rangée mais pas recalculée.
      page.echecDuDomaine = true;
      await act(async () => {
        await progression().enregistrer('c1000002', true, 'retournee');
      });
      expect(progression().evenements).toHaveLength(1);
      page.echecDuDomaine = false;
      act(() => progression().finDeSeance());
      await waitFor(() => expect(progression().evenements).toHaveLength(2));
    } finally {
      erreur.mockRestore();
    }
  });

  it('un_appareil_sans_historique_l_attend_jusqu_a_la_premiere_synchronisation', async () => {
    let finir = () => {};
    vi.mocked(synchroniserCours).mockImplementation(async (b, personne, idCours) => {
      await new Promise<void>((resolve) => {
        finir = resolve;
      });
      const recu = reponseDeTest(1, 'c1000001', true, '2026-10-10');
      await recevoirEvenements(b, personne, idCours, [recu], 1);
      return { etat: 'a_jour', enAttente: 0 };
    });
    render(<Sonde personne={ALICE} cours={cours} />);
    await waitFor(() => expect(progression().historiqueAttendu).toBe(true));
    expect(progression().charge).toBe(true);
    await waitFor(() => expect(synchroniserCours).toHaveBeenCalledTimes(1));
    finir();
    await waitFor(() => expect(progression().historiqueAttendu).toBe(false));
    // L'historique est là au moment où l'attente finit : pas de journée fausse entre les deux.
    expect(progression().evenements).toHaveLength(1);
    cleanup();

    // Le même appareil, ensuite : plus rien à attendre, même le temps d'une synchronisation.
    render(<Sonde personne={ALICE} cours={cours} />);
    await waitFor(() => expect(progression().charge).toBe(true));
    expect(progression().historiqueAttendu).toBe(false);
    await waitFor(() => expect(synchroniserCours).toHaveBeenCalledTimes(2));
    finir();
    await waitFor(() => expect(progression().enCours).toBe(false));
  });

  it('sans_reseau_ou_s_il_tarde_l_historique_ne_se_fait_plus_attendre', async () => {
    vi.mocked(synchroniserCours).mockResolvedValueOnce({ etat: 'hors_ligne', enAttente: 0 });
    await afficher();
    expect(progression().historiqueAttendu).toBe(false);
    cleanup();

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    vi.mocked(synchroniserCours).mockReturnValue(new Promise(() => {}));
    render(<Sonde personne={BERTHE} cours={cours} />);
    // `vi.waitFor` fait lui-même avancer l'horloge, d'un peu : la marge d'une seconde.
    await vi.waitFor(() => expect(progression().historiqueAttendu).toBe(true));
    act(() => void vi.advanceTimersByTime(ATTENTE_DE_L_HISTORIQUE_MS - 1_000));
    expect(progression().historiqueAttendu).toBe(true);
    act(() => void vi.advanceTimersByTime(1_000));
    expect(progression().historiqueAttendu).toBe(false);
  });

  it('un_journal_deja_lu_ou_une_reponse_d_ici_ne_font_rien_attendre', async () => {
    vi.mocked(synchroniserCours).mockReturnValue(new Promise(() => {}));
    const base = page.base as BaseLocale;
    // Le serveur a déjà rendu ce journal, et plus rien n'en reste ici.
    const recu = reponseDeTest(1, 'c1000001', true, '2026-10-10');
    await recevoirEvenements(base, ALICE, ID, [recu], 1);
    await base.clear('evenements');
    // Une réponse donnée ici, et jamais de lecture.
    await ajouterEvenement(base, BERTHE, reponseDeTest(2, 'c1000001', true, '2026-10-10'));
    for (const personne of [ALICE, BERTHE]) {
      render(<Sonde personne={personne} cours={cours} />);
      await waitFor(() => expect(progression().charge).toBe(true));
      expect(progression().historiqueAttendu).toBe(false);
      cleanup();
    }
  });

  it('l_attente_d_une_personne_ne_finit_pas_celle_de_la_suivante', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const fins: (() => void)[] = [];
    vi.mocked(synchroniserCours).mockImplementation(
      () => new Promise((resolve) => fins.push(() => resolve({ etat: 'a_jour', enAttente: 0 }))),
    );
    // La synchronisation finit, et tout ce qu'elle entraîne a le temps de se faire.
    const finir = (rang: number) =>
      act(async () => {
        fins[rang]?.();
        // Les lectures de la base passent par `setImmediate`, que le test ne fausse pas.
        for (let n = 0; n < 50; n++) await new Promise((resolve) => setImmediate(resolve));
      });
    const { rerender } = render(<Sonde personne={ALICE} cours={cours} />);
    await vi.waitFor(() => expect(fins).toHaveLength(1));
    act(() => void vi.advanceTimersByTime(ATTENTE_DE_L_HISTORIQUE_MS - 2_000));
    rerender(<Sonde personne={BERTHE} cours={cours} />);
    await vi.waitFor(() => expect(fins).toHaveLength(2));
    // La première attente aurait fini ici, par son délai puis par sa synchronisation.
    act(() => void vi.advanceTimersByTime(2_000));
    expect(progression().historiqueAttendu).toBe(true);
    await finir(0);
    expect(progression().historiqueAttendu).toBe(true);
    await finir(1);
    expect(progression().historiqueAttendu).toBe(false);
  });

  it('un_autre_journal_du_meme_nombre_se_relit', async () => {
    const base = page.base as BaseLocale;
    await ajouterEvenement(base, ALICE, reponseDeTest(1, 'c1000001', true, '2026-10-10'));
    await afficher();
    // Un autre onglet a abandonné la réponse, puis en a donné une autre.
    await base.clear('evenements');
    await ajouterEvenement(base, ALICE, reponseDeTest(2, 'c1000002', true, '2026-10-11'));

    act(() => progression().finDeSeance());

    await waitFor(() => expect(progression().etats.has('c1000002')).toBe(true));
  });

  it('une_reponse_datee_d_avant_apportee_par_la_synchronisation_recalcule_son_unite', async () => {
    const base = page.base as BaseLocale;
    const un = reponseDeTest(1, 'c1000001', true, '2026-10-12');
    const deux = reponseDeTest(2, 'c1000002', true, '2026-10-12');
    await ajouterEvenement(base, ALICE, un);
    await ajouterEvenement(base, ALICE, deux);
    await afficher();
    const avant = progression();
    // Un autre appareil a répondu faux à `c1000001`, la veille.
    const dAilleurs = reponseDeTest(3, 'c1000001', false, '2026-10-11');
    vi.mocked(synchroniserCours).mockImplementation(async (b, personne, idCours) => {
      await recevoirEvenements(b, personne, idCours, [dAilleurs], 1);
      return { etat: 'a_jour', enAttente: 0 };
    });

    act(() => progression().finDeSeance());
    await waitFor(() => expect(progression().enCours).toBe(false));

    const tous = [un, deux, dAilleurs];
    expect(progression().evenements).toEqual(trierEvenements(tous));
    expect(progression().etats.get('c1000001')).toEqual(
      ordonnanceurDuCours(cours)(tous).get('c1000001'),
    );
    expect(progression().etats.get('c1000001')).not.toEqual(avant.etats.get('c1000001'));
    expect(progression().etats.get('c1000002')).toBe(avant.etats.get('c1000002'));
  });

  it('un_examen_remis_recalcule_ses_unites', async () => {
    await ajouterEvenement(
      page.base as BaseLocale,
      ALICE,
      reponseDeTest(1, 'c1000003', true, '2026-10-10'),
    );
    await afficher();
    const avant = progression();

    await act(async () => {
      await remettreUnExamen();
    });

    const complet = ordonnanceurDuCours(cours)(progression().evenements);
    expect(progression().etats.has('c2000001')).toBe(true);
    expect(progression().etats.get('c2000001')).toEqual(complet.get('c2000001'));
    expect(progression().etats.get('w0000001')).toEqual(complet.get('w0000001'));
    expect(progression().etats.get('c1000003')).toBe(avant.etats.get('c1000003'));
  });

  it('changer_les_reglages_du_cours_refait_tout_sans_relire_le_journal', async () => {
    const base = page.base as BaseLocale;
    const jours = ['2026-10-01', '2026-10-03', '2026-10-08', '2026-10-21'];
    for (const [i, jour] of jours.entries()) {
      await ajouterEvenement(base, ALICE, reponseDeTest(i + 1, 'c1000001', true, jour));
    }
    const { rerender } = render(<Sonde personne={ALICE} cours={cours} />);
    await waitFor(() => expect(progression().enCours).toBe(false));
    const avant = progression();
    expect(avant.etats.get('c1000001')?.echeance).toBe('2026-10-29');

    // Les mêmes réponses, la même personne, un autre cours préparé : les réglages ont changé.
    const fsrs = preparerCours({
      ...coursServiDeTest(),
      memoire: { algorithme: 'fsrs', retention: 0.9 },
    });
    rerender(<Sonde personne={ALICE} cours={fsrs} />);
    // M11-C8, M11-D9 : les posables suivent le cours.
    expect(posablesDuCours).toHaveBeenLastCalledWith(fsrs);

    const echeance = progression().etats.get('c1000001')?.echeance;
    expect(echeance).toBe(
      ordonnanceurDuCours(fsrs)(progression().evenements).get('c1000001')?.echeance,
    );
    expect((echeance ?? '') > ajouterJours('2026-10-21', 16)).toBe(true);
    expect(progression().evenements).toBe(avant.evenements);
    expect(synchroniserCours).toHaveBeenCalledTimes(1);

    // La copie de l'état reçoit le nouveau rejeu à la première arrivée : la seconde ne rejoue pas
    // l'unité de la première.
    await act(async () => {
      await progression().enregistrer('c1000002', true, 'retournee');
    });
    const apresLaPremiere = progression().etats.get('c1000001');
    await act(async () => {
      await progression().enregistrer('c1000002', false, 'retournee');
    });
    expect(progression().etats.get('c1000001')).toBe(apresLaPremiere);
  });

  it('changer_de_personne_repart_de_son_journal', async () => {
    const base = page.base as BaseLocale;
    await ajouterEvenement(base, ALICE, reponseDeTest(1, 'c1000001', true, '2026-10-10'));
    await ajouterEvenement(base, BERTHE, reponseDeTest(2, 'c1000002', true, '2026-10-10'));
    const { rerender } = render(<Sonde personne={ALICE} cours={cours} />);
    await waitFor(() => expect(progression().enCours).toBe(false));
    expect([...progression().etats.keys()]).toEqual(['c1000001']);

    rerender(<Sonde personne={BERTHE} cours={cours} />);

    await waitFor(() =>
      expect(progression().evenements.map(({ unite }) => unite)).toEqual(['c1000002']),
    );
    await waitFor(() => expect(progression().enCours).toBe(false));
    expect(progression().evenements).toHaveLength(1);
    expect([...progression().etats.keys()]).toEqual(['c1000002']);
  });

  it('deux_reponses_rapprochees_entrent_toutes_deux', async () => {
    await afficher();

    await act(async () => {
      await Promise.all([
        progression().enregistrer('c1000001', true, 'retournee'),
        progression().enregistrer('c1000002', false, 'retournee'),
      ]);
    });

    expect(progression().evenements).toHaveLength(2);
    expect([...progression().etats.keys()].sort()).toEqual(['c1000001', 'c1000002']);
  });

  it('une_reponse_donnee_pendant_la_lecture_du_journal_reste', async () => {
    await ajouterEvenement(
      page.base as BaseLocale,
      ALICE,
      reponseDeTest(1, 'c1000001', true, '2026-10-10'),
    );
    let relacher: () => void = () => {};
    page.apresLecture = new Promise<void>((resolu) => {
      relacher = resolu;
    });
    const rendus: [boolean, number][] = [];
    function Observe() {
      courante = useProgression(ALICE, cours);
      rendus.push([courante.charge, courante.evenements.length]);
      return null;
    }

    render(<Observe />);
    // La lecture du montage est faite, mais retenue : une réponse entre au journal pendant ce temps.
    await waitFor(() => expect(page.lectures).toBe(1));
    await act(async () => {
      await progression().enregistrer('c1000002', true, 'retournee');
    });
    await act(async () => {
      relacher();
    });
    await waitFor(() => expect(progression().charge).toBe(true));

    expect(rendus.some(([charge, nombre]) => charge && nombre < 2)).toBe(false);
    expect([...progression().etats.keys()].sort()).toEqual(['c1000001', 'c1000002']);
  });

  it('une_absence_part_avec_la_file_et_reste_hors_de_la_progression', async () => {
    const base = await afficher();
    const reglage = { libre: 7 as const, pause: null };

    await act(async () => {
      expect(await progression().changerAbsence(reglage)).toBe(true);
    });

    const [absence, ...autres] = await fileDuCours(base, ALICE, ID);
    expect(autres).toEqual([]);
    expect(absence).toMatchObject({ type: 'absence', cours: ID, unite: ID, resultat: reglage });
    expect(schemaEvenement.safeParse(absence).success).toBe(true);
    expect(planifierApresReponse).toHaveBeenCalledTimes(1);
    expect(progression().enAttente).toBe(1);
    expect(progression().absence).toEqual(reglage);
    expect(progression().evenements).toEqual([]);
    expect(progression().etats.size).toBe(0);
    // Des sept jours à venir, un seul est libre.
    const libre = progression().joursLibres;
    const semaine = Array.from({ length: 7 }, (_, i) => ajouterJours(progression().aujourdhui, i));
    expect(semaine.filter(libre)).toHaveLength(1);
  });

  it('une_absence_d_un_autre_appareil_arrive_a_la_synchronisation', async () => {
    const venue = absenceDeTest(ID, 1, '2026-10-01T08:00:00.000+02:00');
    vi.mocked(synchroniserCours).mockImplementation(async (base) => {
      await recevoirEvenements(base, ALICE, ID, [venue], 1);
      return { etat: 'a_jour', enAttente: 0 };
    });

    await afficher();

    expect(progression().absence).toEqual(venue.resultat);
    // Une réponse ne la remplace pas, et ne change pas les jours libres.
    const { joursLibres } = progression();
    await act(async () => {
      await progression().enregistrer('c1000001', true, 'retournee');
    });
    expect(progression().absence).toEqual(venue.resultat);
    expect(progression().joursLibres).toBe(joursLibres);
  });

  it('une_coche_part_avec_la_file_et_celle_d_un_autre_appareil_arrive', async () => {
    const base = await afficher();
    const { joursLibres } = progression();
    await act(async () => {
      expect(await progression().cocherObjectif('zzzz0001', true)).toBe(true);
    });
    expect(progression().joursLibres).toBe(joursLibres);
    const [coche, ...autres] = await fileDuCours(base, ALICE, ID);
    expect(autres).toEqual([]);
    expect(coche).toMatchObject({
      type: 'objectif',
      cours: ID,
      unite: 'zzzz0001',
      resultat: { atteint: true },
    });
    expect(schemaEvenement.safeParse(coche).success).toBe(true);
    expect(progression().objectifsAtteints).toEqual(new Set(['zzzz0001']));
    expect(progression().evenements).toEqual([]);

    const venue = cocheDeTest(ID, 1, 'zzzz0002', '2026-10-01T08:00:00.000+02:00');
    vi.mocked(synchroniserCours).mockImplementation(async (locale) => {
      await recevoirEvenements(locale, ALICE, ID, [venue], 1);
      return { etat: 'a_jour', enAttente: 0 };
    });
    await act(async () => {
      // Dans la même milliseconde, les deux gestes se rangeraient au hasard de leur identifiant.
      await new Promise((suite) => setTimeout(suite, 5));
      await progression().cocherObjectif('zzzz0001', false);
      progression().finDeSeance();
    });
    await vi.waitFor(() => expect(progression().objectifsAtteints).toEqual(new Set(['zzzz0002'])));
  });

  it('un_decalage_part_avec_la_file_et_celui_d_un_autre_appareil_le_remplace', async () => {
    const base = await afficher();
    expect(progression().decalages).toEqual([]);
    const { decalages, joursLibres } = progression();
    await act(async () => {
      await progression().cocherObjectif('zzzz0001', true);
    });
    expect(progression().decalages).toBe(decalages);
    const poses = [{ depuis: '2026-10-01', semaines: 2 }];
    await act(async () => {
      expect(await progression().decalerLeProgramme(poses)).toBe(true);
    });
    // Par son type : deux événements de la même milliseconde se rangent au hasard de leur identifiant.
    const pose = (await fileDuCours(base, ALICE, ID)).find(({ type }) => type === 'decalage');
    expect(pose).toMatchObject({ type: 'decalage', unite: ID, resultat: { decalages: poses } });
    expect(schemaEvenement.safeParse(pose).success).toBe(true);
    expect(progression().decalages).toEqual(poses);
    expect(progression().joursLibres).toBe(joursLibres);
    expect(progression().evenements).toEqual([]);

    // Plus tard, l'autre appareil est revenu en arrière.
    const venu = decalageDeTest(ID, 1, '2099-10-01T08:00:00.000+02:00', []);
    vi.mocked(synchroniserCours).mockImplementation(async (locale) => {
      await recevoirEvenements(locale, ALICE, ID, [venu], 1);
      return { etat: 'a_jour', enAttente: 0 };
    });
    await act(async () => progression().finDeSeance());
    await vi.waitFor(() => expect(progression().decalages).toEqual([]));
  });

  it('une_annulation_d_un_autre_appareil_retire_sa_reponse_et_elle_seule', async () => {
    const base = await afficher();
    const { joursLibres } = progression();
    await act(async () => {
      await progression().enregistrer('c1000001', true, 'retournee');
      await progression().enregistrer('c1000002', true, 'retournee');
    });
    const annulee = progression().evenements.find(({ unite }) => unite === 'c1000001');
    if (annulee === undefined) throw new Error('la réponse n’est pas au journal');
    const annulation = annulationDeTest(1, annulee, '2026-10-01T08:00:00.000+02:00');
    vi.mocked(synchroniserCours).mockImplementation(async (locale) => {
      await recevoirEvenements(locale, ALICE, ID, [annulation], 1);
      return { etat: 'a_jour', enAttente: 0 };
    });

    await act(async () => {
      await progression().finDeSeance();
    });

    await waitFor(() => expect(progression().evenements).toHaveLength(1));
    expect([...progression().etats.keys()]).toEqual(['c1000002']);
    expect(progression().joursLibres).toBe(joursLibres);
    // Au prochain lancement, le journal relu dit la même chose.
    expect(await journalDuCours(base, ALICE, ID)).toHaveLength(3);
    cleanup();
    await afficher();
    expect([...progression().etats.keys()]).toEqual(['c1000002']);
  });

  it('un_autre_cours_n_herite_pas_des_absences', async () => {
    const base = page.base as BaseLocale;
    await ajouterEvenement(base, ALICE, absenceDeTest(ID, 1, '2026-10-01T08:00:00.000+02:00'));
    const { rerender } = render(<Sonde personne={ALICE} cours={cours} />);
    await waitFor(() => expect(progression().absence.libre).toBe(7));

    const servi = coursServiDeTest();
    const autre = preparerCours({ ...servi, id: 'cm000002' });
    rerender(<Sonde personne={ALICE} cours={autre} />);
    await waitFor(() => expect(progression().absence.libre).toBeNull());
  });

  it('les_posables_ne_se_refont_pas_a_chaque_reponse', async () => {
    await afficher();

    await act(async () => {
      await progression().enregistrer('c1000001', true, 'retournee');
    });
    await act(async () => {
      await progression().enregistrer('c1000002', false, 'retournee');
    });

    expect(posablesDuCours).toHaveBeenCalledTimes(1);
  });

  it('une_erreur_du_domaine_n_est_pas_une_panne_du_stockage', async () => {
    const base = await afficher();
    const erreur = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      page.echecDuDomaine = true;
      let rangee: boolean | undefined;

      await act(async () => {
        rangee = await progression().enregistrer('c1000001', true, 'retournee');
      });

      expect(rangee).toBe(true);
      expect(progression().erreurEnregistrement).toBe(false);
      expect(erreur).toHaveBeenCalledTimes(1);
      expect(erreur).toHaveBeenCalledWith(
        'ancrage : le recalcul de la progression a échoué',
        expect.objectContaining({ message: 'panne du domaine' }),
      );
      expect(await evenementsDuCours(base, ALICE, ID)).toHaveLength(1);
    } finally {
      erreur.mockRestore();
    }
  });

  it('les_fautes_suivent_une_reponse', async () => {
    // Garde : sans la copie en dépendance, les rebelles gardent les fautes d'avant.
    await ajouterEvenement(
      page.base as BaseLocale,
      ALICE,
      reponseDeTest(1, 'c1000001', true, '2026-10-10'),
    );
    await afficher();
    const avant = progression().fautes.get('c1000001');

    await act(async () => {
      await progression().enregistrer('c1000001', false, 'retournee');
    });

    expect(progression().fautes.get('c1000001')).not.toEqual(avant);
  });

  it('une_erreur_du_domaine_dans_la_synchronisation_n_arrete_pas_ses_suites', async () => {
    await afficher();
    const erreur = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const dAilleurs = reponseDeTest(3, 'c1000001', false, '2026-10-11');
      vi.mocked(synchroniserCours).mockImplementation(async (b, personne, idCours) => {
        await recevoirEvenements(b, personne, idCours, [dAilleurs], 1);
        return { etat: 'hors_ligne', enAttente: 4 };
      });
      page.echecDuDomaine = true;

      act(() => progression().finDeSeance());
      await waitFor(() => expect(progression().enCours).toBe(false));

      expect(progression().synchro).toBe('hors_ligne');
      expect(progression().enAttente).toBe(4);
      expect(progression().stockageIndisponible).toBe(false);
      expect(erreur).toHaveBeenCalledTimes(1);
    } finally {
      erreur.mockRestore();
    }
  });

  it('une_erreur_du_domaine_au_lancement_n_est_pas_un_journal_illisible', async () => {
    await ajouterEvenement(
      page.base as BaseLocale,
      ALICE,
      reponseDeTest(1, 'c1000001', true, '2026-10-10'),
    );
    const erreur = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      page.echecDuLancement = true;

      await afficher();

      expect(progression().charge).toBe(true);
      expect(synchroniserCours).toHaveBeenCalledTimes(1);
      expect(erreur).toHaveBeenCalledWith(
        'ancrage : le recalcul de la progression a échoué',
        expect.objectContaining({ message: 'panne du domaine' }),
      );
    } finally {
      erreur.mockRestore();
    }
  });
  it('une_fiche_corrigee_qui_a_des_saisies_est_jugee_au_montage', async () => {
    const base = page.base as BaseLocale;
    await remplirLaFiche(base);
    // Comme la vraie : ce qui attend est ce que la file contient à cet instant.
    vi.mocked(synchroniserCours).mockImplementation(async (b, personne, idCours) => ({
      etat: 'en_attente',
      enAttente: (await fileDuCours(b, personne, idCours)).length,
    }));

    await afficher();

    await waitFor(() => expect(anticipees(progression().evenements)).toEqual(JUGEES));
    expect(anticipees(await evenementsDuCours(base, ALICE, ID))).toEqual(JUGEES);
    expect(anticipees(await fileDuCours(base, ALICE, ID))).toEqual(JUGEES);
    await waitFor(() => expect(progression().enAttente).toBe(2));
    expect(planifierApresReponse).toHaveBeenCalledTimes(1);
    // Le passage fini est compté : l'écran relit les saisies.
    await waitFor(() => expect(progression().jugementsDesFiches).toBe(1));
    // Hors des révisions : aucune échéance n'en naît.
    expect(progression().etats.has('fb000007')).toBe(false);
    expect(progression().etats.has('fb000008')).toBe(false);
    // Seule la question ouverte garde sa saisie, pour l'auto-jugement.
    expect(await lireLesSaisies(base, ALICE, ID, FICHE)).toStrictEqual({
      rendue: true,
      elements: { fb000013: { valeur: 'Sie entgiftet.', saisiA: SAISI_A } },
    });
    for (const evenement of await evenementsDuCours(base, ALICE, ID)) {
      expect(schemaEvenement.safeParse(evenement).success).toBe(true);
      expect(evenement.appareil).toBe(identifiantAppareil());
    }
  });

  it('un_second_passage_ne_rejuge_rien', async () => {
    const base = page.base as BaseLocale;
    await remplirLaFiche(base);
    await afficher();
    await waitFor(() => expect(anticipees(progression().evenements)).toEqual(JUGEES));
    cleanup();

    await afficher();

    await waitFor(() => expect(progression().charge).toBe(true));
    expect(await evenementsDuCours(base, ALICE, ID)).toHaveLength(2);
    expect(anticipees(progression().evenements)).toEqual(JUGEES);
  });

  it('la_fiche_arrivee_corrigee_sans_demontage_est_jugee_au_changement', async () => {
    const base = page.base as BaseLocale;
    await remplirLaFiche(base);
    const aVenir = coursAvecFicheAVenir();
    const { rerender } = render(<Sonde personne={ALICE} cours={aVenir} />);
    await waitFor(() => expect(progression().enCours).toBe(false));
    // Encore à venir : les saisies restent, rien n'est jugé.
    expect(Object.keys((await lireLesSaisies(base, ALICE, ID, FICHE)).elements)).toHaveLength(4);
    expect(anticipees(progression().evenements)).toEqual([]);

    rerender(<Sonde personne={ALICE} cours={cours} />);

    await waitFor(() => expect(anticipees(progression().evenements)).toEqual(JUGEES));
    await waitFor(() => expect(progression().enAttente).toBe(2));
  });

  it('les_saisies_d_une_fiche_qui_n_est_plus_au_cours_sont_effacees', async () => {
    const base = page.base as BaseLocale;
    await remplirLaFiche(base);
    // Celles d'un autre cours ne sont pas touchées.
    await ecrireLaSaisie(base, ALICE, 'autre001', FICHE, 'fb000008', true, SAISI_A);
    render(<Sonde personne={ALICE} cours={coursSansFiche()} />);

    await waitFor(async () => expect(await fichesAvecSaisies(base, ALICE, ID)).toEqual([]));
    expect(await fichesAvecSaisies(base, ALICE, 'autre001')).toEqual([FICHE]);
    expect(await evenementsDuCours(base, ALICE, ID)).toEqual([]);
  });

  it('une_copie_de_l_appareil_ne_fait_pas_le_menage', async () => {
    // La copie de l'appareil peut être plus ancienne que celle où la fiche était à venir : seule
    // une copie lue au réseau dit qu'une fiche n'est plus au cours.
    const base = page.base as BaseLocale;
    await remplirLaFiche(base);
    const { rerender } = render(
      <Sonde personne={ALICE} cours={coursSansFiche()} duReseau={false} />,
    );
    await waitFor(() => expect(progression().jugementsDesFiches).toBe(1));
    expect(await fichesAvecSaisies(base, ALICE, ID)).toEqual([FICHE]);

    rerender(<Sonde personne={ALICE} cours={coursSansFiche()} duReseau={true} />);

    await waitFor(async () => expect(await fichesAvecSaisies(base, ALICE, ID)).toEqual([]));
  });

  it('une_saisie_gardee_dont_l_element_est_repondu_est_effacee', async () => {
    const base = page.base as BaseLocale;
    await ecrireLaSaisie(base, ALICE, ID, FICHE, 'fb000013', 'Sie entgiftet.', SAISI_A);
    await ajouterEvenement(base, ALICE, reponseDeTest(1, 'fb000013', true, '2026-12-02'));

    await afficher();

    await waitFor(async () => expect(await fichesAvecSaisies(base, ALICE, ID)).toEqual([]));
  });

  it('un_echec_du_stockage_laisse_les_saisies', async () => {
    const base = page.base as BaseLocale;
    await remplirLaFiche(base);
    const put = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
      throw new DOMException('plein', 'QuotaExceededError');
    });
    const erreur = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      await afficher();
      // Le passage du jugement est fini, et il a bien essayé d'écrire ; l'échec se signale.
      await waitFor(() => expect(progression().jugementsDesFiches).toBe(1));
      expect(put).toHaveBeenCalled();
      expect(erreur).toHaveBeenCalledWith(
        'ancrage : le jugement d’une fiche remplie avant sa correction a échoué',
        expect.anything(),
      );
    } finally {
      put.mockRestore();
      erreur.mockRestore();
    }
    expect(Object.keys((await lireLesSaisies(base, ALICE, ID, FICHE)).elements)).toHaveLength(4);
    expect(await evenementsDuCours(base, ALICE, ID)).toEqual([]);
  });

  it('rendre_la_fiche_enregistre_ses_reponses_ordinaires_dans_l_ordre_du_papier', async () => {
    const base = page.base as BaseLocale;
    await ecrireLaSaisie(base, ALICE, ID, FICHE, 'fb000012', null, SAISI_A);
    await ecrireLaSaisie(base, ALICE, ID, FICHE, 'fb000008', true, SAISI_A);
    await ecrireLaSaisie(base, ALICE, ID, FICHE, 'fb000013', 'Sie entgiftet.', SAISI_A);
    await ecrireLaSaisie(base, ALICE, ID, FICHE, 'fb000001', 'Organ im Brustkorb', SAISI_B);
    await afficher();
    await waitFor(() => expect(progression().jugementsDesFiches).toBe(1));
    // Le chargement ne corrige pas une fiche qui se remplit encore.
    expect(progression().evenements).toEqual([]);
    const fiche = cours.feuilles.find(({ id }) => id === FICHE) as ModuleServiDe<'feuille'>;
    const avant = Date.now();

    await act(async () => expect(await progression().rendreLaFiche(fiche)).toBe(true));

    const { evenements } = progression();
    expect(evenements.map((e) => [e.unite, e.resultat])).toEqual([
      ['fb000001', { juste: true, mode: 'association' }],
      ['fb000008', { juste: true, mode: 'choix' }],
      ['fb000012', { juste: false, mode: 'saisie' }],
    ]);
    // L'heure est celle d'« Abgeben », pas celle de la saisie.
    const heures = evenements.map((e) => Date.parse(e.repondu_a));
    expect(heures[0]).toBeGreaterThanOrEqual(avant);
    expect(heures).toEqual([heures[0], heures[0] + 1, heures[0] + 2]);
    // Ce sont des réponses ordinaires : la fiche entre dans les révisions.
    expect(progression().etats.has('fb000008')).toBe(true);
    expect(progression().enAttente).toBe(3);
    expect(progression().jugementsDesFiches).toBe(2);
    expect(await fileDuCours(base, ALICE, ID)).toHaveLength(3);
    expect(Object.keys((await lireLesSaisies(base, ALICE, ID, FICHE)).elements)).toEqual([
      'fb000013',
    ]);
  });

  it('rendre_la_fiche_qui_echoue_le_dit_et_garde_les_saisies', async () => {
    const base = page.base as BaseLocale;
    await ecrireLaSaisie(base, ALICE, ID, FICHE, 'fb000008', true, SAISI_A);
    await afficher();
    await waitFor(() => expect(progression().jugementsDesFiches).toBe(1));
    const fiche = cours.feuilles.find(({ id }) => id === FICHE) as ModuleServiDe<'feuille'>;
    const put = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
      throw new DOMException('plein', 'QuotaExceededError');
    });
    try {
      await act(async () => expect(await progression().rendreLaFiche(fiche)).toBe(false));
    } finally {
      put.mockRestore();
    }
    expect(progression().evenements).toEqual([]);
    expect((await lireLesSaisies(base, ALICE, ID, FICHE)).elements.fb000008?.valeur).toBe(true);
  });
});
