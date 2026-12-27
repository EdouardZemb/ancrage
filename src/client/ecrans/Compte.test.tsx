// @vitest-environment happy-dom
/*
 * L'écran du compte et la mise à jour de l'application (2b-D5) : une déconnexion ou une
 * suppression du compte en cours est une séance retenue, qu'un rechargement couperait. Le reste de
 * l'écran est éprouvé dans l'application entière (`App.test.tsx`).
 */
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/preact';
import { afterEach, expect, it, vi } from 'vitest';
import { appeler, ErreurApi, type Moi } from '../api.js';
import { contexteAppDeTest, rendreDansLApp } from '../contexte.fixture.js';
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
