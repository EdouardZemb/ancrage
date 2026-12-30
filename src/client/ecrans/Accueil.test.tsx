// @vitest-environment happy-dom
import { act, cleanup, screen, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { coursServiDeTest } from '../../domaine/cours/cours.fixture.js';
import type { CoursServi } from '../../domaine/cours/servi.js';
import {
  type CoursResume,
  ErreurApi,
  type LectureDuCours,
  lireCours,
  listerCours,
  type Moi,
} from '../api.js';
import { enAttente } from '../attente.fixture.js';
import { contexteAppDeTest, rendreDansLApp } from '../contexte.fixture.js';
import { reponseDeTest } from '../cours/contexte-cours.fixture.js';
import { fermerLesBasesDeTest, ouvrirBaseDeTest } from '../stockage/base-locale.fixture.js';
import type { BaseLocale } from '../stockage/base-locale.js';
import {
  copieDuCours,
  coursLocal,
  enregistrerCours,
  enregistrerListe,
  listeLocale,
} from '../stockage/cours-local.js';
import { ALICE } from '../stockage/evenements.fixture.js';
import { ajouterEvenement, recevoirEvenements } from '../stockage/journal-local.js';
import { synchroniserCours } from '../synchro.js';
import { textes } from '../textes.js';
import { Accueil } from './Accueil.js';

// Une liste inventée : la vraie change à chaque version. Seul un compte daté la voit.
vi.mock('../nouveautes.js', async (original) => ({
  ...(await original<typeof import('../nouveautes.js')>()),
  NOUVEAUTES: (await import('../nouveautes.fixture.js')).NOUVEAUTES_QUI_CITENT,
}));

const page = vi.hoisted(() => ({ base: undefined as BaseLocale | undefined }));
vi.mock('../stockage/base-de-la-page.js', () => ({
  baseDeLaPage: async () => {
    if (page.base === undefined) throw new Error('stockage refusé');
    return page.base;
  },
}));
vi.mock('../api.js', async (original) => ({
  ...(await original<typeof import('../api.js')>()),
  lireCours: vi.fn(),
  listerCours: vi.fn(),
}));
vi.mock('../synchro.js', async (original) => ({
  ...(await original<typeof import('../synchro.js')>()),
  synchroniserCours: vi.fn(),
}));

const t = textes.de;
const MOI: Moi = { id: ALICE, nomAffiche: 'Lernende Test', langue: 'de', proprietaire: false };
const UN = 'cs000001';
const DEUX = 'cs000002';
const servi = (id: string): CoursServi => ({ ...coursServiDeTest(), id, titre: `Kurs ${id}` });
const resume = (id: string): CoursResume => ({ id, titre: `Kurs ${id}`, langue: 'de' });
/** Ce que `lireCours` rend d'un contenu que le serveur a servi. */
const lu = (contenu: unknown, empreinte?: string): LectureDuCours => ({ contenu, empreinte });
const LISTE = [resume(UN), resume(DEUX)];
const definirMoi = vi.fn();
let base: BaseLocale;

const afficher = () =>
  rendreDansLApp(
    <Accueil personne={ALICE} />,
    contexteAppDeTest({ langue: 'de', moi: MOI, definirMoi }),
  );
/** Ce que chaque cours de la liste dit, dans l'ordre. */
const lignes = () => screen.queryAllByRole('link').map((lien) => lien.textContent);
const attendre = (attendues: string[]) => waitFor(() => expect(lignes()).toEqual(attendues));
const unTemps = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 40)));
/** Une réponse d'il y a longtemps, fausse : due aujourd'hui, quel que soit le jour du test. */
const due = (cours: string, n = 1) => ({
  ...reponseDeTest(n, 'w0000001', false, '2026-10-10'),
  cours,
});

