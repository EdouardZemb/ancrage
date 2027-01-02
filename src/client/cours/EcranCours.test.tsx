// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CHAPITRE_1,
  CHAPITRE_2,
  coursAvecFicheAVenirDeTest,
  coursSans,
  coursServiDeTest,
  coursServiParLaV030,
} from '../../domaine/cours/cours.fixture.js';
import { preparerCours } from '../../domaine/cours/prepare.js';
import type { CoursServi } from '../../domaine/cours/servi.js';
import { decalageDeTest } from '../../domaine/evenements.fixture.js';
import { hasardDeterministe } from '../../domaine/hasard.js';
import { ajouterJours, horodatage, jourDe } from '../../domaine/journal/temps.js';
import { posablesDuCours } from '../../domaine/seances/heute.js';
import {
  ErreurApi,
  type LectureDuCours,
  lireCours,
  lireLesMots,
  listerCours,
  type Moi,
} from '../api.js';
import { identifiantAppareil } from '../appareil.js';
import { enAttente } from '../attente.fixture.js';
import { contexteAppDeTest, dansLApp } from '../contexte.fixture.js';
import { annulerSynchrosProgrammees } from '../declencheurs.js';
import { differerApresLeRendu } from '../mise-a-jour.js';
import { json } from '../reponse.fixture.js';
import { naviguer, surNavigation, useChemin } from '../routeur.js';
import { type Seance, seanceEnCours } from '../seance.js';
import { fermerLesBasesDeTest, ouvrirBaseDeTest } from '../stockage/base-locale.fixture.js';
import type { BaseLocale } from '../stockage/base-locale.js';
import {
  copieDuCours,
  coursLocal,
  enregistrerCours,
  enregistrerListe,
} from '../stockage/cours-local.js';
import { ALICE } from '../stockage/evenements.fixture.js';
import {
  ajouterEvenement,
  ajouterEvenements,
  evenementsDuCours,
  recevoirEvenements,
} from '../stockage/journal-local.js';
import { ecrireLaSaisie, fichesAvecSaisies, rendreLaFiche } from '../stockage/saisies-locales.js';
import { type EtatSynchro, synchroniserCours } from '../synchro.js';
import { textes } from '../textes.js';
import { ficheOuverteDeTest, reponseDeTest } from './contexte-cours.fixture.js';
import { useCours } from './contexte-cours.js';
import { EcranCours, synchroCalme, texteDeSynchro } from './EcranCours.js';
import { Epreuve } from './onglets/ExamenEpreuve.js';
import { repondreALaQuestion } from './onglets/onglets.fixture.js';
import { Quiz } from './onglets/Quiz.js';
import { TEXTES_COURS } from './textes-cours.js';

const page = vi.hoisted(() => ({ base: undefined as BaseLocale | undefined }));
vi.mock('../stockage/base-de-la-page.js', () => ({
  baseDeLaPage: async () => {
    if (page.base === undefined) throw new Error('base de test absente');
    return page.base;
  },
}));
vi.mock('../synchro.js', async (original) => ({
  ...(await original<typeof import('../synchro.js')>()),
  synchroniserCours: vi.fn(),
}));
vi.mock('../api.js', async (original) => ({
  ...(await original<typeof import('../api.js')>()),
  lireCours: vi.fn(),
  listerCours: vi.fn(),
  lireLesMots: vi.fn(),
}));
// Une liste inventée : la vraie change à chaque version. Seul un compte daté la voit.
vi.mock('../nouveautes.js', async (original) => ({
  ...(await original<typeof import('../nouveautes.js')>()),
  NOUVEAUTES: (await import('../nouveautes.fixture.js')).NOUVEAUTES_QUI_CITENT,
}));
// Le quiz, réel, mais dont un test fait échouer le rendu (1e-D13).
vi.mock('./onglets/Quiz.js', async (original) => {
  const reel = await original<typeof import('./onglets/Quiz.js')>();
  return { ...reel, Quiz: vi.fn(reel.Quiz) };
});
// De même la question d'un examen ouvert, qui n'a rien autour (U3-D1).
vi.mock('./onglets/ExamenEpreuve.js', async (original) => {
  const reel = await original<typeof import('./onglets/ExamenEpreuve.js')>();
  return { ...reel, Epreuve: vi.fn(reel.Epreuve) };
});

const t = TEXTES_COURS.de;
const MOI: Moi = { id: ALICE, nomAffiche: 'Alice Test', langue: 'fr', proprietaire: false };
const servi = coursServiDeTest();
const ID = servi.id;
/** Ce que `lireCours` rend d'un contenu que le serveur a servi. */
const lu = (contenu: unknown, empreinte?: string): LectureDuCours => ({ contenu, empreinte });

type OngletDeTest =
  | 'apercu'
  | 'heute'
  | 'planning'
  | 'cartes'
  | 'quiz'
  | 'mots'
  | 'schemas'
  | 'textes'
  | 'exercices'
  | 'feuilles'
  | 'examen'
  | 'progression'
  | 'recherche';

const definirMoi = vi.fn();

function ecran(onglet: OngletDeTest) {
  return dansLApp(
    <EcranCours cours={ID} onglet={onglet} />,
    contexteAppDeTest({ langue: 'fr', moi: MOI, definirMoi }),
  );
}

function afficher(onglet: OngletDeTest = 'apercu') {
  const rendu = render(ecran(onglet));
  // Passer à un autre onglet : l'écran reste, seul l'onglet de l'adresse change.
  return { ...rendu, ouvrir: (suivant: OngletDeTest) => rendu.rerender(ecran(suivant)) };
}

/** Chaque onglet s'affiche à son adresse : son repère est à l'écran, et c'est lui qui est choisi. */
async function attendreLesOnglets(onglets: readonly (readonly [OngletDeTest, string | RegExp])[]) {
  for (const [onglet, repere] of onglets) {
    history.replaceState(null, '', `/cours/${ID}/${onglet}`);
    afficher(onglet);

    expect(await screen.findByText(repere)).toBeTruthy();
    expect(screen.getByRole('tab', { selected: true }).id).toBe(`onglet-${onglet}`);
    cleanup();
  }
}

/** Les préférences des cartes : le chapitre 1, dans le sens direct (une carte se retourne). */
function cartesDirectes(): void {
  localStorage.setItem(
    `ancrage.preferences.${ALICE}.${ID}`,
    JSON.stringify({
      cartes: { chapitre: CHAPITRE_1, sens: 'direct', saisie: true, saisieChoisie: false },
    }),
  );
}

/** Les préférences des cartes : le chapitre 1, dans le sens inverse, le terme à taper. */
function cartesATaper(): void {
  const cartes = { chapitre: CHAPITRE_1, sens: 'inverse', saisie: true, saisieChoisie: true };
  localStorage.setItem(`ancrage.preferences.${ALICE}.${ID}`, JSON.stringify({ cartes }));
}

/** Une préférence du cours, hors de la carte : le reste vient des valeurs par défaut. */
function preferer(onglet: string, valeur: unknown): void {
  localStorage.setItem(`ancrage.preferences.${ALICE}.${ID}`, JSON.stringify({ [onglet]: valeur }));
}

/**
 * Tout ce qui n'est pas une carte est dû aujourd'hui : la séance du jour ne pose alors aucune
 * carte, dont la réponse avance seule la file, et son premier geste est un verdict en attente.
 */
async function semerDesDuesSansCarte(): Promise<void> {
  const maintenant = Date.now();
  const aujourdhui = jourDe(horodatage(maintenant, -new Date(maintenant).getTimezoneOffset()));
  const ids = posablesDuCours(preparerCours(servi))
    // Ni carte ni mot : un mot se bâtit une fois sur deux, au hasard de l'écran, et le geste du
    // test ne sait pas le bâtir (l'échec ne se voyait qu'un lancement sur quelques-uns).
    .filter((p) => p.genre !== 'carte' && p.genre !== 'mot')
    .map(({ id }) => id);
  for (const [n, id] of ids.entries()) {
    await ajouterEvenement(
      page.base as BaseLocale,
      ALICE,
      reponseDeTest(n, id, false, ajouterJours(aujourdhui, -7)),
    );
  }
}

/** Une copie d'avant sur l'appareil, et un serveur dont le test règle la réponse. */
async function avecUneCopieAncienne() {
  await enregistrerCours(page.base as BaseLocale, ALICE, {
    ...coursServiDeTest(),
    titre: 'Alter Übungskurs',
  });
  const reseau = enAttente<LectureDuCours>();
  vi.mocked(lireCours).mockReturnValue(reseau.promesse);
  return { reseau };
}

/** Le contenu venu du serveur est dans l'appareil, et l'écran a eu le temps de le prendre. */
async function titreRange(titre: string): Promise<void> {
  await waitFor(async () =>
    expect(
      ((await coursLocal(page.base as BaseLocale, ALICE, ID)) as CoursServi | undefined)?.titre,
    ).toBe(titre),
  );
  await act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
}

async function repondreALaCarte(libelle: string): Promise<void> {
  fireEvent.click(await screen.findByRole('button', { name: t.cartes_retourner }));
  fireEvent.click(screen.getByRole('button', { name: libelle }));
}

/**
 * Les premières réponses d'une série (Wörter, Schemata, Übungen) : un choix d'option ou une saisie,
 * et « Weiter », jusqu'à ce qu'une réponse soit comptée (un mot décomposé en compte plusieurs).
 */
