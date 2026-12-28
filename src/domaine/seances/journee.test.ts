import { expect, it } from 'vitest';
import {
  gardeUnePart,
  journeeDuMatin,
  joursDePreparation,
  type Taille,
  tiersDe,
} from './journee.js';

/* Données factices, écrites à la main (invariant 7). Les attendus sont calculés à la main. */

/** Sans temps choisi : trente minutes quand le dû tient dans la portion, la portion de 60 sinon. */
const HABITUELLE: Taille = { ordinaire: 112, chargee: 60, garde: true };
/** Un temps choisi : la même taille, quel que soit le dû. */
const CHOISIE: Taille = { ordinaire: 45, chargee: 45, garde: true };
/** Un cours que le lot M25 ne touche pas : la portion de M20. */
const DE_M20: Taille = { ordinaire: 60, chargee: 60, garde: false };

it('journee_la_part_gardee_est_le_rythme_de_l_etape_un_tiers_au_plus', () => {
  expect(journeeDuMatin(10, 9, CHOISIE)).toEqual({ revisions: 36, gardees: 9 });
  // Quinze, le tiers de quarante-cinq, même quand l'étape en demande vingt.
  expect(journeeDuMatin(10, 20, CHOISIE)).toEqual({ revisions: 30, gardees: 15 });
  // Sans carte à l'étape, rien n'est gardé.
  expect(journeeDuMatin(10, 0, CHOISIE)).toEqual({ revisions: 45, gardees: 0 });
});

it('journee_le_tiers_s_arrondit_vers_le_haut', () => {
  expect([20, 21, 22].map(tiersDe)).toEqual([7, 7, 8]);
  expect(journeeDuMatin(0, 99, { ...CHOISIE, ordinaire: 20 }).gardees).toBe(7);
});

it('journee_sans_temps_choisi_deux_tailles_selon_ce_qui_est_du', () => {
  // Soixante dues tiennent dans la portion : la journée habituelle, et toutes les révisions.
  expect(journeeDuMatin(60, 17, HABITUELLE)).toEqual({ revisions: 95, gardees: 17 });
  // Une de plus : la portion, dont dix-sept places restent aux cartes de l'étape.
  expect(journeeDuMatin(61, 17, HABITUELLE)).toEqual({ revisions: 43, gardees: 17 });
});

it('journee_le_du_peut_tenir_dans_la_journee_mais_pas_avec_la_part', () => {
  // Une journée habituelle à peine plus grande que la portion : cinquante-cinq dues y tiennent, pas
  // avec les vingt et une cartes gardées. Quarante-trois révisions, douze attendent.
  const juste: Taille = { ordinaire: 64, chargee: 60, garde: true };
  expect(journeeDuMatin(55, 21, juste)).toEqual({ revisions: 43, gardees: 21 });
});

it('journee_d_un_cours_que_le_lot_ne_touche_pas_sans_part_gardee', () => {
  expect(journeeDuMatin(61, 17, DE_M20)).toEqual({ revisions: 60, gardees: 0 });
  expect(journeeDuMatin(10, 17, DE_M20)).toEqual({ revisions: 60, gardees: 0 });
});

it('une_part_se_garde_avec_un_planning_et_une_date_d_examen', () => {
  const lu = { planning: { etapes: [] }, depart: '2026-10-14', examen: '2026-12-01' };
  expect(gardeUnePart(lu)).toBe(true);
  expect(gardeUnePart({ ...lu, examen: undefined })).toBe(false);
  expect(gardeUnePart(undefined)).toBe(false);
});

it('jours_de_preparation_de_vingt_et_un_jours_avant_l_examen_au_jour_meme', () => {
  const lu = { planning: { etapes: [] }, depart: '2027-01-01', examen: '2027-06-23' };
  expect(joursDePreparation(lu, '2027-06-01')).toBeUndefined();
  expect(joursDePreparation(lu, '2027-06-02')).toBe(21);
  expect(joursDePreparation(lu, '2027-06-22')).toBe(1);
  expect(joursDePreparation(lu, '2027-06-23')).toBe(0);
  expect(joursDePreparation(lu, '2027-06-24')).toBeUndefined();
  expect(joursDePreparation({ ...lu, examen: undefined }, '2027-06-02')).toBeUndefined();
  expect(joursDePreparation(undefined, '2027-06-02')).toBeUndefined();
});