beforeEach(async () => {
  base = await ouvrirBaseDeTest();
  page.base = base;
  definirMoi.mockReset();
  vi.mocked(listerCours).mockReset().mockResolvedValue(LISTE);
  vi.mocked(lireCours)
    .mockReset()
    .mockImplementation(async (id) => lu(servi(id)));
  // Une synchronisation qui aboutit : le journal est lu, vide chez le serveur.
  vi.mocked(synchroniserCours)
    .mockReset()
    .mockImplementation(async (b, personne, cours) => {
      await recevoirEvenements(b, personne, cours, [], 0);
      return { etat: 'a_jour', enAttente: 0 };
    });
  history.replaceState(null, '', '/');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  fermerLesBasesDeTest();
});

describe('Accueil', () => {
  it('l_encart_nomme_un_bouton_d_un_cours_dans_la_langue_des_cours', async () => {
    // U2-D26 : l'encart de l'accueil est écrit dans la langue de la personne, ici l'allemand. Un
    // nom d'un cours y prend la langue de ses cours ; un nom de l'application garde la sienne.
    const ancien = { ...MOI, creeLe: '2026-10-12T08:00:00.000Z' };
    const afficherPour = (langues: string[]) => {
      vi.mocked(listerCours).mockResolvedValue(
        langues.map((langue, rang) => ({ ...resume(`cs00000${rang + 1}`), langue })),
      );
      rendreDansLApp(
        <Accueil personne={ALICE} />,
        contexteAppDeTest({ langue: 'de', moi: ancien, definirMoi }),
      );
    };
    const ligne = () => screen.queryByRole('region')?.querySelector('li')?.textContent;

    afficherPour(['fr', 'fr']);
    await waitFor(() => expect(ligne()).toBe('In «Aujourd’hui» steht «Konto».'));

    // Des cours de deux langues : le nom dans les deux, celle de la ligne d'abord.
    cleanup();
    afficherPour(['fr', 'de']);
    await waitFor(() => expect(ligne()).toBe('In «Heute» («Aujourd’hui») steht «Konto».'));

    // Tous dans la langue de la personne : rien ne change.
    cleanup();
    afficherPour(['de', 'de']);
    await waitFor(() => expect(ligne()).toBe('In «Heute» steht «Konto».'));
  });

  it('un_seul_cours_ouvre_sa_seance_du_jour_sans_rien_telecharger', async () => {
    vi.mocked(listerCours).mockResolvedValue([resume(UN)]);
    afficher();
    await waitFor(() => expect(location.pathname).toBe(`/cours/${UN}/heute`));
    expect(await listeLocale(base, ALICE)).toEqual([resume(UN)]);
    expect(lireCours).not.toHaveBeenCalled();
    expect(synchroniserCours).not.toHaveBeenCalled();
  });

  it('chaque_cours_dit_ce_qui_est_du', async () => {
    await enregistrerCours(base, ALICE, servi(UN));
    await ajouterEvenement(base, ALICE, due(UN));
    afficher();

    await attendre([`Kurs ${UN}Heute 1 fällig`, `Kurs ${DEUX}Noch nicht begonnen`]);
    expect(location.pathname).toBe('/');
    expect(screen.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual([
      `/cours/${UN}/heute`,
      `/cours/${DEUX}/heute`,
    ]);
    // Le contenu qui manquait est rangé pour le hors-ligne.
    expect(await coursLocal(base, ALICE, DEUX)).toEqual(servi(DEUX));
  });

  it('le_contenu_publie_depuis_est_compte', async () => {
    // La copie de l'appareil n'a aucun module : la réponse, venue d'ailleurs, n'y a pas d'élément.
    await enregistrerCours(base, ALICE, { ...servi(UN), modules: [] });
    await ajouterEvenement(base, ALICE, due(UN));
    afficher();
    await attendre([`Kurs ${UN}Heute 1 fällig`, `Kurs ${DEUX}Noch nicht begonnen`]);
    expect(await coursLocal(base, ALICE, UN)).toEqual(servi(UN));
  });

  it('un_contenu_inchange_garde_la_copie_et_se_compte', async () => {
    await enregistrerCours(base, ALICE, servi(UN), 'a');
    await ajouterEvenement(base, ALICE, due(UN));
    vi.mocked(lireCours).mockImplementation(async (id) =>
      id === UN ? 'inchange' : lu(servi(id), 'b'),
    );
    afficher();
    await attendre([`Kurs ${UN}Heute 1 fällig`, `Kurs ${DEUX}Noch nicht begonnen`]);
    expect(vi.mocked(lireCours).mock.calls).toEqual([
      [UN, ALICE, 'a'],
      [DEUX, ALICE, undefined],
    ]);
    expect(await copieDuCours(base, ALICE, UN)).toEqual({
      contenu: servi(UN),
      empreinte: 'a',
    });
    expect(await copieDuCours(base, ALICE, DEUX)).toEqual({
      contenu: servi(DEUX),
      empreinte: 'b',
    });
  });

  it('un_contenu_illisible_n_ecrase_pas_la_copie', async () => {
    await enregistrerCours(base, ALICE, servi(UN));
    await ajouterEvenement(base, ALICE, due(UN));
    vi.mocked(lireCours).mockImplementation(async (id) => lu(id === UN ? { id } : servi(id)));
    afficher();
    await attendre([`Kurs ${UN}Heute 1 fällig`, `Kurs ${DEUX}Noch nicht begonnen`]);
    expect(await coursLocal(base, ALICE, UN)).toEqual(servi(UN));
  });

  it('une_panne_sur_un_cours_ne_prive_pas_les_autres_de_leur_compte', async () => {
    const journal = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(synchroniserCours).mockImplementation(async (b, personne, cours) => {
      if (cours === UN) throw new Error('panne inventée');
      await recevoirEvenements(b, personne, cours, [], 0);
      return { etat: 'a_jour', enAttente: 0 };
    });
    afficher();
    await attendre([`Kurs ${UN}Noch nicht abgeglichen`, `Kurs ${DEUX}Noch nicht begonnen`]);
    expect(journal).toHaveBeenCalledTimes(1);
  });

  it('un_calcul_en_echec_ne_laisse_pas_le_cours_sans_etat', async () => {
    const journal = vi.spyOn(console, 'error').mockImplementation(() => {});
    await enregistrerListe(base, ALICE, LISTE);
    await enregistrerCours(base, ALICE, servi(UN));
    await enregistrerCours(base, ALICE, servi(DEUX));
    await ajouterEvenement(base, ALICE, due(UN));
    await ajouterEvenement(base, ALICE, due(DEUX, 2));
    vi.mocked(listerCours).mockRejectedValue(new ErreurApi(0, 'reseau'));
    let panne = true;
    const reel = base.get.bind(base);
    vi.spyOn(base, 'get').mockImplementation(((magasin: 'curseurs', cle: [string, string]) => {
      if (panne && magasin === 'curseurs' && cle[1] === UN) throw new Error('panne inventée');
      return reel(magasin, cle);
    }) as typeof base.get);
    afficher();
    await attendre([`Kurs ${UN}Noch nicht abgeglichen`, `Kurs ${DEUX}Heute 1 fällig`]);
    expect(journal).toHaveBeenCalledTimes(1);

    // Un compte déjà affiché reste, si le tour suivant ne peut pas le refaire.
    panne = false;
    act(() => void window.dispatchEvent(new Event('online')));
    await attendre([`Kurs ${UN}Heute 1 fällig`, `Kurs ${DEUX}Heute 1 fällig`]);
    panne = true;
    act(() => void window.dispatchEvent(new Event('online')));
    await waitFor(() => expect(journal).toHaveBeenCalledTimes(2));
    await unTemps();
    expect(lignes()).toEqual([`Kurs ${UN}Heute 1 fällig`, `Kurs ${DEUX}Heute 1 fällig`]);
  });

  it('la_synchronisation_fait_recompter', async () => {
    await enregistrerCours(base, ALICE, servi(UN));
    vi.mocked(synchroniserCours).mockImplementation(async (b, personne, cours) => {
      await recevoirEvenements(b, personne, cours, cours === UN ? [due(UN)] : [], 1);
      return { etat: 'a_jour', enAttente: 0 };
    });
    afficher();
    await attendre([`Kurs ${UN}Heute 1 fällig`, `Kurs ${DEUX}Noch nicht begonnen`]);
  });

  it('hors_ligne_la_liste_et_les_comptes_de_l_appareil', async () => {
    await enregistrerListe(base, ALICE, LISTE);
    await enregistrerCours(base, ALICE, servi(UN));
    await ajouterEvenement(base, ALICE, due(UN));
    vi.mocked(listerCours).mockRejectedValue(new ErreurApi(0, 'reseau'));
    afficher();
    await attendre([`Kurs ${UN}Heute 1 fällig`, `Kurs ${DEUX}Noch nicht auf diesem Gerät`]);
    expect(lireCours).not.toHaveBeenCalled();
    expect(synchroniserCours).not.toHaveBeenCalled();
    expect(definirMoi).not.toHaveBeenCalled();

    // Le réseau revient : le cours qui manquait arrive.
    vi.mocked(listerCours).mockResolvedValue(LISTE);
    act(() => void window.dispatchEvent(new Event('online')));
    await attendre([`Kurs ${UN}Heute 1 fällig`, `Kurs ${DEUX}Noch nicht begonnen`]);
  });

  it('synchronisation_en_echec_sur_un_journal_vide_ne_dit_pas_pas_commence', async () => {
    vi.mocked(synchroniserCours).mockResolvedValue({ etat: 'hors_ligne', enAttente: 0 });
    afficher();
    await attendre([`Kurs ${UN}Noch nicht abgeglichen`, `Kurs ${DEUX}Noch nicht auf diesem Gerät`]);
    // Le réseau qui manque arrête le tour : le second cours n'est pas demandé.
    expect(vi.mocked(lireCours).mock.calls).toEqual([[UN, ALICE, undefined]]);
  });

  it('droit_retire_le_cours_quitte_la_liste_qui_reste', async () => {
    vi.mocked(lireCours).mockImplementation(async (id) => {
      if (id === UN) throw new ErreurApi(404, 'introuvable');
      return lu(servi(id));
    });
    vi.mocked(synchroniserCours).mockImplementation(async (b, personne, cours) => {
      if (cours === UN) return { etat: 'indisponible', enAttente: 0 };
      await recevoirEvenements(b, personne, cours, [], 0);
      return { etat: 'a_jour', enAttente: 0 };
    });
    afficher();
    await attendre([`Kurs ${DEUX}Noch nicht begonnen`]);
    // Un seul cours reste : on ne change pas d'écran sous le doigt.
    expect(location.pathname).toBe('/');
  });

  it('liste_relue_qui_tombe_a_un_cours_ou_a_zero_reste_affichee', async () => {
    afficher();
    await attendre([`Kurs ${UN}Noch nicht begonnen`, `Kurs ${DEUX}Noch nicht begonnen`]);
    // Le seul cours de la nouvelle liste est neuf : son état se dit aussi.
    vi.mocked(listerCours).mockResolvedValue([resume('cs000003')]);
    act(() => void window.dispatchEvent(new Event('online')));
    await attendre(['Kurs cs000003Noch nicht begonnen']);
    vi.mocked(listerCours).mockResolvedValue([]);
    act(() => void window.dispatchEvent(new Event('online')));
    expect(await screen.findByText(t.cours_aucun)).toBeTruthy();
    expect(location.pathname).toBe('/');
  });

  it('session_perdue_le_dit_et_garde_la_liste', async () => {
    vi.mocked(synchroniserCours).mockResolvedValue({ etat: 'reconnexion', enAttente: 0 });
    afficher();
    await waitFor(() => expect(definirMoi).toHaveBeenCalledWith(undefined));
    expect(lignes()).toHaveLength(2);
    expect(vi.mocked(synchroniserCours).mock.calls).toHaveLength(1);
    cleanup();

    // À la lecture d'un contenu, de même.
    definirMoi.mockReset();
    vi.mocked(synchroniserCours).mockClear();
    vi.mocked(lireCours).mockRejectedValue(new ErreurApi(401, 'non_connecte'));
    afficher();
    await waitFor(() => expect(definirMoi).toHaveBeenCalledWith(undefined));
  });

  it('ecran_quitte_rien_ne_s_ecrit', async () => {
    const liste = enAttente<CoursResume[]>();
    vi.mocked(listerCours).mockReturnValue(liste.promesse);
    const premier = afficher();
    await waitFor(() => expect(listerCours).toHaveBeenCalled());
    premier.unmount();
    liste.regler(LISTE);
    await unTemps();
    expect(await listeLocale(base, ALICE)).toBeUndefined();

    vi.mocked(listerCours).mockResolvedValue(LISTE);
    const contenu = enAttente<LectureDuCours>();
    vi.mocked(lireCours).mockReturnValue(contenu.promesse);
    const second = afficher();
    await waitFor(() => expect(lireCours).toHaveBeenCalledTimes(1));
    second.unmount();
    contenu.regler(lu(servi(UN)));
    await unTemps();
    expect(await coursLocal(base, ALICE, UN)).toBeUndefined();
    expect(synchroniserCours).not.toHaveBeenCalled();
    expect(lireCours).toHaveBeenCalledTimes(1);
  });

  it('un_tour_perime_ne_reaffiche_pas_un_cours_retire', async () => {
    const ancienne = enAttente<CoursResume[]>();
    vi.mocked(listerCours).mockReturnValueOnce(ancienne.promesse);
    afficher();
    await waitFor(() => expect(listerCours).toHaveBeenCalledTimes(1));
    const TROIS = 'cs000003';
    vi.mocked(listerCours).mockResolvedValue([resume(DEUX), resume(TROIS)]);
    act(() => void window.dispatchEvent(new Event('online')));
    const attendues = [`Kurs ${DEUX}Noch nicht begonnen`, `Kurs ${TROIS}Noch nicht begonnen`];
    await attendre(attendues);

    ancienne.regler(LISTE);
    await unTemps();
    expect(lignes()).toEqual(attendues);
    expect(await listeLocale(base, ALICE)).toEqual([resume(DEUX), resume(TROIS)]);
  });

  it('retour_un_autre_jour_relit_la_liste', async () => {
    afficher();
    await attendre([`Kurs ${UN}Noch nicht begonnen`, `Kurs ${DEUX}Noch nicht begonnen`]);
    const maintenant = Date.now();
    vi.spyOn(Date, 'now').mockReturnValue(maintenant + 24 * 3600 * 1000);
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    await waitFor(() => expect(listerCours).toHaveBeenCalledTimes(2));
  });

  it('retour_au_premier_plan_le_meme_jour_relit_la_liste', async () => {
    const poses = vi.spyOn(document, 'addEventListener');
    const retires = vi.spyOn(document, 'removeEventListener');
    afficher();
    await attendre([`Kurs ${UN}Noch nicht begonnen`, `Kurs ${DEUX}Noch nicht begonnen`]);
    const maintenant = Date.now();
    vi.spyOn(Date, 'now').mockReturnValue(maintenant + 60_000);
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    await waitFor(() => expect(listerCours).toHaveBeenCalledTimes(2));
    // L'écran quitté n'écoute plus : autant d'écouteurs retirés que posés.
    cleanup();
    const visibilite = (espion: { mock: { calls: unknown[][] } }) =>
      espion.mock.calls.filter(([type]) => type === 'visibilitychange').map(([, rappel]) => rappel);
    expect(visibilite(poses).length).toBeGreaterThan(0);
    await waitFor(() =>
      expect(visibilite(retires)).toEqual(expect.arrayContaining(visibilite(poses))),
    );
  });

  it('sans_stockage_la_liste_mene_aux_cours', async () => {
    page.base = undefined;
    afficher();
    await attendre([
      `Kurs ${UN}Noch nicht auf diesem Gerät`,
      `Kurs ${DEUX}Noch nicht auf diesem Gerät`,
    ]);
  });

  it('sans_reseau_ni_liste_gardee_message_et_reessayer', async () => {
    vi.mocked(listerCours).mockRejectedValueOnce(new ErreurApi(0, 'reseau'));
    afficher();
    const bouton = await screen.findByRole('button', { name: t.reessayer });
    expect(screen.getByRole('alert')).toBeTruthy();
    act(() => bouton.click());
    await attendre([`Kurs ${UN}Noch nicht begonnen`, `Kurs ${DEUX}Noch nicht begonnen`]);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