async function repondreAUneSerie(): Promise<void> {
  await screen.findByRole('tablist');
  for (let essai = 0; essai < 6 && seanceEnCours() === null; essai++) {
    const option = screen.queryAllByRole('button', { name: /^\d\s/ })[0];
    const champ = screen.queryByLabelText(t.exercices_antwort);
    const suivante = screen.queryByRole('button', { name: t.suivante });
    if (option !== undefined) fireEvent.click(option);
    else if (champ !== null) {
      fireEvent.input(champ, { target: { value: 'x' } });
      fireEvent.click(screen.getByRole('button', { name: t.pruefen }));
    } else if (suivante !== null) fireEvent.click(suivante);
    else await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

/** La première tâche de la fiche (un appariement) : ouverte, remplie, jugée. */
async function remplirLAppariement(): Promise<void> {
  fireEvent.click(await screen.findByRole('button', { name: t.feuilles_neu_beginnen }));
  const paires: [string, string][] = [
    ['Herz', 'Organ im Brustkorb'],
    ['Leber', 'Grosse Drüse im Oberbauch'],
    ['Niere', 'Organ der Harnbildung'],
  ];
  for (const [terme, cible] of paires) {
    fireEvent.click(screen.getByRole('button', { name: terme }));
    fireEvent.click(screen.getByRole('button', { name: cible }));
  }
  fireEvent.click(screen.getByRole('button', { name: t.pruefen }));
}

beforeEach(async () => {
  page.base = await ouvrirBaseDeTest();
  // Remis à zéro après l'attente ci-dessus : une synchronisation lancée à la fin du test précédent
  // a pu appeler la fonction simulée entre-temps, et ne doit pas compter ici.
  vi.mocked(synchroniserCours).mockReset();
  vi.mocked(lireCours).mockReset();
  vi.mocked(Quiz).mockReset();
  vi.mocked(Epreuve).mockReset();
  definirMoi.mockReset();
  vi.mocked(synchroniserCours).mockResolvedValue({ etat: 'a_jour', enAttente: 0 });
  vi.mocked(lireCours).mockResolvedValue(lu(coursServiDeTest()));
  vi.mocked(listerCours).mockReset();
  vi.mocked(listerCours).mockRejectedValue(new ErreurApi(0, 'reseau'));
  history.replaceState(null, '', `/cours/${ID}`);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  // Une synchronisation programmée par un test ne part pas pendant le suivant.
  annulerSynchrosProgrammees();
  fermerLesBasesDeTest();
  localStorage.clear();
  sessionStorage.clear();
});

/** La réponse est au journal de l'appareil, et l'en-tête dit qu'elle part (M17-D2). */
async function uneReponseRangee(): Promise<void> {
  await waitFor(async () =>
    expect(await evenementsDuCours(page.base as BaseLocale, ALICE, ID)).toHaveLength(1),
  );
  await screen.findByText(t.synchro_en_cours);
}

describe('EcranCours', () => {
  it('cours_lu_dans_la_base_puis_sur_le_reseau_et_range', async () => {
    const base = page.base as BaseLocale;
    const ancien: CoursServi = { ...coursServiDeTest(), titre: 'Alter Übungskurs' };
    await enregistrerCours(base, ALICE, ancien);
    const reseau = enAttente<LectureDuCours>();
    vi.mocked(lireCours).mockReturnValue(reseau.promesse);

    afficher();

    // D'abord la copie de l'appareil, sans attendre le réseau.
    expect(await screen.findByRole('heading', { name: 'Alter Übungskurs' })).toBeTruthy();
    reseau.regler(lu(coursServiDeTest()));
    expect(await screen.findByRole('heading', { name: 'Übungskurs' })).toBeTruthy();
    // Une copie sans empreinte (rangée par la version précédente) : le contenu entier.
    expect(lireCours).toHaveBeenCalledWith(ID, ALICE, undefined);
    await waitFor(async () =>
      expect(await coursLocal(base, ALICE, ID)).toEqual(coursServiDeTest()),
    );
  });

  it('contenu_inchange_la_copie_vaut_celle_du_serveur', async () => {
    const base = page.base as BaseLocale;
    await enregistrerCours(base, ALICE, coursServiDeTest(), 'a');
    // Une fiche corrigée depuis : sa saisie ne s'efface que d'après un contenu lu au serveur.
    await ecrireLaSaisie(
      base,
      ALICE,
      ID,
      'fe000000',
      'fb000008',
      true,
      '2026-10-16T09:00:00.000+02:00',
    );
    vi.mocked(lireCours).mockResolvedValue('inchange');

    afficher();

    expect(await screen.findByRole('heading', { name: 'Übungskurs' })).toBeTruthy();
    expect(lireCours).toHaveBeenCalledWith(ID, ALICE, 'a');
    await waitFor(async () => expect(await fichesAvecSaisies(base, ALICE, ID)).toEqual([]));
    expect(await copieDuCours(base, ALICE, ID)).toEqual({
      contenu: coursServiDeTest(),
      empreinte: 'a',
    });
  });

  it('contenu_change_range_avec_son_empreinte', async () => {
    const base = page.base as BaseLocale;
    await enregistrerCours(base, ALICE, { ...coursServiDeTest(), titre: 'Alt' }, 'a');
    vi.mocked(lireCours).mockResolvedValue(lu(coursServiDeTest(), 'b'));

    afficher();

    expect(await screen.findByRole('heading', { name: 'Übungskurs' })).toBeTruthy();
    expect(await copieDuCours(base, ALICE, ID)).toEqual({
      contenu: coursServiDeTest(),
      empreinte: 'b',
    });
  });

  it('cours_introuvable_n_affiche_que_cela', async () => {
    await enregistrerCours(page.base as BaseLocale, ALICE, coursServiDeTest());
    vi.mocked(lireCours).mockRejectedValue(new ErreurApi(404, 'introuvable'));

    afficher();

    expect(await screen.findByText(textes.fr.cours_introuvable)).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Übungskurs' })).toBeNull();
    expect(screen.queryByRole('tablist')).toBeNull();
  });

  it('sans_reseau_ni_copie_locale_message_et_reessayer', async () => {
    vi.mocked(lireCours).mockRejectedValueOnce(new ErreurApi(0, 'reseau'));

    afficher();

    expect(await screen.findByText(textes.fr.erreur_reseau)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: textes.fr.reessayer }));
    expect(await screen.findByRole('heading', { name: 'Übungskurs' })).toBeTruthy();
  });

  it('sans_reseau_la_copie_locale_reste_affichee', async () => {
    await enregistrerCours(page.base as BaseLocale, ALICE, coursServiDeTest());
    vi.mocked(lireCours).mockRejectedValue(new ErreurApi(0, 'reseau'));

    afficher();

    expect(await screen.findByRole('heading', { name: 'Übungskurs' })).toBeTruthy();
    await waitFor(() => expect(lireCours).toHaveBeenCalled());
    expect(screen.queryByText(textes.fr.erreur_reseau)).toBeNull();
  });

  // Après un retour arrière vers la v0.3.0, le client précaché reçoit un contenu sans `leitner` :
  // il ne le range pas, et la copie de l'appareil reste affichée.
  it('contenu_d_une_version_anterieure_garde_la_copie_locale', async () => {
    const base = page.base as BaseLocale;
    await enregistrerCours(base, ALICE, coursServiDeTest());
    vi.mocked(lireCours).mockResolvedValue(
      lu({
        ...coursServiParLaV030(),
        titre: 'Kurs der Vorversion',
      }),
    );

    afficher();

    expect(await screen.findByRole('heading', { name: 'Übungskurs' })).toBeTruthy();
    await waitFor(() => expect(lireCours).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByRole('heading', { name: 'Kurs der Vorversion' })).toBeNull();
    expect(screen.getByRole('tablist')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(await coursLocal(base, ALICE, ID)).toEqual(coursServiDeTest());
  });

  it('contenu_d_une_version_anterieure_sans_copie_cours_indisponible', async () => {
    const base = page.base as BaseLocale;
    vi.mocked(lireCours).mockResolvedValue(lu(coursServiParLaV030()));

    afficher();

    expect(await screen.findByText(textes.fr.cours_indisponible)).toBeTruthy();
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(await coursLocal(base, ALICE, ID)).toBeUndefined();
  });

  it('copie_locale_inutilisable_ignoree', async () => {
    // Une copie qu'une version antérieure a pu laisser : elle ne s'affiche pas, le réseau la
    // remplace.
    const base = page.base as BaseLocale;
    await base.put('cours', {
      personne: ALICE,
      id: ID,
      contenu: coursServiParLaV030() as unknown as CoursServi,
      empreinte: 'a',
    });
    const reseau = enAttente<LectureDuCours>();
    vi.mocked(lireCours).mockReturnValue(reseau.promesse);

    afficher();

    // Son empreinte ne part pas : « inchangé » laisserait l'écran sans contenu.
    await waitFor(() => expect(lireCours).toHaveBeenCalledWith(ID, ALICE, undefined));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.getByText(textes.fr.chargement)).toBeTruthy();
    expect(screen.queryByRole('tablist')).toBeNull();
    reseau.regler(lu(coursServiDeTest()));
    expect(await screen.findByRole('heading', { name: 'Übungskurs' })).toBeTruthy();
    await waitFor(async () =>
      expect(await coursLocal(base, ALICE, ID)).toEqual(coursServiDeTest()),
    );
  });

  it('barre_d_onglets_dans_l_ordre_du_prototype', async () => {
    afficher('quiz');

    const barre = await screen.findByRole('tablist');
    const onglets = within(barre).getAllByRole('tab');
    expect(onglets.map((onglet) => onglet.textContent)).toEqual([
      t.onglet_heute,
      t.onglet_apercu,
      t.onglet_cartes,
      t.onglet_quiz,
      // Les titres des modules du cours (décision 19).
      'Baukasten',
      t.onglet_schemas,
      'Berichte',
      'Grammatik',
      t.onglet_feuilles,
      'Probeprüfung',
      t.onglet_progression,
    ]);
    expect(onglets.map((onglet) => onglet.getAttribute('aria-selected'))).toEqual([
      'false',
      'false',
      'false',
      'true',
      'false',
      'false',
      'false',
      'false',
      'false',
      'false',
      'false',
    ]);

    fireEvent.click(onglets[10]);
    expect(location.pathname).toBe(`/cours/${ID}/progression`);
    // « Heute » est en tête, et mène à son chemin ; l'aperçu garde `/cours/<id>` (M2-P1).
    fireEvent.click(onglets[0]);
    expect(location.pathname).toBe(`/cours/${ID}/heute`);
    fireEvent.click(onglets[1]);
    expect(location.pathname).toBe(`/cours/${ID}`);
  });

  it('cours_en_francais_onglets_et_en_tete_en_francais', async () => {
    // Un cours dont le manifeste dit `fr` (lot I1) : ses onglets et son en-tête en français, et
    // la langue du document pour le lecteur d'écran.
    vi.mocked(lireCours).mockResolvedValue(lu({ ...coursServiDeTest(), langue: 'fr' }));
    const fr = TEXTES_COURS.fr;
    afficher('quiz');

    const barre = await screen.findByRole('tablist');
    expect(
      within(barre)
        .getAllByRole('tab')
        .map((onglet) => onglet.textContent),
    ).toEqual([
      fr.onglet_heute,
      fr.onglet_apercu,
      fr.onglet_cartes,
      fr.onglet_quiz,
      'Baukasten',
      fr.onglet_schemas,
      'Berichte',
      'Grammatik',
      fr.onglet_feuilles,
      'Probeprüfung',
      fr.onglet_progression,
    ]);
    expect(fr.onglet_heute).toBe('Aujourd’hui');
    expect(document.querySelector('.cours')?.getAttribute('lang')).toBe('fr');
    expect(await screen.findByText(fr.synchro_a_jour)).toBeTruthy();
  });

  it('onglet_feuilles_entre_exercices_et_examen', async () => {
    history.replaceState(null, '', `/cours/${ID}/feuilles`);
    afficher('feuilles');

    // « Arbeitsblätter » est un texte d'interface, placé entre la Grammatik et la Prüfung (F1-D1).
    const choisi = await screen.findByRole('tab', { selected: true });
    expect(choisi.id).toBe('onglet-feuilles');
    expect(choisi.textContent).toBe('Arbeitsblätter');
    const ids = within(screen.getByRole('tablist'))
      .getAllByRole('tab')
      .map((onglet) => onglet.id);
    expect(ids.slice(ids.indexOf('onglet-exercices'), ids.indexOf('onglet-examen') + 1)).toEqual([
      'onglet-exercices',
      'onglet-feuilles',
      'onglet-examen',
    ]);
    // L'onglet montre la liste des fiches du cours.
    expect(await screen.findByText('Unit 1 – Übungsblatt')).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: t.onglet_progression }));
    expect(location.pathname).toBe(`/cours/${ID}/progression`);
    fireEvent.click(screen.getByRole('tab', { name: t.onglet_feuilles }));
    expect(location.pathname).toBe(`/cours/${ID}/feuilles`);
  });

  it('la_liste_des_fiches_lit_les_saisies_de_l_appareil', async () => {
    // Une fiche à venir remplie en partie (F4-E8) : la liste le lit dans la base de l'appareil.
    vi.mocked(lireCours).mockResolvedValue(lu(coursAvecFicheAVenirDeTest()));
    await ecrireLaSaisie(
      page.base as BaseLocale,
      ALICE,
      ID,
      'fe000001',
      'fb000008',
      true,
      '2026-10-16T09:00:00.000+02:00',
    );
    history.replaceState(null, '', `/cours/${ID}/feuilles`);

    afficher('feuilles');

    expect(await screen.findByRole('button', { name: t.feuilles_weiter_ausfuellen })).toBeTruthy();
    // Sa marque dit aussi qu'elle est commencée (U2-D4).
    expect(
      screen.getByText(`${t.feuilles_vor_der_korrektur} · ${t.feuilles_marque_angefangen}`),
    ).toBeTruthy();
  });

  it('le_menage_des_saisies_attend_la_copie_du_reseau', async () => {
    // Des saisies d'une fiche que la copie de l'appareil ne connaît pas : cette copie peut être
    // plus ancienne que celle où la fiche était à venir. Seule la copie du réseau fait le ménage.
    // Le passage se signale par le jugement de la fiche corrigée `fe000001`, qui le précède : les
    // fiches se parcourent dans l'ordre de leurs clés, et `fe000000` vient avant.
    const base = page.base as BaseLocale;
    const saisiA = '2026-10-16T09:00:00.000+02:00';
    await enregistrerCours(base, ALICE, coursServiDeTest());
    await ecrireLaSaisie(base, ALICE, ID, 'fe000000', 'fb000008', true, saisiA);
    await ecrireLaSaisie(base, ALICE, ID, 'fe000001', 'fb000008', true, saisiA);
    await rendreLaFiche(base, ALICE, ID, 'fe000001');
    vi.mocked(lireCours).mockRejectedValue(new ErreurApi(0, 'reseau'));

    afficher();

    expect(await screen.findByRole('heading', { name: 'Übungskurs' })).toBeTruthy();
    await waitFor(async () => expect(await evenementsDuCours(base, ALICE, ID)).toHaveLength(1));
    expect(await fichesAvecSaisies(base, ALICE, ID)).toEqual(['fe000000']);
    cleanup();

    vi.mocked(lireCours).mockResolvedValue(lu(coursServiDeTest()));
    afficher();

    await waitFor(async () => expect(await fichesAvecSaisies(base, ALICE, ID)).toEqual([]));
  });

  it('onglet_feuilles_absent_sans_feuille', async () => {
    // Un cours sans fiche, ou le contenu d'une version antérieure : ni onglet, ni adresse.
    vi.mocked(lireCours).mockResolvedValue(lu(coursSans('feuille')));
    history.replaceState(null, '', `/cours/${ID}/feuilles`);

    afficher('feuilles');

    expect(await screen.findByText(t.apercu_sures)).toBeTruthy();
    expect(screen.queryByRole('tab', { name: t.onglet_feuilles })).toBeNull();
    expect(document.getElementById('onglet-feuilles')).toBeNull();
    await waitFor(() => expect(location.pathname).toBe(`/cours/${ID}`));
  });

  it('onglet_lernplan_apres_heute_quand_le_cours_a_un_planning', async () => {
    const planning = { etapes: [{ titre: 'Woche 1', semaine: 1, modules: [CHAPITRE_1] }] };
    vi.mocked(lireCours).mockResolvedValue(lu({ ...servi, planning }));
    history.replaceState(null, '', `/cours/${ID}/planning`);

    afficher('planning');

    const barre = await screen.findByRole('tablist');
    const onglets = within(barre).getAllByRole('tab');
    expect(onglets.slice(0, 3).map((onglet) => onglet.textContent)).toEqual([
      t.onglet_heute,
      t.onglet_planning,
      t.onglet_apercu,
    ]);
    expect(screen.getByRole('tab', { selected: true }).id).toBe('onglet-planning');
    expect(await screen.findByText('Woche 1')).toBeTruthy();
    expect(location.pathname).toBe(`/cours/${ID}/planning`);
  });

  it('l_adresse_du_lernplan_sans_planning_mene_a_l_apercu', async () => {
    history.replaceState(null, '', `/cours/${ID}/planning`);

    afficher('planning');

    expect(await screen.findByText(t.apercu_sures)).toBeTruthy();
    await waitFor(() => expect(location.pathname).toBe(`/cours/${ID}`));
    expect(screen.queryByRole('tab', { name: t.onglet_planning })).toBeNull();
  });

  it('onglet_absent_du_cours_mene_a_l_apercu', async () => {
    const sansTextes: CoursServi = {
      ...servi,
      modules: servi.modules.filter((module) => module.type !== 'texte-annote'),
    };
    vi.mocked(lireCours).mockResolvedValue(lu(sansTextes));
    history.replaceState(null, '', `/cours/${ID}/textes`);

    afficher('textes');

    expect(await screen.findByText(t.apercu_sures)).toBeTruthy();
    await waitFor(() => expect(location.pathname).toBe(`/cours/${ID}`));
  });

  it('onglet_cartes_construit_sa_serie_avec_le_journal_local', async () => {
    // Une carte répondue hier, à revoir aujourd'hui, et une seule carte neuve par série.
    const maintenant = Date.now();
    const aujourdhui = jourDe(horodatage(maintenant, -new Date(maintenant).getTimezoneOffset()));
    await ajouterEvenement(
      page.base as BaseLocale,
      ALICE,
      reponseDeTest(1, 'c1000001', true, ajouterJours(aujourdhui, -1)),
    );
    const base = coursServiDeTest();
    vi.mocked(lireCours).mockResolvedValue(
      lu({
        ...base,
        leitner: { ...base.leitner, nouvellesParSeance: 1 },
      }),
    );

    afficher('cartes');

    // L'onglet attend le journal : sans lui, la carte due manquerait à la série.
    expect(await screen.findByText('0 beantwortet · 2 übrig')).toBeTruthy();
    await waitFor(() => expect(synchroniserCours).toHaveBeenCalled());
    expect(screen.getByText('0 beantwortet · 2 übrig')).toBeTruthy();
  });

  describe('la liste ouverte par défaut', () => {
    const jour = (n: number): string => {
      const maintenant = Date.now();
      const decalage = -new Date(maintenant).getTimezoneOffset();
      return ajouterJours(jourDe(horodatage(maintenant, decalage)), n);
    };
    const chapitre = async () =>
      (await screen.findByRole<HTMLSelectElement>('combobox', { name: t.choix_chapitre })).value;
    /** Une réponse d'il y a neuf jours : la semaine 2 est ouverte depuis deux jours. */
    const ancienne = () => reponseDeTest(1, 'zz000000', true, jour(-9));

    beforeEach(() => {
      const planning = {
        decalage: true,
        etapes: [
          { titre: 'Woche 1', semaine: 1, modules: [CHAPITRE_1] },
          { titre: 'Woche 2', semaine: 2, modules: [CHAPITRE_2] },
        ],
      };
      vi.mocked(lireCours).mockResolvedValue(lu({ ...servi, planning }));
    });

    it('suit_le_depart_du_journal', async () => {
      await ajouterEvenement(page.base as BaseLocale, ALICE, ancienne());
      afficher('cartes');
      expect(await chapitre()).toBe(CHAPITRE_2);
    });

    it('suit_le_decalage_de_la_personne', async () => {
      const pose = decalageDeTest(ID, 2, `${jour(-5)}T08:00:00.000+00:00`, [
        { depuis: jour(-5), semaines: 1 },
      ]);
      await ajouterEvenements(page.base as BaseLocale, ALICE, [ancienne(), pose]);
      afficher('cartes');
      expect(await chapitre()).toBe(CHAPITRE_1);
    });

    it('laisse_un_choix_garde', async () => {
      cartesDirectes();
      await ajouterEvenement(page.base as BaseLocale, ALICE, ancienne());
      afficher('cartes');
      expect(await chapitre()).toBe(CHAPITRE_1);
    });

    it('cede_au_choix_de_la_personne', async () => {
      afficher('cartes');
      expect(await chapitre()).toBe(CHAPITRE_1);
      const liste = screen.getByRole('combobox', { name: t.choix_chapitre });
      fireEvent.change(liste, { target: { value: CHAPITRE_2 } });
      expect(await chapitre()).toBe(CHAPITRE_2);
      cleanup();
      afficher('cartes');
      expect(await chapitre()).toBe(CHAPITRE_2);
    });

    it('ne_change_pas_sous_une_serie_quand_le_journal_arrive_du_serveur', async () => {
      let arriver: (() => void) | undefined;
      vi.mocked(synchroniserCours).mockImplementation(async (base) => {
        await new Promise<void>((suite) => {
          arriver = suite;
        });
        await recevoirEvenements(base, ALICE, ID, [ancienne()], 1);
        return { etat: 'a_jour', enAttente: 0 };
      });
      const { ouvrir } = afficher('cartes');
      const aller = (onglet: OngletDeTest) => {
        history.replaceState(null, '', `/cours/${ID}/${onglet}`);
        ouvrir(onglet);
      };
      expect(await chapitre()).toBe(CHAPITRE_1);
      const serie = () => document.querySelector('.cours section')?.textContent;
      const avant = serie();
      // L'aperçu dit que le journal est arrivé.
      aller('apercu');
      await waitFor(() => expect(arriver).toBeDefined());
      arriver?.();

      await screen.findByText(t.synchro_a_jour);
      // Un onglet pas encore ouvert s'ouvre sur l'étape en cours ; la série commencée, elle, reste.
      aller('quiz');
      expect(await chapitre()).toBe(CHAPITRE_2);
      aller('cartes');
      expect(await chapitre()).toBe(CHAPITRE_1);
      expect(serie()).toBe(avant);
    });
  });

  it('onglet_quiz_affiche_une_question', async () => {
    afficher('quiz');

    expect(await screen.findByText(t.quiz_touches)).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /^\d\s/ }).length).toBeGreaterThanOrEqual(2);
  });

  it('onglets_des_exercices_annexes_s_affichent', async () => {
    await attendreLesOnglets([
      ['mots', t.mots_touches],
      ['schemas', 'Übungsschema ohne Vorbild'],
      ['textes', `Rezepte zum Lesen – frei erfunden. ${t.textes_anleitung}`],
      // Le compte des exercices sus, en fin de ligne : la consigne ne s'affiche que sous une saisie.
      ['exercices', / geübt$| gekonnt$/],
      ['feuilles', t.feuilles_ausfuellen],
    ]);
  });

  it('exercice_repondu_entre_au_journal_local_et_survit_a_un_detour', async () => {
    localStorage.setItem(
      `ancrage.preferences.${ALICE}.${ID}`,
      JSON.stringify({ exercices: { famille: 'plural' } }),
    );
    const { ouvrir } = afficher('exercices');
    const champ = await screen.findByLabelText(t.exercices_antwort);
    // Le hasard de l'écran est `Math.random` : on répond à l'exercice qui est tombé.
    const invite = document.querySelector('.card .front')?.textContent;
    fireEvent.input(champ, {
      target: { value: invite?.includes('Musterus') ? 'Musteri' : 'Probelae' },
    });
    fireEvent.click(screen.getByRole('button', { name: t.pruefen }));
    expect(document.querySelector('.verdict')?.className).toBe('verdict ok');
    // La réponse est au journal de l'appareil, prête à partir.
    await uneReponseRangee();
    expect(screen.getByText('1 / 1 richtig', { exact: false })).toBeTruthy();

    // Un tour par l'aperçu : l'exercice et son verdict sont retrouvés, sans nouvelle réponse.
    ouvrir('apercu');
    expect(await screen.findByText(t.apercu_sures)).toBeTruthy();
    ouvrir('exercices');

    expect(await screen.findByRole('button', { name: t.suivante })).toBeTruthy();
    expect(document.querySelector('.card .front')?.textContent).toBe(invite);
    expect(screen.getByText(t.synchro_en_cours)).toBeTruthy();
  });

  it('onglets_pruefung_et_fortschritt_s_affichent', async () => {
    await attendreLesOnglets([
      ['examen', t.examen_starten],
      ['progression', t.progression_jours],
    ]);
  });

  it('dans_un_cours_de_langue_rien_ne_s_entend_pendant_la_pruefung', async () => {
    vi.mocked(lireCours).mockResolvedValue(lu({ ...servi, langueApprise: 'de' }));
    vi.mocked(lireLesMots).mockResolvedValue({ paquets: [{ nom: 'aa', mots: [['topf', 3]] }] });
    afficher('examen');
    expect(await screen.findByRole('button', { name: t.mots_ouvrir })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: t.examen_starten }));

    expect(await screen.findByRole('button', { name: t.examen_ueberspringen })).toBeTruthy();
    expect(screen.queryByRole('button', { name: t.mots_ouvrir })).toBeNull();
  });

  it('pruefung_remise_journalisee_fehler_en_cartes_puis_lernen_repart_a_neuf', async () => {
    // Le tirage est fixé : il contient une question à taper, qui reçoit la seule réponse, fausse.
    vi.spyOn(Math, 'random').mockImplementation(hasardDeterministe(2));
    // Un examen sur le chapitre 2 seul, sans modules : des cartes et les mots du Baukasten.
    localStorage.setItem(
      `ancrage.preferences.${ALICE}.${ID}`,
      JSON.stringify({
        cartes: { chapitre: CHAPITRE_1, sens: 'direct', saisie: true, saisieChoisie: false },
        examen: {
          chapitres: [CHAPITRE_2],
          chapitresChoisis: true,
          taille: 20,
          chrono: false,
          avecModules: false,
        },
      }),
    );
    // Ce que le journal de l'appareil contient à chaque synchronisation.
    const vus: number[] = [];
    vi.mocked(synchroniserCours).mockImplementation(async (base, personne, cours) => {
      vus.push((await evenementsDuCours(base, personne, cours)).length);
      return { etat: 'a_jour', enAttente: 0 };
    });
    const { ouvrir } = afficher('examen');
    fireEvent.click(await screen.findByRole('button', { name: t.examen_starten }));

    // Une saisie fausse, sans quoi l'examen ne compterait pas (lot M29), et tout le reste sauté :
    // toute carte posée est fausse.
    let repondues = 0;
    while (screen.queryByRole('button', { name: t.examen_ueberspringen }) !== null) {
      const champ = document.querySelector<HTMLInputElement>('form.typed input');
      if (champ !== null && repondues === 0) {
        repondreALaQuestion();
        repondues += 1;
        continue;
      }
      fireEvent.click(screen.getByRole('button', { name: t.examen_ueberspringen }));
    }
    expect(repondues).toBe(1);
    fireEvent.click(screen.getByRole('button', { name: t.examen_zur_abgabe }));
    fireEvent.click(screen.getByRole('button', { name: t.examen_abgeben }));
    expect(document.querySelector('.grade')?.textContent).toBe('1.0');
    // Huit questions (cinq cartes, trois mots), toutes fausses : huit réponses puis l'examen,
    // au journal de l'appareil, et la synchronisation de la fin de séance les voit.
    await waitFor(() => expect(vus).toHaveLength(2));
    expect(vus).toEqual([0, 9]);
    const journal = await evenementsDuCours(page.base as BaseLocale, ALICE, ID);
    expect(journal.filter((evenement) => evenement.type === 'reponse')).toHaveLength(8);
    expect(
      journal.filter((evenement) => evenement.type === 'reponse' && evenement.resultat.juste),
    ).toHaveLength(0);
    const examens = journal.filter((evenement) => evenement.type === 'examen');
    expect(examens).toHaveLength(1);
    expect(examens[0].unite).toBe('ey000001');
    expect(examens[0].resultat).toEqual({
      points: 0,
      questions: 8,
      note: 1,
      minutes: 1,
      chapitres: 1,
    });

    // « Fehler als Karteikarten üben » ouvre les cartes, sur ces seules erreurs.
    fireEvent.click(screen.getByRole('button', { name: t.examen_fehler_ueben }));
    expect(location.pathname).toBe(`/cours/${ID}/cartes`);
    ouvrir('cartes');
    expect(await screen.findByText(/Fehler aus der Prüfung/)).toBeTruthy();
    expect(screen.getByText('0 beantwortet · 5 übrig · Fehler aus der Prüfung')).toBeTruthy();
    expect(screen.getByText(/Kap\. 2/, { selector: '.kind' })).toBeTruthy();
    // Un détour par l'aperçu : la même série, sans repartir des erreurs.
    ouvrir('apercu');
    expect(await screen.findByText(t.apercu_sures)).toBeTruthy();
    ouvrir('cartes');
    expect(
      await screen.findByText('0 beantwortet · 5 übrig · Fehler aus der Prüfung'),
    ).toBeTruthy();

    // « Lernen » repart d'une série du chapitre, pas des erreurs de l'examen.
    ouvrir('apercu');
    fireEvent.click((await screen.findAllByRole('button', { name: t.apercu_lernen }))[0]);
    ouvrir('cartes');
    expect(await screen.findByText('0 beantwortet · 8 übrig')).toBeTruthy();
    expect(screen.queryByText(/Fehler aus der Prüfung/)).toBeNull();
  });

  it('rangement_echoue_bandeau_et_serie_continue', async () => {
    cartesDirectes();
    const base = page.base as BaseLocale;
    afficher('cartes');
    expect(await screen.findByText('0 beantwortet · 8 übrig')).toBeTruthy();
    expect(screen.queryByTestId('erreur-enregistrement')).toBeNull();

    // Le stockage de l'appareil refuse la réponse : un bandeau le dit, la série continue.
    page.base = undefined;
    await repondreALaCarte(t.cartes_su);

    const bandeau = await screen.findByTestId('erreur-enregistrement');
    expect(bandeau.textContent).toBe('Antwort konnte nicht gespeichert werden.');
    expect(bandeau.getAttribute('role')).toBe('alert');
    expect(screen.getByText('1 beantwortet · 7 übrig')).toBeTruthy();
    await repondreALaCarte(t.cartes_pas_su);
    expect(screen.getByText('2 beantwortet · 7 übrig')).toBeTruthy();
    expect(screen.getByTestId('erreur-enregistrement')).toBeTruthy();

    // Le stockage revient : la réponse suivante est rangée, le bandeau s'efface.
    page.base = base;
    await repondreALaCarte(t.cartes_su);
    await waitFor(() => expect(screen.queryByTestId('erreur-enregistrement')).toBeNull());
    expect(screen.getByText('3 beantwortet · 6 übrig')).toBeTruthy();
  });

  it('etat_des_onglets_conserve_d_un_onglet_a_l_autre', async () => {
    cartesDirectes();
    const { ouvrir } = afficher('cartes');
    expect(await screen.findByText('0 beantwortet · 8 übrig')).toBeTruthy();
    await repondreALaCarte(t.cartes_su);
    fireEvent.click(await screen.findByRole('button', { name: t.cartes_retourner }));
    const courante = document.querySelector('.card .front')?.textContent;
    expect(screen.getByText('1 beantwortet · 7 übrig')).toBeTruthy();
    // La réponse est au journal : l'état dérivé est à jour avant qu'on quitte l'onglet.
    await uneReponseRangee();

    // Un tour par l'aperçu : la série est celle d'avant, pas une série neuve de cartes neuves.
    ouvrir('apercu');
    expect(await screen.findByText(t.apercu_sures)).toBeTruthy();
    expect(screen.queryByText(/beantwortet/)).toBeNull();
    ouvrir('cartes');

    expect(await screen.findByText('1 beantwortet · 7 übrig')).toBeTruthy();
    expect(document.querySelector('.card .front')?.textContent).toBe(courante);
    expect(screen.getByRole('button', { name: t.cartes_su })).toBeTruthy();
  });

  it('un_contenu_change_attend_l_ouverture_suivante_si_la_serie_n_est_pas_finie', async () => {
    cartesDirectes();
    await enregistrerCours(page.base as BaseLocale, ALICE, coursServiDeTest());
    const reseau = enAttente<LectureDuCours>();
    vi.mocked(lireCours).mockReturnValue(reseau.promesse);
    const { ouvrir } = afficher('cartes');
    expect(await screen.findByText('0 beantwortet · 8 übrig')).toBeTruthy();
    await repondreALaCarte(t.cartes_su);
    expect(screen.getByText('1 beantwortet · 7 übrig')).toBeTruthy();
    await uneReponseRangee();

    // Le serveur rend un contenu qui a changé : il est rangé, et la série commencée continue (H1-D5).
    reseau.regler(lu({ ...coursServiDeTest(), titre: 'Neuer Übungskurs' }));
    await titreRange('Neuer Übungskurs');
    expect(screen.getByRole('heading', { name: 'Übungskurs' })).toBeTruthy();
    expect(screen.getByText('1 beantwortet · 7 übrig')).toBeTruthy();

    // Un détour par un autre onglet la garde aussi.
    ouvrir('apercu');
    expect(await screen.findByText(t.apercu_sures)).toBeTruthy();
    ouvrir('cartes');
    expect(await screen.findByText('1 beantwortet · 7 übrig')).toBeTruthy();

    // À l'ouverture suivante, le contenu neuf est là : ses unités ne sont plus celles de la série.
    cleanup();
    afficher('cartes');
    expect(await screen.findByRole('heading', { name: 'Neuer Übungskurs' })).toBeTruthy();
    // Une série neuve : sans la carte répondue, qui n'est plus neuve ni due.
    expect(await screen.findByText('0 beantwortet · 7 übrig')).toBeTruthy();
  });

  it('onglet_repond_apres_un_contenu_remplace', async () => {
    // L'onglet des cartes est ouvert sur la copie de l'appareil quand le réseau rend un autre contenu.
    cartesDirectes();
    await enregistrerCours(page.base as BaseLocale, ALICE, coursServiDeTest());
    const reseau = enAttente<LectureDuCours>();
    vi.mocked(lireCours).mockReturnValue(reseau.promesse);
    afficher('cartes');
    expect(await screen.findByText('0 beantwortet · 8 übrig')).toBeTruthy();
    reseau.regler(lu({ ...coursServiDeTest(), titre: 'Neuer Übungskurs' }));
    expect(await screen.findByRole('heading', { name: 'Neuer Übungskurs' })).toBeTruthy();
    expect(await screen.findByText('0 beantwortet · 8 übrig')).toBeTruthy();

    // La mémoire des onglets a été remplacée sous l'onglet monté : il doit toujours répondre.
    fireEvent.click(await screen.findByRole('button', { name: t.cartes_retourner }));
    fireEvent.click(await screen.findByRole('button', { name: t.cartes_su }));

    expect(await screen.findByText('1 beantwortet · 7 übrig')).toBeTruthy();
  });

  it('l_en_tete_d_un_cours_tient_en_une_ligne_sur_tous_les_onglets', async () => {
    // U2-D1 : la ligne ne tient plus à l'onglet affiché. Sur un onglet sans question comme devant
    // une carte, le titre, la recherche et le compte sont dans l'en-tête du cours. La place de la
    // barre d'onglets, elle, se mesure de bout en bout : ici, rien n'a de mise en page.
    cartesDirectes();
    const { ouvrir, unmount } = afficher('apercu');
    // L'en-tête de l'application s'efface dans un cours : le titre du cours est celui de la page.
    const titre = await screen.findByRole('heading', { level: 1, name: 'Übungskurs' });
    expect(titre.className).toBe('titre-cours');
    expect(document.body.classList.contains('dans-un-cours')).toBe(true);
    // Son lien vers le compte passe dans la ligne du cours, dans la langue de la personne.
    const compte = document.querySelector('.cours header.top a[href="/compte"]');
    expect(compte?.textContent).toBe(textes.fr.compte_lien);
    expect(compte?.getAttribute('lang')).toBe('fr');
    expect(document.querySelector('.cours header.top #onglet-recherche')).not.toBeNull();
    // Calme, l'état de l'enregistrement se tait (la feuille de style) ; il reste dans la page.
    await waitFor(() => expect(screen.getByTestId('etat-synchro').className).toBe('save calme'));
    expect(screen.getByTestId('etat-synchro').textContent).not.toBe('');
    // Le titre de la page suit l'onglet affiché (U1, partie E).
    await waitFor(() => expect(document.title).toBe('Übersicht · Übungskurs · ancrage'));

    ouvrir('cartes');
    await screen.findByRole('button', { name: t.cartes_retourner });
    await waitFor(() => expect(document.title).toBe('Karteikarten · Übungskurs · ancrage'));
    // Une question à l'écran ne change rien à l'en-tête : la même classe, la même marque.
    expect(document.querySelector('.cours')?.className).toBe('cours');
    expect(document.body.classList.contains('dans-un-cours')).toBe(true);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('tablist')).toBeTruthy();

    // Hors du cours, l'en-tête de l'application revient.
    unmount();
    expect(document.body.classList.contains('dans-un-cours')).toBe(false);
  });

  it('le_champ_prend_le_focus_quand_l_encart_se_ferme', async () => {
    // Un compte d'avant la mise à jour, sans marque sur l'appareil : l'encart des nouveautés est
    // ouvert. Il est sous la barre d'onglets, après le titre du cours (U2-D2), et la carte à saisir
    // ne prend le focus qu'une fois l'encart refermé (U2-D3) : la page ne s'ouvre pas sous lui.
    preferer('cartes', {
      chapitre: CHAPITRE_1,
      sens: 'inverse',
      saisie: true,
      saisieChoisie: false,
    });
    const ancien: Moi = { ...MOI, creeLe: '2026-10-12T08:00:00.000Z' };
    render(
      dansLApp(
        <EcranCours cours={ID} onglet="cartes" />,
        contexteAppDeTest({ langue: 'fr', moi: ancien, definirMoi }),
      ),
    );
    const champ = await screen.findByLabelText(t.cartes_saisie_etiquette);
    // Dans la langue du cours.
    const encart = screen.getByRole('region', { name: textes.de.nouveautes_titre });
    const suit = (avant: Element, apres: Element) =>
      (avant.compareDocumentPosition(apres) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    expect(suit(screen.getByRole('tablist'), encart)).toBe(true);
    expect(suit(screen.getByRole('heading', { level: 1 }), encart)).toBe(true);
    expect(suit(encart, screen.getByRole('tabpanel'))).toBe(true);
    // Une seule ligne hors du pli.
    const pli = encart.querySelector('details');
    expect(
      [...encart.querySelectorAll('li')].filter((ligne) => !pli?.contains(ligne)),
    ).toHaveLength(1);
    expect(document.activeElement).not.toBe(champ);
    // Elle nomme un bouton comme l'écran (U2-D26) : l'onglet dans la langue du cours, l'allemand,
    // et le lien du compte dans celle de la personne, le français, comme l'en-tête.
    expect(encart.querySelector('li')?.textContent).toBe('In «Heute» steht «Compte».');
    expect(screen.getByRole('link', { name: textes.fr.compte_lien })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: textes.de.nouveautes_compris }));

    expect(screen.queryByRole('region', { name: textes.de.nouveautes_titre })).toBeNull();
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByLabelText(t.cartes_saisie_etiquette)),
    );
  });

  it('sans_en_tete_de_cours_l_en_tete_de_l_application_reste', async () => {
    // La marque suit l'en-tête du cours (U2-D1). Un cours qui ne s'ouvre pas, ou dont le droit est
    // retiré, n'a pas cet en-tête : sans celui de l'application, il n'aurait plus de lien vers le
    // compte.
    const echecs = [
      [new ErreurApi(404, 'introuvable'), textes.fr.cours_introuvable],
      [new ErreurApi(0, 'reseau'), textes.fr.erreur_reseau],
    ] as const;
    for (const [echec, message] of echecs) {
      vi.mocked(lireCours).mockRejectedValueOnce(echec);
      afficher();
      expect(await screen.findByText(message)).toBeTruthy();
      expect(document.body.classList.contains('dans-un-cours')).toBe(false);
      cleanup();
    }

    // Le droit retiré pendant que le cours est ouvert : la marque tombe avec l'en-tête.
    let finir: (etat: { etat: 'indisponible'; enAttente: number }) => void = () => {};
    vi.mocked(synchroniserCours).mockReturnValueOnce(
      new Promise((resoudre) => {
        finir = resoudre;
      }),
    );
    afficher();
    await screen.findByRole('heading', { level: 1, name: 'Übungskurs' });
    expect(document.body.classList.contains('dans-un-cours')).toBe(true);
    finir({ etat: 'indisponible', enAttente: 0 });
    expect(await screen.findByText(textes.fr.cours_introuvable)).toBeTruthy();
    expect(document.body.classList.contains('dans-un-cours')).toBe(false);
  });

  it('etat_de_synchronisation_en_tete', async () => {
    vi.mocked(synchroniserCours).mockResolvedValue({ etat: 'hors_ligne', enAttente: 2 });

    afficher();

    const etat = await screen.findByTestId('etat-synchro');
    await waitFor(() => expect(etat.textContent).toBe('2 Antworten warten auf Verbindung'));
    expect(etat.className).toBe('save');
    expect(synchroniserCours).toHaveBeenCalledTimes(1);
  });

  it('texte_de_synchro_selon_la_file', () => {
    const texte = (
      enAttente: number,
      enCours = false,
      stockageIndisponible = false,
      synchro: EtatSynchro = 'hors_ligne',
    ) => texteDeSynchro(t, { enAttente, enCours, stockageIndisponible, synchro });

    // La file vide : tout ce qui a été répondu ici est chez le serveur.
    expect(texte(0)).toBe('Gespeichert in deinem Konto');
    expect(texte(1)).toBe('1 Antwort wartet auf Verbindung');
    expect(texte(3)).toBe('3 Antworten warten auf Verbindung');
    // La session à rouvrir attend aussi ; une réponse qui n'est que pas encore partie, non.
    // La session à rouvrir : les réponses attendent la connexion au compte, pas le réseau (U5-D6).
    expect(texte(1, false, false, 'reconnexion')).toBe('1 Antwort wartet auf deine Anmeldung');
    expect(texte(3, false, false, 'reconnexion')).toBe('3 Antworten warten auf deine Anmeldung');
    expect(texte(1, false, false, 'hors_ligne')).toBe('1 Antwort wartet auf Verbindung');
    expect(texte(3, false, false, 'hors_ligne')).toBe('3 Antworten warten auf Verbindung');
    expect(texte(1, false, false, 'a_jour')).toBe('Speichere …');
    expect(texte(3, false, false, 'en_attente')).toBe('Speichere …');
    // Pendant une synchronisation, quelle que soit la file.
    expect(texte(0, true)).toBe('Speichere …');
    expect(texte(3, true)).toBe('Speichere …');
    // Sans stockage sur l'appareil, rien n'est gardé : jamais « Gespeichert ».
    expect(texte(0, false, true)).toBe('Speicher nicht verfügbar');
    expect(texte(0, true, true)).toBe('Speicher nicht verfügbar');
  });

  it('synchro_calme_tant_que_rien_n_attend_la_personne', () => {
    // L'en-tête du cours tait l'état calme : il change à chaque réponse, et un texte qui va et
    // vient ferait passer la ligne à deux. Ce qui attend la personne, lui, reste écrit.
    const calme = (
      enAttente: number,
      enCours = false,
      stockageIndisponible = false,
      synchro: EtatSynchro = 'hors_ligne',
    ) => synchroCalme({ enAttente, enCours, stockageIndisponible, synchro });

    expect(calme(0)).toBe(true);
    expect(calme(0, true)).toBe(true);
    expect(calme(3, true)).toBe(true);
    expect(calme(1, false, false, 'a_jour')).toBe(true);
    expect(calme(3, false, false, 'en_attente')).toBe(true);
    expect(calme(1)).toBe(false);
    expect(calme(3)).toBe(false);
    expect(calme(1, false, false, 'reconnexion')).toBe(false);
    expect(calme(0, false, true)).toBe(false);
    expect(calme(0, true, true)).toBe(false);
  });

  it('stockage_indisponible_l_en_tete_ne_dit_pas_gespeichert', async () => {
    // IndexedDB ne s'ouvre pas (fenêtre privée, stockage refusé) : le cours vient du réseau.
    page.base = undefined;

    afficher();

    expect(await screen.findByRole('heading', { name: 'Übungskurs' })).toBeTruthy();
    const etat = screen.getByTestId('etat-synchro');
    await waitFor(() => expect(etat.textContent).toBe(t.synchro_stockage_indisponible));
    expect(etat.textContent).not.toBe(t.synchro_a_jour);
    // Ce n'est pas un état calme : l'en-tête du cours le montre (U2-D1).
    expect(etat.className).toBe('save');
  });

  it('contenu_lu_apres_le_demontage_n_est_pas_range', async () => {
    const base = page.base as BaseLocale;
    const reseau = enAttente<LectureDuCours>();
    vi.mocked(lireCours).mockReturnValue(reseau.promesse);
    const { unmount } = afficher();
    await waitFor(() => expect(lireCours).toHaveBeenCalled());

    // L'écran est quitté (une autre personne se connecte, par exemple) avant la réponse.
    unmount();
    reseau.regler(lu(coursServiDeTest()));
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(await coursLocal(base, ALICE, ID)).toBeUndefined();
  });

  // Le premier geste de chaque onglet qui ouvre une séance (2a-D3) : le branchement du prédicat
  // dans l'onglet, que `seances-en-cours.test.ts` ne voit pas.
  it.each([
    ['cartes', async () => repondreALaCarte(t.cartes_su)],
    ['mots', repondreAUneSerie],
    ['schemas', repondreAUneSerie],
    ['exercices', repondreAUneSerie],
    ['feuilles', async () => remplirLAppariement()],
    // Verdict affiché, suite pas encore donnée : la séance du jour compte déjà comme en cours.
    ['heute', repondreAUneSerie],
  ] as const)('premier_geste_ouvre_une_seance_%s', async (onglet, geste) => {
    if (onglet === 'cartes') cartesDirectes();
    // Un mot se décompose sans hasard : le mode « mix » tirerait au sort.
    if (onglet === 'mots') preferer('mots', { mode: 'zerlegen' });
    if (onglet === 'heute') await semerDesDuesSansCarte();
    // Une fiche déjà rendue : le premier remplissage, lui, n'est pas une séance.
    if (onglet === 'feuilles') {
      await ajouterEvenement(page.base as BaseLocale, ALICE, ficheOuverteDeTest());
    }
    history.replaceState(null, '', `/cours/${ID}/${onglet}`);
    afficher(onglet);
    await screen.findByRole('tab', { selected: true });
    expect(seanceEnCours()).toBeNull();

    await geste();

    expect(seanceEnCours()).toBe('journalisee');
  });

  it('changement_de_contenu_efface_la_seance', async () => {
    const base = page.base as BaseLocale;
    await enregistrerCours(base, ALICE, coursServiDeTest());
    const reseau = enAttente<LectureDuCours>();
    vi.mocked(lireCours).mockReturnValue(reseau.promesse);
    history.replaceState(null, '', `/cours/${ID}/quiz`);
    const { ouvrir } = afficher('quiz');
    const [reponse] = await screen.findAllByRole('button', { name: /^\d\s/ });
    fireEvent.click(reponse as HTMLElement);
    expect(seanceEnCours()).toBe('journalisee');

    // Un autre contenu arrive du réseau : la séance le retient. L'onglet quitté, la mémoire des
    // onglets, et la séance avec elle, repart de zéro, car les unités ne seraient plus celles du cours.
    reseau.regler(lu({ ...coursServiDeTest(), titre: 'Neuer Kurs' }));
    await titreRange('Neuer Kurs');
    expect(seanceEnCours()).toBe('journalisee');
    ouvrir('apercu');
    expect(await screen.findByRole('heading', { name: 'Neuer Kurs' })).toBeTruthy();

    expect(seanceEnCours()).toBeNull();
  });

  it('seance_retiree_avant_l_evaluation_de_la_navigation', async () => {
    // Le cours ou le compte selon l'adresse, comme dans App : sortir du cours démonte son écran.
    function CoursOuCompte() {
      return useChemin().startsWith('/cours') ? ecran('quiz') : <p>Konto</p>;
    }
    const adresseAvant = location.pathname + location.search + location.hash;
    history.replaceState(null, '', `/cours/${ID}/quiz`);
    // La règle de la navigation, différée comme dans `mise-a-jour.ts` (2a-D2), lit la séance.
    let seanceVue: Seance | null | undefined;
    const retirer = surNavigation(() =>
      differerApresLeRendu(() => {
        seanceVue = seanceEnCours();
      }),
    );
    try {
      render(<CoursOuCompte />);
      const [reponse] = await screen.findAllByRole('button', { name: /^\d\s/ });
      fireEvent.click(reponse as HTMLElement);
      await uneReponseRangee();
      expect(seanceEnCours()).toBe('journalisee');

      // La navigation part hors de `act`, qui viderait d'office les fins d'effet en attente :
      // Preact garde ainsi l'ordre d'un navigateur.
      naviguer('/compte');
      await new Promise((resolve) => setTimeout(resolve, 50));

      expect(screen.getByText('Konto')).toBeTruthy();
      expect(seanceVue).toBeNull();
    } finally {
      retirer();
      history.replaceState(null, '', adresseAvant);
    }
  });

  it('bericht_commence_est_une_seance_retenue', async () => {
    history.replaceState(null, '', `/cours/${ID}/textes`);
    afficher('textes');
    const [option] = await screen.findAllByRole('button', { name: /^\d\s/ });
    expect(seanceEnCours()).toBeNull();

    // Un premier terme traduit : rien n'entre au journal avant le bilan, et une absence longue
    // n'abandonne pas le texte (2a-D4).
    fireEvent.click(option as HTMLElement);

    expect(document.querySelector('.report .tk.cur')?.textContent).toBe('Rösti');
    expect(seanceEnCours()).toBe('retenue');
  });

  it('pruefung_commencee_est_une_seance_retenue', async () => {
    history.replaceState(null, '', `/cours/${ID}/examen`);
    afficher('examen');
    const commencer = await screen.findByRole('button', { name: t.examen_starten });
    expect(seanceEnCours()).toBeNull();

    // Ses réponses n'iront au journal qu'à la remise (2a-D4).
    fireEvent.click(commencer);

    expect(screen.getByRole('button', { name: t.examen_ueberspringen })).toBeTruthy();
    expect(seanceEnCours()).toBe('retenue');
  });

  it('pruefung_reprise_apres_un_rechargement_puis_sa_correction_sans_double_remise', async () => {
    history.replaceState(null, '', `/cours/${ID}/examen`);
    const { unmount } = afficher('examen');
    fireEvent.click(await screen.findByRole('button', { name: t.examen_starten }));
    repondreALaQuestion();
    const ligne = document.querySelector('.avancement')?.textContent;
    const enonce = document.querySelector('.card .front')?.textContent;
    expect(ligne).toContain('2');

    // La page se recharge : l'onglet propose la reprise (U3-D3), qui rend la même question, au
    // même rang.
    unmount();
    const suite = afficher('examen');
    fireEvent.click(await screen.findByRole('button', { name: t.examen_weiter_beantworten }));
    await screen.findByRole('button', { name: t.examen_ueberspringen });
    expect(document.querySelector('.avancement')?.textContent).toBe(ligne);
    expect(document.querySelector('.card .front')?.textContent).toBe(enonce);
    expect(seanceEnCours()).toBe('retenue');

    // L'examen se rend de la liste des questions, que l'avancement ouvre (U3-D5).
    fireEvent.click(document.querySelector('.avancement') as HTMLButtonElement);
    fireEvent.click(screen.getByRole('button', { name: t.examen_abgeben }));
    const examens = async () =>
      (await evenementsDuCours(page.base as BaseLocale, ALICE, ID)).filter(
        ({ type }) => type === 'examen',
      );
    await waitFor(async () => expect(await examens()).toHaveLength(1));
    const fautes = document.querySelector('.fautes')?.textContent;

    // Rechargée encore, la correction est là, et rien n'est remis une seconde fois.
    suite.unmount();
    afficher('examen');
    expect(await screen.findByRole('button', { name: t.examen_neue })).toBeTruthy();
    expect(document.querySelector('.fautes')?.textContent).toBe(fautes);
    expect(await examens()).toHaveLength(1);

    // « Neue Prüfung » oublie le passage gardé.
    fireEvent.click(screen.getByRole('button', { name: t.examen_neue }));
    expect(sessionStorage.length).toBe(0);
  });

  it('remise_mais_pas_encore_au_journal_la_pruefung_rechargee_reste_a_remettre', async () => {
    history.replaceState(null, '', `/cours/${ID}/examen`);
    const { unmount } = afficher('examen');
    fireEvent.click(await screen.findByRole('button', { name: t.examen_starten }));
    repondreALaQuestion();
    // Le stockage de l'appareil refuse : la remise n'entre pas au journal.
    const base = page.base;
    page.base = undefined;
    // L'examen se rend de la liste des questions, que l'avancement ouvre (U3-D5).
    fireEvent.click(document.querySelector('.avancement') as HTMLButtonElement);
    fireEvent.click(screen.getByRole('button', { name: t.examen_abgeben }));
    expect(await screen.findByRole('button', { name: t.examen_neue })).toBeTruthy();
    await screen.findByText(t.erreur_enregistrement);
    page.base = base;

    unmount();
    afficher('examen');

    // L'examen est encore en cours : il se reprend sur sa liste, d'où il se rend.
    fireEvent.click(await screen.findByRole('button', { name: t.examen_weiter_beantworten }));
    expect(screen.getByRole('button', { name: t.examen_abgeben })).toBeTruthy();
    expect(screen.queryByRole('button', { name: t.examen_neue })).toBeNull();
  });

  it('le_droit_retire_efface_la_pruefung_gardee', async () => {
    history.replaceState(null, '', `/cours/${ID}/examen`);
    const { unmount } = afficher('examen');
    fireEvent.click(await screen.findByRole('button', { name: t.examen_starten }));
    expect(sessionStorage.length).toBe(1);
    unmount();

    vi.mocked(synchroniserCours).mockResolvedValue({ etat: 'indisponible', enAttente: 0 });
    afficher('examen');

    await waitFor(() => expect(sessionStorage.length).toBe(0));
  });

  it('suchen_ouvre_la_recherche_sans_onglet_et_retour_ramene', async () => {
    history.replaceState(null, '', `/cours/${ID}/cartes`);
    const { ouvrir } = afficher('cartes');
    const lien = await screen.findByRole('link', { name: t.recherche_ouvrir });
    expect(lien.getAttribute('aria-current')).toBeNull();
    const avant = history.length;

    fireEvent.click(lien);
    expect(location.pathname).toBe(`/cours/${ID}/recherche`);
    // Une étape de plus dans l'historique : « retour » la défait.
    expect(history.length).toBe(avant + 1);
    ouvrir('recherche');

    expect(await screen.findByLabelText(t.recherche_champ)).toBeTruthy();
    expect(location.pathname).toBe(`/cours/${ID}/recherche`);
    expect(
      screen.getByRole('link', { name: t.recherche_ouvrir }).getAttribute('aria-current'),
    ).toBe('page');
    expect(screen.queryByRole('tab', { name: t.recherche_ouvrir })).toBeNull();
    expect(screen.queryByRole('tab', { selected: true })).toBeNull();
    // Le panneau garde un nom : celui du lien.
    expect(screen.getByRole('tabpanel', { name: t.recherche_ouvrir })).toBeTruthy();
  });

  it('un_cours_sans_carte_n_a_pas_de_recherche', async () => {
    vi.mocked(lireCours).mockResolvedValue(
      lu({ ...servi, modules: servi.modules.filter((module) => module.type !== 'cartes') }),
    );
    history.replaceState(null, '', `/cours/${ID}/recherche`);

    afficher('recherche');

    await screen.findByRole('tablist');
    await waitFor(() => expect(location.pathname).toBe(`/cours/${ID}`));
    expect(screen.queryByRole('link', { name: t.recherche_ouvrir })).toBeNull();
  });

  it('ni_lien_ni_recherche_pendant_une_pruefung_puis_le_lien_revient', async () => {
    history.replaceState(null, '', `/cours/${ID}/examen`);
    const { ouvrir } = afficher('examen');
    const commencer = await screen.findByRole('button', { name: t.examen_starten });
    expect(screen.getByRole('link', { name: t.recherche_ouvrir })).toBeTruthy();

    fireEvent.click(commencer);
    expect(screen.queryByRole('link', { name: t.recherche_ouvrir })).toBeNull();

    // Son adresse, gardée par l'historique, mène à l'aperçu, et le lien n'y est pas non plus.
    history.replaceState(null, '', `/cours/${ID}/recherche`);
    ouvrir('recherche');
    await waitFor(() => expect(location.pathname).toBe(`/cours/${ID}`));
    expect(screen.queryByLabelText(t.recherche_champ)).toBeNull();
    expect(screen.queryByRole('link', { name: t.recherche_ouvrir })).toBeNull();

    // De retour, l'onglet propose la reprise, sous son en-tête : le lien n'y est toujours pas.
    ouvrir('examen');
    const reprendre = await screen.findByRole('button', { name: t.examen_weiter_beantworten });
    expect(screen.getByRole('tablist')).toBeTruthy();
    expect(screen.queryByRole('link', { name: t.recherche_ouvrir })).toBeNull();
    fireEvent.click(reprendre);
    while (screen.queryByRole('button', { name: t.examen_ueberspringen })) {
      fireEvent.click(screen.getByRole('button', { name: t.examen_ueberspringen }));
    }
    fireEvent.click(screen.getByRole('button', { name: t.examen_zur_abgabe }));
    expect(screen.queryByRole('link', { name: t.recherche_ouvrir })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: t.examen_abgeben }));
    expect(await screen.findByRole('link', { name: t.recherche_ouvrir })).toBeTruthy();
  });

  it('une_seance_de_heute_reprend_apres_une_recherche', async () => {
    cartesDirectes();
    history.replaceState(null, '', `/cours/${ID}/heute`);
    const { ouvrir } = afficher('heute');
    await screen.findByRole('link', { name: t.recherche_ouvrir });
    const panneau = () => screen.getByRole('tabpanel').textContent;
    await waitFor(() => expect(panneau()).not.toBe(''));
    const avant = panneau();

    ouvrir('recherche');
    fireEvent.input(await screen.findByLabelText(t.recherche_champ), { target: { value: 'zz' } });
    expect(screen.getByText(t.recherche_aucun)).toBeTruthy();
    ouvrir('heute');

    expect(panneau()).toBe(avant);
    // La saisie, elle, est gardée tant que le cours est ouvert.
    ouvrir('recherche');
    expect((screen.getByLabelText(t.recherche_champ) as HTMLInputElement).value).toBe('zz');
  });

  it('session_perdue_a_la_synchronisation_le_dit_a_l_application', async () => {
    vi.mocked(synchroniserCours).mockResolvedValue({ etat: 'reconnexion', enAttente: 1 });

    afficher();

    // L'application passe en « session expirée » ; l'écran du cours reste ouvert.
    await waitFor(() => expect(definirMoi).toHaveBeenCalledWith(undefined));
    expect(screen.getByRole('tablist')).toBeTruthy();
  });

  it('retour_aux_cours_seulement_avec_plusieurs_cours', async () => {
    const base = page.base as BaseLocale;
    const resume = { id: ID, titre: servi.titre, langue: 'de' };
    await enregistrerListe(base, ALICE, [resume]);
    afficher();
    expect(await screen.findByRole('tablist')).toBeTruthy();
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(screen.queryByRole('link', { name: '← Mes cours' })).toBeNull();
    cleanup();

    await enregistrerListe(base, ALICE, [resume, { ...resume, id: 'cs000002' }]);
    afficher();
    const lien = await screen.findByRole('link', { name: '← Mes cours' });
    expect(lien.getAttribute('href')).toBe('/');
    // Dans la langue de la personne : hors du cours, qui est en allemand.
    expect(lien.closest('[lang]')?.classList.contains('cours') ?? false).toBe(false);
  });

  it('retour_aux_cours_aussi_quand_le_cours_ne_s_ouvre_pas', async () => {
    const resume = { id: ID, titre: servi.titre, langue: 'de' };
    await enregistrerListe(page.base as BaseLocale, ALICE, [resume, { ...resume, id: 'cs000002' }]);
    for (const echec of [new ErreurApi(0, 'reseau'), new ErreurApi(404, 'introuvable')]) {
      vi.mocked(lireCours).mockRejectedValueOnce(echec);
      afficher();
      expect(await screen.findByRole('link', { name: '← Mes cours' })).toBeTruthy();
      await waitFor(() => expect(lireCours).toHaveBeenCalled());
      expect(screen.queryByRole('tablist')).toBeNull();
      cleanup();
      vi.mocked(lireCours).mockClear();
    }
    vi.mocked(synchroniserCours).mockResolvedValue({ etat: 'indisponible', enAttente: 0 });
    afficher();
    expect(await screen.findByText(textes.fr.cours_introuvable)).toBeTruthy();
    expect(await screen.findByRole('link', { name: '← Mes cours' })).toBeTruthy();
  });

  it('droit_retire_a_la_synchronisation_cours_introuvable', async () => {
    vi.mocked(synchroniserCours).mockResolvedValue({ etat: 'indisponible', enAttente: 1 });

    afficher();

    expect(await screen.findByText(textes.fr.cours_introuvable)).toBeTruthy();
    expect(screen.queryByRole('tablist')).toBeNull();
  });
});

