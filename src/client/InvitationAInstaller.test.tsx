// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { InvitationAInstaller } from './InvitationAInstaller.js';
import { ecouterLInstallation, oublierLInstallation, suivreLInvitation } from './installation.js';
import { textes } from './textes.js';

/*
 * La ligne qui invite à poser l'application sur l'écran d'accueil (lot U2, U2-D29) : le bouton que
 * le navigateur offre, ou le geste à dire, dans la langue de la personne ; et de quoi la refermer.
 */

// Le module, réel, dont un test observe l'abonnement de la ligne.
vi.mock('./installation.js', async (original) => {
  const reel = await original<typeof import('./installation.js')>();
  return { ...reel, suivreLInvitation: vi.fn(reel.suivreLInvitation) };
});

const CLE = 'ancrage.installation';
const { de, fr } = textes;

/** Une fenêtre de test, qui rejoue l'offre du navigateur à la demande. */
function offrir() {
  let ecoute: ((evenement: Event) => void) | undefined;
  ecouterLInstallation({
    addEventListener: (nom, recu) => {
      if (nom === 'beforeinstallprompt') ecoute = recu;
    },
  });
  const prompt = vi.fn(async () => undefined);
  return {
    prompt,
    envoyer: () => ecoute?.(Object.assign(new Event('beforeinstallprompt'), { prompt })),
  };
}

function navigateur(userAgent: string) {
  vi.stubGlobal('navigator', { userAgent, maxTouchPoints: 0 });
}

const bouton = (nom: string) => screen.queryByRole('button', { name: nom });

beforeEach(() => {
  localStorage.clear();
  oublierLInstallation();
  navigateur('Mozilla/5.0 (Linux; Android 14) Chrome/131.0 Mobile');
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('sans_offre_la_ligne_dit_le_geste_du_menu_dans_la_langue_de_la_personne', () => {
  render(<InvitationAInstaller langue="fr" />);

  expect(screen.getByText(fr.installer_phrase)).toBeTruthy();
  expect(screen.getByText(fr.installer_menu)).toBeTruthy();
  expect(bouton(fr.installer_bouton)).toBeNull();
  expect(bouton(fr.installer_fermer)).toBeTruthy();
  cleanup();

  render(<InvitationAInstaller langue="de" />);
  expect(screen.getByText(de.installer_phrase)).toBeTruthy();
  expect(screen.getByText(de.installer_menu)).toBeTruthy();
});

it('sur_un_iphone_la_ligne_dit_le_partage', () => {
  navigateur('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1');
  render(<InvitationAInstaller langue="de" />);

  expect(screen.getByText(de.installer_partage)).toBeTruthy();
  expect(screen.queryByText(de.installer_menu)).toBeNull();
  // Un autre navigateur d'un iPhone lit la même phrase : elle n'en nomme aucun.
  expect(`${de.installer_partage} ${fr.installer_partage}`).not.toContain('Safari');
});

it('l_offre_du_navigateur_donne_un_bouton_meme_arrivee_apres_l_ecran', async () => {
  const { envoyer, prompt } = offrir();
  render(<InvitationAInstaller langue="de" />);
  expect(bouton(de.installer_bouton)).toBeNull();

  envoyer();
  // L'écran suit le module : le bouton paraît, et la phrase du geste s'en va.
  const installer = await screen.findByRole('button', { name: de.installer_bouton });
  expect(screen.queryByText(de.installer_menu)).toBeNull();

  fireEvent.click(installer);
  // La réponse donnée, quelle qu'elle soit, la ligne se retire et l'appareil s'en souvient.
  await vi.waitFor(() => expect(screen.queryByText(de.installer_phrase)).toBeNull());
  expect(prompt).toHaveBeenCalledTimes(1);
  expect(localStorage.getItem(CLE)).toBe('1');
});

it('refermee_la_ligne_s_en_va_et_ne_revient_pas_au_montage_suivant', async () => {
  render(<InvitationAInstaller langue="fr" />);

  fireEvent.click(screen.getByRole('button', { name: fr.installer_fermer }));

  await vi.waitFor(() => expect(screen.queryByText(fr.installer_phrase)).toBeNull());
  expect(localStorage.getItem(CLE)).toBe('1');
  cleanup();
  // Un autre écran, plus tard, sur le même appareil.
  oublierLInstallation();
  const { container } = render(<InvitationAInstaller langue="fr" />);
  expect(container.textContent).toBe('');
});

it('dans_l_application_installee_la_ligne_est_absente', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  const { container } = render(<InvitationAInstaller langue="de" />);
  expect(container.textContent).toBe('');
});

it('demontee_la_ligne_quitte_le_module', async () => {
  const quitter = vi.fn();
  vi.mocked(suivreLInvitation).mockClear();
  vi.mocked(suivreLInvitation).mockReturnValueOnce(quitter);
  const { unmount } = render(<InvitationAInstaller langue="de" />);
  // L'abonnement se prend après le premier dessin.
  await vi.waitFor(() => expect(suivreLInvitation).toHaveBeenCalledTimes(1));
  expect(quitter).not.toHaveBeenCalled();

  unmount();

  await vi.waitFor(() => expect(quitter).toHaveBeenCalledTimes(1));
});
