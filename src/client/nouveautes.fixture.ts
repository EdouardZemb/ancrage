import type { Nouveaute } from '../domaine/nouveautes.js';

/**
 * Une liste inventée, à la place de la vraie, qui change à chaque version : une nouveauté qui cite
 * un onglet d'un cours et le lien du compte (U2-D26). Seul un compte daté d'avant elle la voit.
 */
export const NOUVEAUTES_QUI_CITENT: readonly Nouveaute[] = [
  {
    numero: 1,
    comptesAvant: '2027-01-11',
    ecriteLe: '2026-12-24',
    lignes: { de: ['In «Heute» steht «Konto».'], fr: ['Dans « Aujourd’hui », « Compte ».'] },
  },
];