it('le_cours_donne_aux_onglets_la_langue_de_la_personne', async () => {
  // Le cours est en allemand, la personne en français : ce qui tient à l'application, comme
  // l'invitation à l'installer, se dit dans sa langue (U2-D29).
  vi.mocked(Quiz).mockImplementation(() => (
    <p data-testid="langue-de-la-personne">{useCours().langueDeLaPersonne}</p>
  ));

  afficher('quiz');

  expect((await screen.findByTestId('langue-de-la-personne')).textContent).toBe('fr');
});

it('le_cours_donne_aux_onglets_l_appareil_et_l_attente_de_l_historique', async () => {
  let finir = () => {};
  vi.mocked(synchroniserCours).mockReturnValue(
    new Promise((resolve) => {
      finir = () => resolve({ etat: 'a_jour', enAttente: 0 });
    }),
  );
  vi.mocked(Quiz).mockImplementation(() => {
    const { appareil, historiqueAttendu } = useCours();
    return <p data-testid="lu">{`${appareil} ${historiqueAttendu}`}</p>;
  });

  afficher('quiz');

  const lue = await screen.findByTestId('lu');
  await waitFor(() => expect(lue.textContent).toBe(`${identifiantAppareil()} true`));
  await waitFor(() => expect(synchroniserCours).toHaveBeenCalled());
  finir();
  await waitFor(() => expect(lue.textContent).toBe(`${identifiantAppareil()} false`));
});

