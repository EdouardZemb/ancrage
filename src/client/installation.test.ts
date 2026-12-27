// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  ecouterLInstallation,
  estInstallee,
  invitationAMontrer,
  lancerLInstallation,
  oublierLInstallation,
  refermerLInvitation,
  suivreLInvitation,
} from './installation.js';

/*
 * L'invitation à poser l'application sur l'écran d'accueil (lot U2, U2-D29 et U2-D30) : ce que le
 * navigateur offre, ce que l'appareil a retenu, et le geste à dire.
 */

const CLE = 'ancrage.installation';
const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 Chrome/131.0 Mobile';
const IPAD =
  'Mozilla/5.0 (iPad; CPU OS 12_5 like Mac OS X) AppleWebKit/605.1.15 Version/12.1 Safari/604.1';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0';

/** Une fenêtre de test : elle garde ce qu'on écoute, et le rejoue à la demande. */
function fenetre() {
  const ecoutes = new Map<string, (evenement: Event) => void>();
  return {
    addEventListener: (nom: string, ecoute: (evenement: Event) => void) => ecoutes.set(nom, ecoute),
    envoyer: (nom: string, evenement: Event = new Event(nom)) => ecoutes.get(nom)?.(evenement),
  };
}

/** L'évènement de Chromium : `prompt` lance l'installation, une seule fois. */
function offre() {
  const evenement = new Event('beforeinstallprompt', { cancelable: true });
  const prompt = vi.fn(async () => undefined);
  return { evenement: Object.assign(evenement, { prompt }), prompt };
}

function navigateur(champs: { userAgent: string; standalone?: boolean; maxTouchPoints?: number }) {
  vi.stubGlobal('navigator', { maxTouchPoints: 0, ...champs });
}

function affichage(installe: boolean) {
  vi.stubGlobal('matchMedia', (regle: string) => ({
    matches: installe && regle === '(display-mode: standalone)',
  }));
}

