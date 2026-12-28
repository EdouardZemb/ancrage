// @vitest-environment happy-dom
/*
 * L'écran du compte et la mise à jour de l'application (2b-D5) : une déconnexion ou une
 * suppression du compte en cours est une séance retenue, qu'un rechargement couperait. Le reste de
 * l'écran est éprouvé dans l'application entière (`App.test.tsx`).
 */
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/preact';
import { afterEach, expect, it, vi } from 'vitest';
import { appeler, ErreurApi, listerCours, type Moi } from '../api.js';
import { contexteAppDeTest, dansLApp, rendreDansLApp } from '../contexte.fixture.js';
import { ErreurReponsesEnAttente, messageDErreur } from '../erreurs.js';
import { seanceEnCours } from '../seance.js';
import { deconnecter, supprimerLeCompte } from '../session-locale.js';
import { textes } from '../textes.js';
import { Compte } from './Compte.js';

// La liste des cours, vide ; la déconnexion et la suppression, que le test tient en suspens ; ni
// base locale ni rechargement de la page.
vi.mock('../api.js', async (original) => ({
  ...(await original<typeof import('../api.js')>()),
  listerCours: vi.fn(async () => []),
  appeler: vi.fn(),
}));
vi.mock('../session-locale.js', async (original) => ({
  ...(await original<typeof import('../session-locale.js')>()),
  deconnecter: vi.fn(),
  supprimerLeCompte: vi.fn(),
}));
vi.mock('../stockage/base-de-la-page.js', () => ({
  baseDeLaPage: () => Promise.reject(new Error('base de test absente')),
}));
vi.mock('../routeur.js', async (original) => ({
  ...(await original<typeof import('../routeur.js')>()),
  rechargerSur: vi.fn(),
}));

afterEach(cleanup);

const t = textes.fr;
const MOI: Moi = {
  id: 'p-lernende',
  nomAffiche: 'Lernende Test',
  langue: 'fr',
  proprietaire: false,
};

/** Une opération que le test règle lui-même : elle reste en cours jusque-là. */
function enSuspens<T>() {
  let reussir: (valeur: T) => void = () => {};
  let echouer: (erreur: Error) => void = () => {};
  const promesse = new Promise<T>((resolve, reject) => {
    reussir = resolve;
    echouer = reject;
  });
  return { promesse, reussir, echouer };
}