/* Un écran qui n'a rien autour de lui (U3-D1) : un examen ouvert. */
describe('sans rien autour', () => {
  /** Ouvre l'onglet de l'examen pour `moi`, et rend le bouton qui le commence. */
  async function versLExamen(moi: Moi = MOI): Promise<HTMLElement> {
    history.replaceState(null, '', `/cours/${ID}/examen`);
    render(
      dansLApp(
        <EcranCours cours={ID} onglet="examen" />,
        contexteAppDeTest({ langue: 'fr', moi, definirMoi }),
      ),
    );
    return screen.findByRole('button', { name: t.examen_starten });
  }

  it('un_examen_ouvert_n_a_rien_autour_et_tout_revient_quand_on_le_quitte', async () => {
    const defiler = vi.fn();
    vi.stubGlobal('scrollTo', defiler);
    // Un compte d'avant la dernière nouveauté : l'encart est ouvert sous la barre.
    const commencer = await versLExamen({ ...MOI, creeLe: '2026-10-12T08:00:00.000Z' });
    const encart = () => screen.queryByRole('region', { name: textes.de.nouveautes_titre });
    // Ce que la question lit de l'encart, à chacun de ses rendus.
    const { Epreuve: reelle } = await vi.importActual<typeof import('./onglets/ExamenEpreuve.js')>(
      './onglets/ExamenEpreuve.js',
    );
    const encartsLus: boolean[] = [];
    vi.mocked(Epreuve).mockImplementation((props) => {
      encartsLus.push(useCours().encartOuvert);
      return reelle(props);
    });
    const onglet = screen.getByRole('tab', { selected: true }).textContent as string;
    expect(document.querySelector('header.top')).not.toBeNull();
    expect(encart()).not.toBeNull();
    expect(screen.getByRole('tabpanel').getAttribute('aria-labelledby')).toBe('onglet-examen');
    expect(document.body.className).toBe('dans-un-cours');
    expect(defiler).not.toHaveBeenCalled();
    // La marque d'un test d'avant, démonté depuis peu, est tombée.
    await waitFor(() => expect(document.body.hasAttribute('data-cours-sourd')).toBe(false));

    fireEvent.click(commencer);

    // Ni en-tête, ni barre, ni encart, ni lien vers le compte ; la page est en haut (U3-D1).
    await waitFor(() => expect(screen.queryByRole('tablist')).toBeNull());
    expect(document.querySelector('header.top')).toBeNull();
    expect(encart()).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
    expect(defiler).toHaveBeenCalledWith(0, 0);
    // Le second toucher sur le bouton qui l'ouvre ne répond pas à sa question (U3-D12).
    expect(document.body.hasAttribute('data-cours-sourd')).toBe(true);
    await waitFor(() => expect(document.body.hasAttribute('data-cours-sourd')).toBe(false));
    // L'encart, pas rendu, compte pour fermé : un champ à taper y prend le focus (U3-D1). Seul
    // le premier rendu, d'avant que l'écran ait dit n'avoir rien autour, le voit encore ouvert.
    expect(encartsLus.length).toBeGreaterThan(1);
    expect(encartsLus.slice(1)).toEqual(encartsLus.slice(1).map(() => false));
    expect(document.body.className).toBe('dans-un-cours sans-rien-autour');
    // Le titre du cours reste le seul titre de niveau 1, hors de l'écran ; le panneau porte le nom
    // de son onglet, que la barre ne lui donne plus.
    const titres = screen.getAllByRole('heading', { level: 1 });
    expect(titres.map((titre) => [titre.textContent, titre.className])).toEqual([
      ['Übungskurs', 'hors-ecran'],
    ]);
    const panneau = screen.getByRole('tabpanel');
    expect(panneau.getAttribute('aria-label')).toBe(onglet);
    expect(panneau.hasAttribute('aria-labelledby')).toBe(false);
    // Un enregistrement calme ne se dit pas.
    expect(screen.queryByTestId('etat-synchro')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: t.examen_verlassen }));

    // Tout revient, l'encart compris : il n'a pas été lu. Ce qui revient n'écoute pas le doigt
    // d'abord : un second toucher, là où était le bouton, n'emprunte pas le retour aux cours.
    await waitFor(() => expect(screen.getByRole('tablist')).toBeTruthy());
    expect(document.body.hasAttribute('data-cours-sourd')).toBe(true);
    expect(document.querySelector('header.top')).not.toBeNull();
    expect(encart()).not.toBeNull();
    expect(screen.getByRole('tab', { selected: true }).id).toBe('onglet-examen');
    expect(screen.getByRole('tabpanel').getAttribute('aria-labelledby')).toBe('onglet-examen');
    expect(screen.getByRole('tabpanel').hasAttribute('aria-label')).toBe(false);
    expect(document.body.className).toBe('dans-un-cours');
    expect(screen.getByRole('button', { name: t.examen_weiter_beantworten })).toBeTruthy();
    await waitFor(() => expect(document.body.hasAttribute('data-cours-sourd')).toBe(false));
    vi.unstubAllGlobals();
  });

  it('une_fiche_ouverte_sur_ses_etapes_n_a_rien_autour_et_tout_revient_quand_on_la_quitte', async () => {
    // Une fiche déjà rendue : elle se déroule, sans passer par son premier remplissage.
    await ajouterEvenement(page.base as BaseLocale, ALICE, ficheOuverteDeTest());
    history.replaceState(null, '', `/cours/${ID}/feuilles`);
    afficher('feuilles');
    const recommencer = await screen.findByRole('button', { name: t.feuilles_neu_beginnen });
    expect(document.querySelector('header.top')).not.toBeNull();

    fireEvent.click(recommencer);

    await waitFor(() => expect(screen.queryByRole('tablist')).toBeNull());
    expect(document.querySelector('header.top')).toBeNull();
    expect(document.body.className).toBe('dans-un-cours sans-rien-autour');
    expect(screen.getByRole('tabpanel').getAttribute('aria-label')).toBe(t.onglet_feuilles);
    // Un second toucher sur la ligne ne répond pas à la question qui paraît, puis la fiche écoute.
    expect(document.body.hasAttribute('data-cours-sourd')).toBe(true);
    await waitFor(() => expect(document.body.hasAttribute('data-cours-sourd')).toBe(false));
    expect(screen.getByText('Schritt 1 von 8')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: t.feuilles_verlassen }));

    await waitFor(() => expect(screen.getByRole('tablist')).toBeTruthy());
    // Ni la liste : une autre ligne ouverte par ce toucher oublierait le déroulé gardé.
    expect(document.body.hasAttribute('data-cours-sourd')).toBe(true);
    expect(document.querySelector('header.top')).not.toBeNull();
    expect(screen.getByRole('tab', { selected: true }).id).toBe('onglet-feuilles');
    expect(document.body.className).toBe('dans-un-cours');
    expect(screen.getByRole('button', { name: t.feuilles_neu_beginnen })).toBeTruthy();
  });

  it('sous_un_encart_pas_lu_le_champ_d_une_question_a_taper_prend_le_focus', async () => {
    vi.spyOn(Math, 'random').mockImplementation(hasardDeterministe(1));
    // Un compte d'avant la dernière nouveauté : l'encart est ouvert, et l'examen ne le rend pas.
    fireEvent.click(await versLExamen({ ...MOI, creeLe: '2026-10-12T08:00:00.000Z' }));
    await waitFor(() => expect(screen.queryByRole('tablist')).toBeNull());
    const champ = () => document.querySelector<HTMLInputElement>('form.typed input');
    for (let rang = 1; rang < 20 && champ() === null; rang += 1) {
      fireEvent.click(screen.getByRole('button', { name: t.examen_ueberspringen }));
    }

    // Pour l'onglet, l'encart compte comme fermé (U3-D1, qui amende U2-D3) : le champ a le focus.
    expect(champ()).not.toBeNull();
    expect(document.activeElement).toBe(champ());
  });

  it('sans_rien_autour_un_enregistrement_qui_n_est_pas_calme_garde_sa_ligne', async () => {
    vi.mocked(synchroniserCours).mockResolvedValue({ etat: 'hors_ligne', enAttente: 2 });
    fireEvent.click(await versLExamen());
    await waitFor(() => expect(screen.queryByRole('tablist')).toBeNull());

    const etat = await screen.findByTestId('etat-synchro');
    await waitFor(() => expect(etat.textContent).toBe('2 Antworten warten auf Verbindung'));
    expect(etat.className).toBe('save');
  });

  it('sans_rien_autour_le_bandeau_d_une_erreur_d_enregistrement_reste', async () => {
    cartesDirectes();
    const { ouvrir } = afficher('cartes');
    expect(await screen.findByText('0 beantwortet · 8 übrig')).toBeTruthy();
    // Le stockage de l'appareil refuse une réponse : le bandeau le dit.
    page.base = undefined;
    await repondreALaCarte(t.cartes_su);
    expect(await screen.findByTestId('erreur-enregistrement')).toBeTruthy();

    ouvrir('examen');
    fireEvent.click(await screen.findByRole('button', { name: t.examen_starten }));
    await waitFor(() => expect(screen.queryByRole('tablist')).toBeNull());

    // Un examen ouvert n'a rien autour de lui, sauf ce bandeau (U3-D1).
    expect(document.querySelector('header.top')).toBeNull();
    expect(screen.getByTestId('erreur-enregistrement').getAttribute('role')).toBe('alert');
  });

  it('un_examen_ouvert_dont_le_rendu_echoue_rend_l_en_tete_et_la_barre', async () => {
    const journal = vi.spyOn(console, 'error').mockImplementation(() => {});
    fireEvent.click(await versLExamen());
    await waitFor(() => expect(screen.queryByRole('tablist')).toBeNull());

    vi.mocked(Epreuve).mockImplementation(() => {
      throw new Error('question cassée');
    });
    fireEvent.click(screen.getByRole('button', { name: t.examen_ueberspringen }));

    // L'onglet démonté ne dit plus rien : l'en-tête et la barre reviennent sans autre geste.
    expect((await screen.findByRole('alert')).textContent).toContain(t.onglet_en_erreur);
    expect(screen.getByRole('tablist')).toBeTruthy();
    expect(document.querySelector('header.top')).not.toBeNull();
    expect(document.body.className).toBe('dans-un-cours');
    expect(journal).toHaveBeenCalled();
  });

  it('un_contenu_neuf_pendant_un_examen_ouvert_laisse_la_question', async () => {
    await enregistrerCours(page.base as BaseLocale, ALICE, {
      ...coursServiDeTest(),
      titre: 'Alter Übungskurs',
    });
    const reseau = enAttente<LectureDuCours>();
    vi.mocked(lireCours).mockReturnValue(reseau.promesse);
    fireEvent.click(await versLExamen());
    fireEvent.click(screen.getByRole('button', { name: t.examen_ueberspringen }));
    await waitFor(() => expect(screen.queryByRole('tablist')).toBeNull());
    const question = document.querySelector('.card .front')?.textContent;
    const rang = document.querySelector('.avancement')?.textContent;
    expect(rang).toContain('2');

    reseau.regler(lu(coursServiDeTest()));

    // Le contenu est le neuf, l'onglet est resté monté : la même question, sans rien autour.
    expect(await screen.findByRole('heading', { name: 'Übungskurs' })).toBeTruthy();
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(document.querySelector('.avancement')?.textContent).toBe(rang);
    expect(document.querySelector('.card .front')?.textContent).toBe(question);
  });

  it('un_contenu_neuf_attend_la_fin_d_une_saisie_meme_sans_reponse_encore', async () => {
    const { reseau } = await avecUneCopieAncienne();
    cartesATaper();
    const { ouvrir } = afficher('cartes');
    const champ = await screen.findByRole('textbox');
    fireEvent.input(champ, { target: { value: 'Her' } });

    reseau.regler(lu(coursServiDeTest()));
    await titreRange('Übungskurs');

    // Le même champ, avec ce qui est tapé ; le contenu neuf est rangé, pas montré.
    expect(screen.getByRole('textbox')).toBe(champ);
    expect((champ as HTMLInputElement).value).toBe('Her');
    expect(screen.getByRole('heading', { name: 'Alter Übungskurs' })).toBeTruthy();

    ouvrir('apercu');
    expect(await screen.findByRole('heading', { name: 'Übungskurs' })).toBeTruthy();
  });

  it('un_contenu_neuf_prend_effet_tout_de_suite_si_rien_n_est_commence', async () => {
    const { reseau } = await avecUneCopieAncienne();
    cartesDirectes();
    afficher('cartes');
    expect(await screen.findByRole('button', { name: t.cartes_retourner })).toBeTruthy();

    reseau.regler(lu(coursServiDeTest()));

    expect(await screen.findByRole('heading', { name: 'Übungskurs' })).toBeTruthy();
  });

  it('un_contenu_neuf_prend_effet_a_la_serie_suivante', async () => {
    const { reseau } = await avecUneCopieAncienne();
    cartesDirectes();
    afficher('cartes');
    await repondreALaCarte(t.cartes_su);
    reseau.regler(lu(coursServiDeTest()));
    await titreRange('Übungskurs');
    for (let reste = 7; reste > 0; reste--) await repondreALaCarte(t.cartes_su);
    expect(screen.getByRole('heading', { name: 'Alter Übungskurs' })).toBeTruthy();

    fireEvent.click(await screen.findByRole('button', { name: t.cartes_plus }));

    expect(await screen.findByRole('heading', { name: 'Übungskurs' })).toBeTruthy();
  });

  it('un_texte_commence_n_est_pas_coupe_par_un_contenu_neuf_meme_en_changeant_d_onglet', async () => {
    const { reseau } = await avecUneCopieAncienne();
    history.replaceState(null, '', `/cours/${ID}/textes`);
    const { ouvrir } = afficher('textes');
    const [option] = await screen.findAllByRole('button', { name: /^\d\s/ });
    fireEvent.click(option as HTMLElement);
    expect(seanceEnCours()).toBe('retenue');

    reseau.regler(lu(coursServiDeTest()));
    await titreRange('Übungskurs');
    ouvrir('apercu');
    expect(await screen.findByText(t.apercu_sures)).toBeTruthy();

    // Ses réponses ne vont au journal qu'au bilan : le contenu neuf attend l'ouverture suivante.
    expect(seanceEnCours()).toBe('retenue');
    expect(screen.getByRole('heading', { name: 'Alter Übungskurs' })).toBeTruthy();
    cleanup();
    afficher('apercu');
    expect(await screen.findByRole('heading', { name: 'Übungskurs' })).toBeTruthy();
  });

  it('une_serie_finie_ne_prend_pas_un_contenu_neuf_qui_couperait_un_texte_commence', async () => {
    const { reseau } = await avecUneCopieAncienne();
    cartesDirectes();
    history.replaceState(null, '', `/cours/${ID}/textes`);
    const { ouvrir } = afficher('textes');
    const [option] = await screen.findAllByRole('button', { name: /^\d\s/ });
    fireEvent.click(option as HTMLElement);
    ouvrir('cartes');
    for (let reste = 8; reste > 0; reste--) await repondreALaCarte(t.cartes_su);
    reseau.regler(lu(coursServiDeTest()));
    await titreRange('Übungskurs');

    fireEvent.click(await screen.findByRole('button', { name: t.cartes_plus }));

    // Le texte garde ses réponses : le contenu neuf attend encore.
    await act(async () => {});
    expect(screen.getByRole('heading', { name: 'Alter Übungskurs' })).toBeTruthy();
    expect(seanceEnCours()).toBe('retenue');
  });

  it('une_carte_verifiee_et_pas_encore_comptee_survit_a_un_contenu_neuf', async () => {
    const { reseau } = await avecUneCopieAncienne();
    cartesATaper();
    const { ouvrir } = afficher('cartes');
    fireEvent.input(await screen.findByRole('textbox'), { target: { value: 'xyz' } });
    fireEvent.click(screen.getByRole('button', { name: t.pruefen }));
    expect(await screen.findByRole('button', { name: t.suivante })).toBeTruthy();
    reseau.regler(lu(coursServiDeTest()));
    await titreRange('Übungskurs');

    ouvrir('apercu');
    expect(await screen.findByText(t.apercu_sures)).toBeTruthy();
    ouvrir('cartes');

    fireEvent.click(await screen.findByRole('button', { name: t.suivante }));
    await waitFor(async () =>
      expect(await evenementsDuCours(page.base as BaseLocale, ALICE, ID)).toHaveLength(1),
    );
  });

  it('une_fiche_commencee_survit_a_un_contenu_neuf_et_a_un_detour', async () => {
    const { reseau } = await avecUneCopieAncienne();
    // Une fiche déjà rendue, qui se refait : son premier remplissage, lui, se range à mesure.
    await ajouterEvenement(page.base as BaseLocale, ALICE, ficheOuverteDeTest());
    history.replaceState(null, '', `/cours/${ID}/feuilles`);
    const { ouvrir } = afficher('feuilles');
    fireEvent.click(await screen.findByRole('button', { name: t.feuilles_neu_beginnen }));
    fireEvent.click(screen.getByRole('button', { name: 'Herz' }));
    fireEvent.click(screen.getByRole('button', { name: 'Organ im Brustkorb' }));
    reseau.regler(lu(coursServiDeTest()));
    await titreRange('Übungskurs');

    ouvrir('apercu');
    expect(await screen.findByText(t.apercu_sures)).toBeTruthy();

    // Rien n'est encore jugé : la paire placée ne vit que dans la mémoire des onglets.
    expect(seanceEnCours()).toBe('journalisee');
    expect(screen.getByRole('heading', { name: 'Alter Übungskurs' })).toBeTruthy();
  });

  it('une_carte_cherchee_s_ouvre_malgre_un_contenu_neuf_en_attente', async () => {
    const { reseau } = await avecUneCopieAncienne();
    cartesDirectes();
    history.replaceState(null, '', `/cours/${ID}/recherche`);
    const Adresse = () => {
      const onglet = useChemin().split('/').at(-1) as OngletDeTest;
      return ecran(onglet);
    };
    render(<Adresse />);
    fireEvent.input(await screen.findByRole('searchbox'), { target: { value: 'Niere' } });
    reseau.regler(lu(coursServiDeTest()));
    await titreRange('Übungskurs');

    fireEvent.click(
      (
        await screen.findAllByRole('button', { name: new RegExp(`^${t.apercu_lernen}`) })
      )[0] as HTMLElement,
    );

    await waitFor(() => expect(location.pathname).toBe(`/cours/${ID}/cartes`));
    await screen.findByRole('button', { name: t.cartes_retourner });
    expect(document.querySelector('.card .front')?.textContent).toContain('Niere');
  });

  it('un_contenu_neuf_fait_tomber_l_offre_d_annuler', async () => {
    await enregistrerCours(page.base as BaseLocale, ALICE, {
      ...coursServiDeTest(),
      titre: 'Alter Übungskurs',
    });
    const reseau = enAttente<LectureDuCours>();
    vi.mocked(lireCours).mockReturnValue(reseau.promesse);
    cartesDirectes();
    const { ouvrir } = afficher('cartes');
    await repondreALaCarte(t.cartes_su);
    expect(await screen.findByRole('button', { name: t.annuler_nom })).toBeTruthy();

    reseau.regler(lu(coursServiDeTest()));
    await titreRange('Übungskurs');
    expect(screen.getByRole('button', { name: t.annuler_nom })).toBeTruthy();

    // La série gardée porte les cartes de l'ancien contenu : le contenu pris, elle ne revient pas.
    for (let reste = 7; reste > 0; reste--) await repondreALaCarte(t.cartes_su);
    ouvrir('apercu');
    expect(await screen.findByRole('heading', { name: 'Übungskurs' })).toBeTruthy();
    ouvrir('cartes');
    expect(await screen.findByText(/übrig/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: t.annuler_nom })).toBeNull();
  });

  it('un_contenu_neuf_qui_ne_permet_plus_l_examen_rend_les_reglages_et_la_barre', async () => {
    await enregistrerCours(page.base as BaseLocale, ALICE, {
      ...coursServiDeTest(),
      titre: 'Alter Übungskurs',
    });
    const reseau = enAttente<LectureDuCours>();
    vi.mocked(lireCours).mockReturnValue(reseau.promesse);
    fireEvent.click(await versLExamen());
    await waitFor(() => expect(screen.queryByRole('tablist')).toBeNull());

    // Le passage gardé ne se relit plus sur le contenu qui arrive (M15-D2) : ici, il n'est plus là.
    sessionStorage.clear();
    reseau.regler(lu(coursServiDeTest()));

    expect(await screen.findByRole('button', { name: t.examen_starten })).toBeTruthy();
    expect(screen.getByRole('tablist')).toBeTruthy();
    expect(document.body.className).toBe('dans-un-cours');
  });
});

