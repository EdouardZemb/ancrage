// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/preact';
import { afterEach, expect, it } from 'vitest';
import { CHAPITRE_1, CHAPITRE_2, coursSans } from '../../../domaine/cours/cours.fixture.js';
import { examenDeTest, rendreDansUnCoursVivant } from '../contexte-cours.fixture.js';
import { CLE_EXAMEN, type ContexteCours, etatDOngletSur } from '../contexte-cours.js';
import { formater, TEXTES_COURS } from '../textes-cours.js';
import { Heute } from './Heute.js';
import { cliquer, contexteVu, finirLaSerie } from './onglets.fixture.js';

/*
 * L'invitation à un examen blanc, à la fin d'une série (M27-D9, M27-D10) : une étape de révision
 * l'appelle, et elle prend la place de la fiche ou du plan. Le test se passe le 17 octobre.
 */

const t = TEXTES_COURS.de;
const etape = (titre: string, seance: string, module: string, genre = 'cours') => ({
  titre,
  seance,
  genre,
  modules: [module],
});
const REVISION = {
  planning: {
    etapes: [
      etape('Woche 1', '2026-10-01', CHAPITRE_1),
      etape('Rückblick', '2026-10-12', CHAPITRE_2, 'revision'),
    ],
  },
};
const INVITATION = formater(t.invitation_etape, { etape: 'Rückblick' });

const bouton = (nom: string) => screen.queryByRole('button', { name: nom });
const pleins = () =>
  [...document.querySelectorAll('.done button.primary')].map((plein) => plein.textContent);

function finir(contexte: ContexteCours) {
  rendreDansUnCoursVivant(<Heute />, contexte);
  finirLaSerie(() => expect(bouton(t.invitation_vers_examen), 'pendant la série').toBeNull());
  return contexte;
}

afterEach(cleanup);

it('une_etape_de_revision_invite_a_un_examen_blanc_a_la_place_de_la_fiche', () => {
  const contexte = contexteVu(3, REVISION);
  contexte.preferences.examen = { ...contexte.preferences.examen, chapitresChoisis: true };
  finir(contexte);

  expect(screen.getByText(INVITATION)).toBeTruthy();
  expect(bouton(t.heute_vers_feuilles)).toBeNull();
  expect(pleins()).toEqual([t.invitation_vers_examen]);

  cliquer(t.invitation_vers_examen);
  expect(contexte.aller).toHaveBeenCalledExactlyOnceWith('examen');
  // Les chapitres de l'examen reviennent à ceux déjà abordés.
  expect(contexte.changerPreferences).toHaveBeenCalledExactlyOnceWith({
    ...contexte.preferences,
    examen: { ...contexte.preferences.examen, chapitresChoisis: false },
  });
});

it('pas_maintenant_retire_l_invitation_et_la_fiche_reprend_sa_place', () => {
  const contexte = finir(contexteVu(3, REVISION));

  cliquer(t.invitation_pas_maintenant);

  expect(screen.queryByText(INVITATION)).toBeNull();
  expect(pleins()).toEqual([t.heute_vers_feuilles]);
  expect(contexte.aller).not.toHaveBeenCalled();
  expect(contexte.changerPreferences).toHaveBeenCalledExactlyOnceWith({
    ...contexte.preferences,
    examen: { ...contexte.preferences.examen, invitationRefusee: '2026-10-17' },
  });
});

it('quatre_semaines_sans_examen_invitent_sans_nommer_d_etape', () => {
  const contexte = contexteVu(3);
  contexte.evenements = [examenDeTest(900, 5, '2026-09-19'), ...contexte.evenements];
  finir(contexte);

  expect(screen.getByText(t.invitation_examen)).toBeTruthy();
});

it('pas_d_invitation_quand_un_examen_a_ete_rendu_pendant_l_etape', () => {
  const contexte = contexteVu(3, REVISION);
  contexte.evenements = [...contexte.evenements, examenDeTest(900, 5, '2026-10-13')];
  finir(contexte);
  expect(pleins()).toEqual([t.heute_vers_feuilles]);
});

it('le_bouton_referme_la_correction_d_un_examen_deja_rendu', () => {
  const memoire = new Map<string, unknown>([[CLE_EXAMEN, { resultat: {} }]]);
  finir({ ...contexteVu(3, REVISION), useEtatDOnglet: etatDOngletSur(memoire) });
  cliquer(t.invitation_vers_examen);
  expect(memoire.get(CLE_EXAMEN)).toBeNull();
});

it('pas_d_invitation_quand_un_examen_commence_se_reprend_dans_son_onglet', () => {
  const memoire = new Map<string, unknown>([[CLE_EXAMEN, { resultat: null }]]);
  finir({ ...contexteVu(3, REVISION), useEtatDOnglet: etatDOngletSur(memoire) });
  expect(pleins()).toEqual([t.heute_vers_feuilles]);
});

it('pas_d_invitation_dans_un_cours_sans_examen', () => {
  finir(contexteVu(3, { ...coursSans('examen'), ...REVISION }));
  expect(bouton(t.invitation_vers_examen)).toBeNull();
});