it('compte_occupe_retient_la_version', async () => {
  rendreDansLApp(<Compte />, contexteAppDeTest({ moi: MOI }));
  expect(seanceEnCours()).toBeNull();

  // La déconnexion en cours : la nouvelle version attend.
  const deconnexion = enSuspens<void>();
  vi.mocked(deconnecter).mockReturnValueOnce(deconnexion.promesse);
  fireEvent.click(screen.getByRole('button', { name: t.deconnexion }));
  await waitFor(() => expect(seanceEnCours()).toBe('retenue'));
  // Elle échoue (des réponses attendent, le réseau manque) : l'écran n'est plus occupé, la séance
  // s'efface.
  deconnexion.echouer(new Error('hors ligne'));
  await waitFor(() => expect(seanceEnCours()).toBeNull());

  // La suppression du compte, de même, jusqu'à sa fin.
  const suppression = enSuspens<'complet'>();
  vi.mocked(supprimerLeCompte).mockReturnValueOnce(suppression.promesse);
  fireEvent.click(screen.getByRole('button', { name: t.suppression_bouton }));
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${t.suppression_confirmer}`) }));
  await waitFor(() => expect(seanceEnCours()).toBe('retenue'));
  suppression.reussir('complet');
  await waitFor(() => expect(seanceEnCours()).toBeNull());
});

it('compte_apparence_choisie_tout_de_suite', () => {
  rendreDansLApp(<Compte />, contexteAppDeTest({ moi: MOI }));
  const bouton = (name: string) => screen.getByRole('button', { name });
  expect(bouton(t.apparence_telephone).getAttribute('aria-pressed')).toBe('true');

  fireEvent.click(bouton(t.apparence_dark));
  expect(document.documentElement.dataset.theme).toBe('dark');
  expect(bouton(t.apparence_dark).getAttribute('aria-pressed')).toBe('true');
  expect(bouton(t.apparence_telephone).getAttribute('aria-pressed')).toBe('false');

  fireEvent.click(bouton(t.apparence_telephone));
  expect(document.documentElement.dataset.theme).toBeUndefined();
});

it('compte_l_option_choisie_a_la_classe_des_autres', () => {
  // U2-D11 : choisir une langue ou une apparence ne change ni la police ni la taille de l'option.
  // Seul `aria-pressed` la distingue, et la feuille de style la marque d'après lui.
  rendreDansLApp(<Compte />, contexteAppDeTest({ moi: MOI }));
  const classes = (legende: string) =>
    within(screen.getByRole('group', { name: legende }))
      .getAllByRole('button')
      .map((b) => `${b.className} ${b.getAttribute('aria-pressed')}`);
  expect(classes(t.langue_interface)).toEqual(['accole false', 'accole true']);
  expect(classes(t.apparence)).toEqual(['accole false', 'accole false', 'accole true']);

  fireEvent.click(screen.getByRole('button', { name: t.apparence_dark }));
  expect(classes(t.apparence)).toEqual(['accole false', 'accole true', 'accole false']);

  // Le réglage est celui de l'appareil : le test le rend comme il l'a trouvé.
  fireEvent.click(screen.getByRole('button', { name: t.apparence_telephone }));
});

it('compte_le_choix_de_la_langue_dit_qu_un_cours_garde_la_sienne', () => {
  // U2-D27 : la phrase est dans le groupe du choix, sous ses boutons, dans la langue de la personne.
  rendreDansLApp(<Compte />, contexteAppDeTest({ moi: MOI }));
  const groupe = screen.getByRole('group', { name: t.langue_interface });
  const phrase = within(groupe).getByText('Un cours garde sa propre langue.');
  expect(phrase.tagName).toBe('P');
  // Après les boutons : elle ne se glisse pas entre la légende et le choix.
  expect(groupe.lastElementChild).toBe(phrase);
  expect(within(groupe).getAllByRole('button')).toHaveLength(2);

  cleanup();
  rendreDansLApp(<Compte />, contexteAppDeTest({ moi: { ...MOI, langue: 'de' }, langue: 'de' }));
  expect(
    within(screen.getByRole('group', { name: textes.de.langue_interface })).getByText(
      'Ein Kurs bleibt in seiner eigenen Sprache.',
    ),
  ).toBeTruthy();
});

it('compte_dit_au_proprietaire_combien_d_erreurs_sont_signalees', async () => {
  const signales = (n: number) => Array.from({ length: n }, () => ({}));
  const lien = () => screen.getByRole('link', { name: new RegExp(`^${t.admin_lien}`) }).textContent;
  const proprietaire = contexteAppDeTest({ moi: { ...MOI, proprietaire: true } });

  vi.mocked(appeler).mockResolvedValueOnce(signales(3));
  rendreDansLApp(<Compte />, proprietaire);
  await waitFor(() => expect(lien()).toBe('Administration 3 erreurs signalées'));
  expect(appeler).toHaveBeenCalledWith('GET', '/api/admin/signalements');
  cleanup();

  vi.mocked(appeler).mockResolvedValueOnce(signales(1));
  rendreDansLApp(<Compte />, proprietaire);
  await waitFor(() => expect(lien()).toBe('Administration 1 erreur signalée'));
  cleanup();

  // Aucune, ou un serveur qui ne répond pas : le lien seul, sans message d'échec.
  for (const reponse of [Promise.resolve([]), Promise.reject(new ErreurApi(500, 'interne'))]) {
    vi.mocked(appeler).mockReturnValueOnce(reponse);
    rendreDansLApp(<Compte />, proprietaire);
    await reponse.catch(() => {});
    await waitFor(() => expect(lien()).toBe(t.admin_lien));
    expect(screen.queryByRole('alert')).toBeNull();
    cleanup();
  }
});

it('compte_d_une_autre_personne_ne_demande_pas_les_signalements', async () => {
  vi.mocked(appeler).mockClear();
  rendreDansLApp(<Compte />, contexteAppDeTest({ moi: MOI }));

  expect(await screen.findByText(t.cours_aucun)).toBeTruthy();
  expect(appeler).not.toHaveBeenCalled();
  expect(screen.queryByRole('link', { name: new RegExp(t.admin_lien) })).toBeNull();
});

it('hors_ligne_le_compte_le_dit_une_fois_et_eteint_ce_qui_veut_le_serveur', async () => {
  // Le chargement des cours échoue, faute de réseau : hors ligne, l'écran ne le redit pas en rouge.
  vi.mocked(listerCours).mockRejectedValueOnce(new ErreurApi(0, 'reseau'));
  rendreDansLApp(<Compte />, contexteAppDeTest({ moi: MOI, horsLigne: true }));
  await waitFor(() => expect(listerCours).toHaveBeenCalled());

  expect(screen.getAllByText(t.seulement_en_ligne)).toHaveLength(1);
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.queryByRole('button', { name: t.reessayer })).toBeNull();
  // Ce qui appelle le serveur est inactif : le nom, la langue, l'export, la suppression.
  for (const nom of [t.enregistrer, t.langue_de, t.langue_fr, t.suppression_bouton]) {
    expect((screen.getByRole('button', { name: nom }) as HTMLButtonElement).disabled, nom).toBe(
      true,
    );
  }
  const exportation = screen.getByText(t.export_lien);
  expect(exportation.getAttribute('href')).toBeNull();
  expect(exportation.getAttribute('aria-disabled')).toBe('true');
  // L'apparence, propre à l'appareil, et la déconnexion restent à portée (U5-D5).
  expect(
    (screen.getByRole('button', { name: t.apparence_dark }) as HTMLButtonElement).disabled,
  ).toBe(false);
  expect((screen.getByRole('button', { name: t.deconnexion }) as HTMLButtonElement).disabled).toBe(
    false,
  );
});

it('en_ligne_le_compte_ne_dit_rien_du_reseau_et_tout_est_actif', async () => {
  rendreDansLApp(<Compte />, contexteAppDeTest({ moi: MOI }));
  await waitFor(() => expect(listerCours).toHaveBeenCalled());

  expect(screen.queryByText(t.seulement_en_ligne)).toBeNull();
  for (const nom of [t.enregistrer, t.langue_de, t.suppression_bouton]) {
    expect((screen.getByRole('button', { name: nom }) as HTMLButtonElement).disabled, nom).toBe(
      false,
    );
  }
  expect(screen.getByText(t.export_lien).getAttribute('href')).toBe('/api/moi/export');
});

it('hors_ligne_l_echec_de_la_deconnexion_ne_met_pas_le_serveur_en_cause', async () => {
  rendreDansLApp(<Compte />, contexteAppDeTest({ moi: MOI, horsLigne: true }));
  vi.mocked(deconnecter).mockRejectedValueOnce(new ErreurApi(0, 'reseau'));
  fireEvent.click(screen.getByRole('button', { name: t.deconnexion }));

  expect(await screen.findByText(t.deconnexion_hors_ligne)).toBeTruthy();
  expect(screen.queryByText(t.erreur_reseau)).toBeNull();
  expect(screen.queryByRole('alert')).toBeNull();
});

it('hors_ligne_des_reponses_en_attente_gardent_leur_message_et_l_abandon', async () => {
  // Le cœur de l'écart accepté (U5-D5) : la déconnexion reste à portée, et son refus parce que
  // des réponses attendent se dit comme en ligne, avec le bouton qui les abandonne.
  rendreDansLApp(<Compte />, contexteAppDeTest({ moi: MOI, horsLigne: true }));
  vi.mocked(deconnecter).mockRejectedValueOnce(new ErreurReponsesEnAttente('reseau', 2));
  fireEvent.click(screen.getByRole('button', { name: t.deconnexion }));

  expect((await screen.findByRole('alert')).textContent).toBe(
    messageDErreur(new ErreurReponsesEnAttente('reseau', 2), t),
  );
  expect(screen.queryByText(t.deconnexion_hors_ligne)).toBeNull();
  expect(screen.getAllByRole('button').some((b) => /2/.test(b.textContent ?? ''))).toBe(true);
});

it('hors_ligne_l_echec_du_nom_se_tait_et_revient_en_ligne', async () => {
  vi.mocked(appeler).mockRejectedValue(new ErreurApi(0, 'reseau'));
  const contexte = contexteAppDeTest({ moi: MOI });
  const vue = rendreDansLApp(<Compte />, contexte);
  fireEvent.input(screen.getByRole('textbox', { name: t.nom_affiche }), {
    target: { value: 'Autre Nom' },
  });
  fireEvent.click(screen.getByRole('button', { name: t.enregistrer }));
  expect((await screen.findByRole('alert')).textContent).toBe(t.erreur_reseau);

  // Le réseau tombe : la ligne calme suffit, l'alerte s'efface.
  vue.rerender(dansLApp(<Compte />, { ...contexte, horsLigne: true }));
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.getByText(t.seulement_en_ligne)).toBeTruthy();
  vi.mocked(appeler).mockReset();
});

it('au_retour_du_reseau_un_chargement_en_echec_repart_seul', async () => {
  vi.mocked(listerCours).mockRejectedValueOnce(new ErreurApi(0, 'reseau'));
  const contexte = contexteAppDeTest({ moi: MOI, horsLigne: true });
  const vue = rendreDansLApp(<Compte />, contexte);
  await waitFor(() => expect(listerCours).toHaveBeenCalled());
  const appels = vi.mocked(listerCours).mock.calls.length;
  // Hors ligne, ni alerte ni bouton pour réessayer.
  expect(screen.queryByRole('button', { name: t.reessayer })).toBeNull();

  vue.rerender(dansLApp(<Compte />, { ...contexte, horsLigne: false }));
  expect(await screen.findByText(t.cours_aucun)).toBeTruthy();
  expect(vi.mocked(listerCours).mock.calls.length).toBe(appels + 1);
});

it('en_ligne_l_echec_de_la_deconnexion_garde_son_message', async () => {
  rendreDansLApp(<Compte />, contexteAppDeTest({ moi: MOI }));
  vi.mocked(deconnecter).mockRejectedValueOnce(new ErreurApi(0, 'reseau'));
  fireEvent.click(screen.getByRole('button', { name: t.deconnexion }));

  expect((await screen.findByRole('alert')).textContent).toBe(t.erreur_reseau);
  expect(screen.queryByText(t.deconnexion_hors_ligne)).toBeNull();
});

it('session_expiree_l_echec_du_chargement_mene_a_la_connexion', async () => {
  vi.mocked(listerCours).mockRejectedValueOnce(new ErreurApi(401, 'non_connecte'));
  rendreDansLApp(<Compte />, contexteAppDeTest({ moi: MOI, sessionExpiree: true }));

  expect((await screen.findByRole('alert')).textContent).toBe(t.erreur_non_connecte);
  expect(screen.getByRole('link', { name: t.se_reconnecter }).getAttribute('href')).toBe(
    '/connexion',
  );
  expect(screen.queryByRole('button', { name: t.reessayer })).toBeNull();
});

it('un_autre_echec_du_chargement_propose_de_reessayer', async () => {
  vi.mocked(listerCours).mockRejectedValueOnce(new ErreurApi(0, 'reseau'));
  rendreDansLApp(<Compte />, contexteAppDeTest({ moi: MOI }));

  expect((await screen.findByRole('alert')).textContent).toBe(t.erreur_reseau);
  expect(screen.getByRole('button', { name: t.reessayer })).toBeTruthy();
  expect(screen.queryByRole('link', { name: t.se_reconnecter })).toBeNull();
});

it('le_compte_a_trois_blocs_titres_et_la_deconnexion_en_dernier', async () => {
  rendreDansLApp(<Compte />, contexteAppDeTest({ moi: { ...MOI, proprietaire: true } }));
  await screen.findByText(t.cours_aucun);

  // U5-D7 : la personne, l'apparence et la langue, les données et la déconnexion.
  expect(screen.getAllByRole('heading', { level: 3 }).map((titre) => titre.textContent)).toEqual([
    t.compte_bloc_personne,
    t.compte_bloc_apparence,
    t.compte_bloc_donnees,
  ]);
  const bloc = (titre: string) =>
    within(screen.getByRole('region', { name: titre }) as HTMLElement);
  const personne = bloc(t.compte_bloc_personne);
  expect(personne.getByRole('textbox', { name: t.nom_affiche })).toBeTruthy();
  expect(personne.getByRole('link', { name: t.appareils_titre })).toBeTruthy();
  expect(personne.getByRole('link', { name: t.admin_lien })).toBeTruthy();
  const apparence = bloc(t.compte_bloc_apparence);
  expect(apparence.getByRole('group', { name: t.apparence })).toBeTruthy();
  expect(apparence.getByRole('group', { name: t.langue_interface })).toBeTruthy();
  expect(apparence.getByText(t.nouveautes_titre)).toBeTruthy();
  const donnees = bloc(t.compte_bloc_donnees);
  expect(donnees.getByRole('link', { name: t.export_lien })).toBeTruthy();
  // La déconnexion est le dernier geste de la page.
  const gestes = Array.from(document.querySelectorAll('button, a'));
  expect(gestes.at(-1)?.textContent).toBe(t.deconnexion);
  expect(donnees.getByRole('button', { name: t.deconnexion })).toBeTruthy();
});

it('la_liste_des_cours_est_un_seul_lien_vers_l_accueil_et_sans_cours_une_phrase', async () => {
  vi.mocked(listerCours).mockResolvedValueOnce([
    { id: 'c-un', titre: 'Cours un' },
    { id: 'c-deux', titre: 'Cours deux' },
  ] as Awaited<ReturnType<typeof listerCours>>);
  rendreDansLApp(<Compte />, contexteAppDeTest({ moi: MOI }));

  const lien = await screen.findByRole('link', { name: `← ${t.cours_titre}` });
  expect(lien.getAttribute('href')).toBe('/');
  expect(lien.textContent).toBe(`← ${t.cours_titre}`);
  expect(lien.className).toBe('retour-cours');
  // Il est en tête : avant le premier bloc. Aucun cours n'est nommé.
  const premierBloc = screen.getByRole('region', { name: t.compte_bloc_personne });
  expect(lien.compareDocumentPosition(premierBloc) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.queryByText('Cours un')).toBeNull();
  expect(screen.queryByText(t.cours_aucun)).toBeNull();

  // Sans cours, la phrase le dit, sans lien : l'accueil renverrait ici (P1-D1).
  cleanup();
  rendreDansLApp(<Compte />, contexteAppDeTest({ moi: MOI }));
  await screen.findByText(t.cours_aucun);
  expect(screen.queryByRole('link', { name: `← ${t.cours_titre}` })).toBeNull();
});

it('les_liens_vers_un_autre_ecran_ont_l_habillage_du_menu', async () => {
  vi.mocked(listerCours).mockResolvedValueOnce([{ id: 'c-un', titre: 'Cours un' }] as Awaited<
    ReturnType<typeof listerCours>
  >);
  rendreDansLApp(<Compte />, contexteAppDeTest({ moi: { ...MOI, proprietaire: true } }));
  const retour = await screen.findByRole('link', { name: `← ${t.cours_titre}` });

  const liens = screen
    .getAllByRole('link')
    .filter((lien) => lien !== retour && lien.closest('details') === null);
  expect(liens.map((lien) => lien.textContent)).toEqual([
    t.appareils_titre,
    t.admin_lien,
    t.export_lien,
  ]);
  for (const lien of liens) {
    expect(lien.parentElement?.className, lien.textContent ?? '').toBe('menu');
  }
});

it('le_compte_d_une_apprenante_avec_un_cours_dans_l_ordre_de_l_ecran', async () => {
  vi.mocked(listerCours).mockResolvedValueOnce([{ id: 'c-un', titre: 'Cours un' }] as Awaited<
    ReturnType<typeof listerCours>
  >);
  rendreDansLApp(<Compte />, contexteAppDeTest({ moi: MOI }));
  await screen.findByRole('link', { name: `← ${t.cours_titre}` });

  const gestes = Array.from(document.querySelectorAll('a, input, button, summary'))
    .filter((geste) => geste.closest('details details') === null)
    .map((geste) => geste.getAttribute('aria-label') ?? geste.textContent ?? '');
  expect(gestes).toEqual([
    `← ${t.cours_titre}`,
    '',
    t.enregistrer,
    t.appareils_titre,
    t.apparence_light,
    t.apparence_dark,
    t.apparence_telephone,
    t.langue_de,
    t.langue_fr,
    t.nouveautes_titre,
    t.export_lien,
    t.suppression_bouton,
    t.deconnexion,
  ]);
});

it('le_lien_vers_les_cours_reste_quand_la_liste_ne_se_lit_pas', async () => {
  vi.mocked(listerCours).mockRejectedValueOnce(new ErreurApi(0, 'reseau'));
  rendreDansLApp(<Compte />, contexteAppDeTest({ moi: MOI, horsLigne: true }));
  await waitFor(() => expect(listerCours).toHaveBeenCalled());
  expect(screen.getByRole('link', { name: `← ${t.cours_titre}` })).toBeTruthy();
});
