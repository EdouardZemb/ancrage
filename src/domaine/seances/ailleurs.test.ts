import { expect, it } from 'vitest';
import type { Evenement } from '../journal/evenement.js';
import type { EtatUnite } from '../progression/etat.js';
import {
  avecLaManquee,
  ecoutees,
  estEcoutee,
  faitesAilleurs,
  fileSansLesFaites,
  reponsesDuJour,
} from './ailleurs.js';
import { bilanDuJour, type Posable, type SeanceDuJour, sansLesFaitesAilleurs } from './heute.js';

/* Données factices, écrites à la main (invariant 7). */

const ICI = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const LA_BAS = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const JOUR = '2026-10-17';

let rang = 0;
function rep(unite: string, appareil: string, reponduA: string, mode?: string): Evenement {
  return {
    id: `01929f3a-5b3c-7000-8000-${String(++rang).padStart(12, '0')}`,
    cours: 'cs000001',
    unite,
    type: 'reponse',
    resultat: { juste: true, ...(mode && { mode }) },
    repondu_a: reponduA,
    appareil,
    v: 1,
  } as Evenement;
}

it('seules_comptent_les_reponses_du_jour_aux_revisions', () => {
  const laBas = rep('u1', LA_BAS, `${JOUR}T08:00:00.000+02:00`);
  // Le jour est celui de la personne, là où elle a répondu : 0 h 30, à deux heures de l'heure universelle, est encore la veille en UTC.
  const deNuit = rep('u2', LA_BAS, `${JOUR}T00:30:00.000+02:00`);
  const journal = [
    laBas,
    deNuit,
    rep('u3', ICI, `${JOUR}T08:01:00.000+02:00`),
    rep('u4', LA_BAS, '2026-10-16T23:59:00.000+02:00'),
    rep('u5', LA_BAS, `${JOUR}T08:02:00.000+02:00`, 'pretest'),
    rep('u6', LA_BAS, `${JOUR}T08:03:00.000+02:00`, 'anticipee'),
    {
      ...rep('u7', LA_BAS, `${JOUR}T08:04:00.000+02:00`),
      type: 'examen',
      resultat: { points: 1, questions: 1, note: 6, minutes: 1, chapitres: 1 },
    } as Evenement,
  ];
  expect(reponsesDuJour(journal, JOUR).map(({ unite }) => unite)).toEqual(['u2', 'u1', 'u3']);
});

it('une_carte_encore_due_n_est_pas_faite', () => {
  const etat = (boite: number, echeance: string) => ({ boite, echeance }) as EtatUnite;
  const etats = new Map([
    ['sue', etat(2, '2026-10-19')],
    ['manquee', etat(1, JOUR)],
  ]);
  const reponses = ['sue', 'manquee', 'sue'].map((u) => rep(u, LA_BAS, `${JOUR}T08:00:00.000Z`));
  expect(faitesAilleurs(reponses, ICI, etats, JOUR)).toEqual(['sue']);
  // Reprise ici ensuite : c'est cet appareil qui l'a faite.
  const reprise = rep('sue', ICI, `${JOUR}T09:00:00.000Z`);
  expect(faitesAilleurs([...reponses, reprise], ICI, etats, JOUR)).toEqual([]);
});

it('seule_une_carte_faite_ailleurs_entre_au_releve_quand_elle_est_manquee_ici', () => {
  const avant = ['a'];
  expect(avecLaManquee(avant, ['a', 'b'], 'b')).toEqual(['a', 'b']);
  expect(avecLaManquee(avant, ['a', 'b'], 'c')).toBe(avant);
});

it('la_file_perd_les_faites_sauf_la_tete_et_celles_d_avant', () => {
  const file = ['a', 'b', 'c', 'd'].map((id) => ({ id }));
  const ids = (faites: string[], avant: string[] = []) =>
    fileSansLesFaites(file, faites, avant).map(({ id }) => id);
  expect(ids(['a', 'c'])).toEqual(['a', 'b', 'd']);
  expect(ids(['b', 'c'], ['c'])).toEqual(['a', 'c', 'd']);
  // Rien à retirer : la même liste, pour que l'écran ne se croie pas changé.
  expect(fileSansLesFaites(file, ['a', 'z'], [])).toBe(file);
});

it('le_bilan_reste_celui_de_la_serie', () => {
  const file = ['tete', 'revenue', 'suivante'].map((id) => ({ id }) as Posable);
  // Trois réponses ici : une juste, puis « revenue » et « autre » manquées ; « autre », reprise, est sortie.
  const seance: SeanceDuJour = {
    file,
    revenus: ['revenue', 'autre'],
    manques: ['revenue', 'autre'],
    faites: 4,
    justes: 2,
  };
  const suite = sansLesFaitesAilleurs(seance, ['revenue'], []);
  expect(suite).toEqual({ ...seance, file: [file[0], file[2]], revenus: ['autre'] });
  expect(bilanDuJour({ ...suite, file: [] })).toEqual({ elements: 3, premiers: 1, repris: 1 });
  expect(sansLesFaitesAilleurs(seance, ['revenue'], ['revenue'])).toBe(seance);
  // Une carte revenue qui reste dans la file garde son second passage.
  expect(sansLesFaitesAilleurs(seance, ['suivante'], []).revenus).toEqual(seance.revenus);
});

it('une_carte_est_ecoutee_si_sa_derniere_reponse_du_jour_vient_de_l_ecoute', () => {
  const a = (unite: string, mode?: string) => rep(unite, ICI, `${JOUR}T08:00:00.000Z`, mode);
  const duJour = [a('u1', 'ecoutee'), a('u2'), a('u2', 'ecoutee'), a('u3', 'ecoutee'), a('u3')];
  expect(ecoutees(duJour)).toEqual(['u1', 'u2']);
  // Ailleurs seulement : la dernière réponse décide, ici ou là-bas.
  const laBas = (unite: string) => rep(unite, LA_BAS, `${JOUR}T07:00:00.000Z`, 'ecoutee');
  expect(ecoutees([laBas('u4'), laBas('u1'), ...duJour, laBas('u2')], ICI)).toEqual(['u4', 'u2']);
  const examen = { ...a('u4', 'ecoutee'), type: 'examen' } as Evenement;
  expect([a('u1', 'ecoutee'), a('u1', 'saisie'), examen].map(estEcoutee)).toEqual([
    true,
    false,
    false,
  ]);
});
