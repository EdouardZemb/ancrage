import { expect, it } from 'vitest';
import { examenRemisDeTest, reponseDeTest } from '../evenements.fixture.js';
import { ajouterJours } from '../journal/temps.js';
import { invitationAExamen } from './invitation-examen.js';
import type { PlanningDuJour } from './semestre.js';

/* L'invitation à un examen blanc (M27-D9). Données factices, écrites à la main (invariant 7). */

const JOUR = '2026-10-14';
const midi = (jour: string) => `${jour}T12:00:00.000+02:00`;
const rep = (jour: string) => reponseDeTest(1, 'c1000001', true, midi(jour));
const examen = (jour: string, n = 2) => examenRemisDeTest('cm5r8t23', n, midi(jour));
const ilYA = (jours: number) => ajouterJours(JOUR, -jours);

const SANS = { examen: undefined, refusee: null, lu: undefined };
const LU: PlanningDuJour = {
  depart: '2026-09-01',
  examen: '2026-12-01',
  planning: {
    etapes: [
      { titre: 'Woche 1', seance: '2026-10-01', modules: [] },
      { titre: 'Repetition', seance: '2026-10-10', modules: [], genre: 'revision' },
      { titre: 'Woche 3', seance: '2026-10-20', modules: [] },
    ],
  } as PlanningDuJour['planning'],
};
const AVEC = { ...SANS, lu: LU };

it('invitation_quatre_semaines_apres_la_premiere_reponse_sans_examen', () => {
  expect(invitationAExamen([], JOUR, SANS)).toBeUndefined();
  expect(invitationAExamen([rep(ilYA(27))], JOUR, SANS)).toBeUndefined();
  expect(invitationAExamen([rep(ilYA(28)), rep(ilYA(1))], JOUR, SANS)).toEqual({});
});

it('invitation_quatre_semaines_apres_le_dernier_examen', () => {
  const debut = rep(ilYA(90));
  const vieux = examen(ilYA(60));
  expect(invitationAExamen([debut, vieux, examen(ilYA(27), 3)], JOUR, SANS)).toBeUndefined();
  expect(invitationAExamen([debut, vieux, examen(ilYA(28), 3), rep(JOUR)], JOUR, SANS)).toEqual({});
});

it('invitation_a_une_etape_de_revision_sans_examen_depuis_son_ouverture', () => {
  const recente = [rep(ilYA(5))];
  expect(invitationAExamen(recente, JOUR, AVEC)).toEqual({ etape: 'Repetition' });
  expect(invitationAExamen([...recente, examen('2026-10-09')], JOUR, AVEC)).toEqual({
    etape: 'Repetition',
  });
  // Rendu le jour de l'ouverture, il compte.
  expect(invitationAExamen([...recente, examen('2026-10-10')], JOUR, AVEC)).toBeUndefined();
  // Une étape ordinaire ne l'appelle pas ; quatre semaines, si, sans la nommer.
  expect(invitationAExamen(recente, '2026-10-21', AVEC)).toBeUndefined();
  expect(invitationAExamen([rep('2026-09-01')], '2026-10-21', AVEC)).toEqual({});
  // Avant la première étape, il n'y a pas d'étape en cours.
  expect(invitationAExamen([], '2026-09-20', AVEC)).toBeUndefined();
});

it('invitation_refusee_elle_revient_sept_jours_plus_tard', () => {
  const refusee = (jours: number) => ({ ...AVEC, refusee: ilYA(jours) });
  expect(invitationAExamen([], JOUR, refusee(0))).toBeUndefined();
  expect(invitationAExamen([], JOUR, refusee(6))).toBeUndefined();
  expect(invitationAExamen([], JOUR, refusee(7))).toEqual({ etape: 'Repetition' });
});

it('invitation_plus_rien_le_jour_de_l_examen_ni_apres', () => {
  const vieux = [rep(ilYA(90))];
  const le = (jour: string) => invitationAExamen(vieux, JOUR, { ...SANS, examen: jour });
  expect(le(ajouterJours(JOUR, 1))).toEqual({});
  expect(le(JOUR)).toBeUndefined();
  expect(le(ilYA(1))).toBeUndefined();
});