describe('onglet en erreur', () => {
  /** Le rendu du quiz échoue ; la console ne montre pas l'erreur attendue. */
  function quizCasse() {
    const journal = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(Quiz).mockImplementation(() => {
      throw new Error('quiz cassé');
    });
    return journal;
  }

  it('onglet_en_erreur_garde_la_barre_d_onglets', async () => {
    const journal = quizCasse();
    const recharge = vi.spyOn(location, 'reload').mockImplementation(() => {});

    afficher('quiz');

    // Le message est dans la langue du cours (l'allemand), avec « Neu laden » ; l'erreur est
    // consignée dans la console.
    const alerte = await screen.findByRole('alert');
    expect(alerte.textContent).toContain(t.onglet_en_erreur);
    expect(journal).toHaveBeenCalled();
    // L'en-tête et la barre d'onglets restent là, l'onglet en erreur est le sélectionné.
    expect(screen.getByRole('heading', { name: 'Übungskurs' })).toBeTruthy();
    const barre = screen.getByRole('tablist');
    expect(
      within(barre).getByRole('tab', { name: t.onglet_quiz }).getAttribute('aria-selected'),
    ).toBe('true');
    // La barre répond : un autre onglet mène à son adresse.
    fireEvent.click(within(barre).getByRole('tab', { name: t.onglet_cartes }));
    expect(location.pathname).toBe(`/cours/${ID}/cartes`);
    // Et « Neu laden » recharge la page.
    fireEvent.click(within(alerte).getByRole('button', { name: t.recharger }));
    expect(recharge).toHaveBeenCalledTimes(1);
  });

  it('rattrapage_se_rearme_au_changement_d_onglet', async () => {
    quizCasse();
    const { ouvrir } = afficher('quiz');
    expect((await screen.findByRole('alert')).textContent).toContain(t.onglet_en_erreur);

    // Un autre onglet s'affiche normalement : l'erreur du quiz ne le suit pas.
    ouvrir('cartes');
    expect(await screen.findByText(/beantwortet/)).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();

    // Revenu au quiz, qui ne casse plus, il s'affiche : le Rattrapage a été remis à neuf.
    vi.mocked(Quiz).mockReset();
    ouvrir('quiz');
    expect(await screen.findByText(t.quiz_touches)).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('corriger une carte', () => {
  const liste = (modifiable: boolean) => [
    {
      id: ID,
      titre: 'Übungskurs',
      langue: 'de',
      ...(modifiable ? { modifiable: true as const } : {}),
    },
    { id: 'cs000002', titre: 'Zweiter', langue: 'de' },
  ];
  const valeurs = {
    recto: 'alt',
    verso: 'Antwort',
    aide: null,
    reponses: null,
    definition: null,
    distracteurs: null,
  };

  /** Une carte retournée, dans un cours que la personne corrige, ou non. */
  async function surUneCarte(modifiable: boolean) {
    await enregistrerListe(page.base as BaseLocale, ALICE, liste(modifiable));
    cartesDirectes();
    afficher('cartes');
    fireEvent.click(await screen.findByRole('button', { name: t.cartes_retourner }));
    await screen.findByRole('button', { name: t.signaler });
  }

  it('sans_le_droit_aucun_bouton', async () => {
    await surUneCarte(false);
    expect(screen.queryByRole('button', { name: t.corriger })).toBeNull();
  });

  it('sans_stockage_le_droit_vient_du_serveur', async () => {
    page.base = undefined;
    vi.mocked(lireCours).mockResolvedValue(lu(coursServiDeTest()));
    vi.mocked(listerCours).mockResolvedValue(liste(true));
    cartesDirectes();
    afficher('cartes');
    fireEvent.click(await screen.findByRole('button', { name: t.cartes_retourner }));

    expect(await screen.findByRole('button', { name: t.corriger })).toBeTruthy();
  });

  it('corrige_sans_quitter_la_serie_et_relit_le_cours', async () => {
    const neuves = { ...valeurs, aide: 'Hilfe' };
    const serveur = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(json({ valeurs, siennes: [] }))
      .mockResolvedValueOnce(json({ valeurs: neuves, siennes: [] }))
      .mockResolvedValue(json({ valeurs: neuves, siennes: [] }));
    vi.stubGlobal('fetch', serveur);
    await surUneCarte(true);
    const avant = document.querySelector('.card.flip')?.textContent;
    vi.mocked(lireCours).mockResolvedValue(lu({ ...coursServiDeTest(), titre: 'Neu' }));

    fireEvent.click(await screen.findByRole('button', { name: t.corriger }));
    fireEvent.input(await screen.findByLabelText(t.corriger_aide), { target: { value: 'Hilfe' } });
    fireEvent.click(screen.getByRole('button', { name: t.corriger_enregistrer }));
    await screen.findByText(t.corriger_enregistree);
    await titreRange('Neu');

    // La série en cours garde son contenu, et sa carte retournée.
    expect(document.querySelector('.card.flip')?.textContent).toBe(avant);
    expect(screen.getByRole('heading', { name: 'Übungskurs' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: t.corriger_fermer }));
    await waitFor(() => expect(document.querySelector('dialog')).toBeNull());
    vi.unstubAllGlobals();
  });

  it('ce_qui_est_tape_revient_a_la_reouverture', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json({ valeurs, siennes: [] })),
    );
    await surUneCarte(true);
    fireEvent.click(await screen.findByRole('button', { name: t.corriger }));
    fireEvent.input(await screen.findByLabelText(t.corriger_aide), { target: { value: 'halb' } });
    fireEvent.click(screen.getByRole('button', { name: t.corriger_fermer }));
    await waitFor(() => expect(document.querySelector('dialog')).toBeNull());

    fireEvent.click(screen.getByRole('button', { name: t.corriger }));

    const aide = (await screen.findByLabelText(t.corriger_aide)) as HTMLTextAreaElement;
    expect(aide.value).toBe('halb');
    vi.unstubAllGlobals();
  });
});
