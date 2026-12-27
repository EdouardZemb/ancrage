// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/preact';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ecouterLInstallation, oublierLInstallation } from '../../installation.js';
import { textes } from '../../textes.js';
import { rendreDansLeCours, rendreDansUnCoursVivant } from '../contexte-cours.fixture.js';
import { TEXTES_COURS } from '../textes-cours.js';
import { Heute } from './Heute.js';
import { cliquer, contexteVu, finirLaSerie, repondreJuste, toutVuHier } from './onglets.fixture.js';

/*
 * L'invitation à installer, à la fin d'une séance faite dans la page (lot U2, U2-D29) : sur l'écran
 * de la séance arrêtée et sur celui d'une série faite, et nulle part ailleurs. Le cours de test est
 * en allemand ; `contexteVu(n)` en a répondu `n` unités début octobre, et le test se passe le 17.
 */

const CLE = 'ancrage.installation';
const t = TEXTES_COURS.de;
const { de, fr } = textes;
const MEMOIRE_LONGUE = { memoire: { algorithme: 'fsrs', retention: 0.9 } };

const invitation = () => document.querySelector('.installer');

/** Finit la série ; l'invitation n'y paraît jamais en chemin. */
const finirSansInvitation = () =>
  finirLaSerie(() => expect(invitation(), 'pendant une série').toBeNull());

beforeEach(() => {
  localStorage.clear();
  oublierLInstallation();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('une_serie_faite_invite_a_installer_tout_en_bas_dans_la_langue_de_la_personne', () => {
  rendreDansUnCoursVivant(<Heute />, { ...contexteVu(3), langueDeLaPersonne: 'fr' });
  expect(invitation()).toBeNull();

  finirSansInvitation();

  // Le cours est en allemand, la personne en français : l'invitation est une affaire de
  // l'application. Elle est le dernier élément de l'écran.
  expect(invitation()?.textContent).toContain(fr.installer_phrase);
  expect(invitation()?.textContent).toContain(fr.installer_menu);
  expect(document.querySelector('section')?.lastElementChild).toBe(invitation());
});

it('la_seance_arretee_invite_a_installer_avec_le_bouton_que_le_navigateur_offre', () => {
  let offrir: ((evenement: Event) => void) | undefined;
  ecouterLInstallation({
    addEventListener: (nom, ecoute) => {
      if (nom === 'beforeinstallprompt') offrir = ecoute;
    },
  });
  offrir?.(Object.assign(new Event('beforeinstallprompt'), { prompt: async () => undefined }));
  rendreDansUnCoursVivant(<Heute />, contexteVu(8));
  repondreJuste();

  cliquer(t.heute_arreter);

  expect(screen.getByRole('heading', { name: t.heute_arretee })).toBeTruthy();
  expect(invitation()?.textContent).toContain(de.installer_phrase);
  expect(screen.getByRole('button', { name: de.installer_bouton })).toBeTruthy();
  expect(document.querySelector('section')?.lastElementChild).toBe(invitation());
});

it('la_portion_faite_des_l_ouverture_et_l_ecran_sans_rien_a_faire_n_invitent_pas', () => {
  rendreDansLeCours(<Heute />, toutVuHier(true, MEMOIRE_LONGUE));
  expect(screen.getByText(t.heute_portion_fertig)).toBeTruthy();
  expect(invitation()).toBeNull();
  cleanup();

  rendreDansLeCours(<Heute />, toutVuHier(false, MEMOIRE_LONGUE));
  expect(screen.getByRole('heading', { name: t.heute_rien })).toBeTruthy();
  expect(invitation()).toBeNull();
});

it('dans_l_application_installee_la_fin_de_la_seance_n_invite_pas', () => {
  vi.stubGlobal('matchMedia', (regle: string) => ({
    matches: regle === '(display-mode: standalone)',
  }));
  rendreDansUnCoursVivant(<Heute />, contexteVu(3));

  finirSansInvitation();

  expect(invitation()).toBeNull();
});

it('refermee_l_invitation_ne_revient_ni_a_la_serie_suivante_ni_au_montage_suivant', async () => {
  // Vingt-trois dues : la portion du jour en donne vingt, et la journée peut continuer.
  rendreDansUnCoursVivant(<Heute />, contexteVu(23));
  finirSansInvitation();
  expect(invitation()).not.toBeNull();

  cliquer(de.installer_fermer);

  await vi.waitFor(() => expect(invitation()).toBeNull());
  expect(localStorage.getItem(CLE)).toBe('1');
  // La série suivante, dans la même page.
  cliquer(t.heute_portion_weiter);
  repondreJuste();
  cliquer(t.heute_arreter);
  expect(screen.getByRole('heading', { name: t.heute_arretee })).toBeTruthy();
  expect(invitation()).toBeNull();
  cleanup();

  // Un autre chargement, sur le même appareil : seule la clé le dit.
  oublierLInstallation();
  rendreDansUnCoursVivant(<Heute />, contexteVu(3));
  finirSansInvitation();
  expect(invitation()).toBeNull();
});