beforeEach(() => {
  localStorage.clear();
  oublierLInstallation();
  navigateur({ userAgent: ANDROID });
  affichage(false);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

it('sans_offre_du_navigateur_le_geste_est_celui_du_menu_ou_du_partage', () => {
  expect(invitationAMontrer()).toBe('menu');
  navigateur({ userAgent: IPHONE });
  expect(invitationAMontrer()).toBe('partage');
  // Un iPad se présente comme un Mac : ses points de contact le trahissent.
  navigateur({ userAgent: MAC, maxTouchPoints: 5 });
  expect(invitationAMontrer()).toBe('partage');
  navigateur({ userAgent: MAC });
  expect(invitationAMontrer()).toBe('menu');
  // Un Mac à un seul point de contact n'est pas un iPad ; un iPad d'avant, lui, dit son nom.
  navigateur({ userAgent: MAC, maxTouchPoints: 1 });
  expect(invitationAMontrer()).toBe('menu');
  navigateur({ userAgent: IPAD });
  expect(invitationAMontrer()).toBe('partage');
  // Un téléphone Android se touche aussi, sans être un iPad.
  navigateur({ userAgent: ANDROID, maxTouchPoints: 5 });
  expect(invitationAMontrer()).toBe('menu');
});

it('l_offre_du_navigateur_est_retenue_sans_sa_banniere_et_donne_un_bouton', () => {
  const f = fenetre();
  ecouterLInstallation(f);
  const { evenement } = offre();
  const abonne = vi.fn();
  const quitter = suivreLInvitation(abonne);

  f.envoyer('beforeinstallprompt', evenement);

  // `preventDefault` : Chromium ne montre pas sa bannière au chargement, l'invitation vient à la fin
  // d'une séance.
  expect(evenement.defaultPrevented).toBe(true);
  expect(invitationAMontrer()).toBe('bouton');
  expect(abonne).toHaveBeenCalledTimes(1);

  // Désabonné, l'écran n'est plus prévenu.
  quitter();
  f.envoyer('beforeinstallprompt', offre().evenement);
  expect(abonne).toHaveBeenCalledTimes(1);
});

it('l_offre_ne_se_lance_qu_une_fois_et_l_appareil_s_en_souvient_quelle_que_soit_la_reponse', async () => {
  const f = fenetre();
  ecouterLInstallation(f);
  const { evenement, prompt } = offre();
  f.envoyer('beforeinstallprompt', evenement);
  const abonne = vi.fn();
  suivreLInvitation(abonne);

  await lancerLInstallation();
  await lancerLInstallation();

  expect(prompt).toHaveBeenCalledTimes(1);
  expect(localStorage.getItem(CLE)).toBe('1');
  expect(invitationAMontrer()).toBeNull();
  expect(abonne).toHaveBeenCalledTimes(1);
});

it('pendant_le_dialogue_du_navigateur_le_bouton_reste_et_ne_relance_rien', async () => {
  const f = fenetre();
  ecouterLInstallation(f);
  const { evenement, prompt } = offre();
  let repondre: () => void = () => {};
  prompt.mockImplementationOnce(
    () =>
      new Promise<undefined>((resolve) => {
        repondre = () => resolve(undefined);
      }),
  );
  f.envoyer('beforeinstallprompt', evenement);

  const premier = lancerLInstallation();
  const second = lancerLInstallation();
  // La réponse n'est pas donnée : la ligne garde son bouton, et l'appareil ne retient rien encore.
  expect(invitationAMontrer()).toBe('bouton');
  expect(localStorage.getItem(CLE)).toBeNull();

  repondre();
  await Promise.all([premier, second]);
  expect(prompt).toHaveBeenCalledTimes(1);
  expect(invitationAMontrer()).toBeNull();
  expect(localStorage.getItem(CLE)).toBe('1');
});

it('une_offre_revenue_apres_la_fermeture_ne_ramene_pas_l_invitation', async () => {
  // Chromium renvoie son offre aussitôt après un refus, et à chaque chargement.
  const f = fenetre();
  ecouterLInstallation(f);
  f.envoyer('beforeinstallprompt', offre().evenement);
  await lancerLInstallation();

  f.envoyer('beforeinstallprompt', offre().evenement);

  expect(invitationAMontrer()).toBeNull();
  // Dans l'application installée non plus, une offre ne montre rien.
  localStorage.clear();
  oublierLInstallation();
  ecouterLInstallation(f);
  f.envoyer('beforeinstallprompt', offre().evenement);
  expect(invitationAMontrer()).toBe('bouton');
  affichage(true);
  expect(invitationAMontrer()).toBeNull();
});

it('une_offre_qui_refuse_de_se_lancer_referme_quand_meme_l_invitation', async () => {
  const f = fenetre();
  ecouterLInstallation(f);
  const { evenement, prompt } = offre();
  prompt.mockRejectedValueOnce(new Error('déjà lancée'));
  f.envoyer('beforeinstallprompt', evenement);

  await lancerLInstallation();

  expect(invitationAMontrer()).toBeNull();
});

it('sans_offre_lancer_ne_fait_rien', async () => {
  await lancerLInstallation();
  expect(localStorage.getItem(CLE)).toBeNull();
  expect(invitationAMontrer()).toBe('menu');
});

it('l_installation_faite_referme_l_invitation_sur_l_appareil', async () => {
  const f = fenetre();
  ecouterLInstallation(f);
  const { evenement, prompt } = offre();
  f.envoyer('beforeinstallprompt', evenement);
  const abonne = vi.fn();
  suivreLInvitation(abonne);

  f.envoyer('appinstalled');

  expect(localStorage.getItem(CLE)).toBe('1');
  expect(invitationAMontrer()).toBeNull();
  expect(abonne).toHaveBeenCalledTimes(1);
  // L'offre est consommée : elle ne se lance plus.
  await lancerLInstallation();
  expect(prompt).not.toHaveBeenCalled();
});

it('dans_l_application_installee_il_n_y_a_pas_d_invitation', () => {
  expect(estInstallee()).toBe(false);
  affichage(true);
  expect(estInstallee()).toBe(true);
  expect(invitationAMontrer()).toBeNull();

  // Safari dit l'application installée par une propriété à lui.
  affichage(false);
  navigateur({ userAgent: IPHONE, standalone: true });
  expect(estInstallee()).toBe(true);
  expect(invitationAMontrer()).toBeNull();
  navigateur({ userAgent: IPHONE, standalone: false });
  expect(invitationAMontrer()).toBe('partage');
});

it('refermee_l_invitation_ne_revient_pas_et_la_cle_de_l_appareil_le_dit', () => {
  const abonne = vi.fn();
  suivreLInvitation(abonne);

  refermerLInvitation();

  expect(localStorage.getItem(CLE)).toBe('1');
  expect(invitationAMontrer()).toBeNull();
  expect(abonne).toHaveBeenCalledTimes(1);
  // Une autre page du même appareil : seule la clé le dit.
  oublierLInstallation();
  expect(invitationAMontrer()).toBeNull();
  localStorage.removeItem(CLE);
  expect(invitationAMontrer()).toBe('menu');
});

it('un_stockage_qui_refuse_garde_la_fermeture_le_temps_de_la_page', () => {
  const refus = () => {
    throw new DOMException('refusé', 'SecurityError');
  };
  vi.stubGlobal('localStorage', { getItem: refus, setItem: refus });

  expect(invitationAMontrer()).toBe('menu');
  refermerLInvitation();
  expect(invitationAMontrer()).toBeNull();
});
