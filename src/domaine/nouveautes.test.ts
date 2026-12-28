import { expect, it } from 'vitest';
import { type Nouveaute, nouveautesAMontrer } from './nouveautes.js';

const nouveaute = (numero: number, comptesAvant: string, notice?: string): Nouveaute => ({
  numero,
  comptesAvant,
  ecriteLe: '2026-01-01',
  ...(notice === undefined ? {} : { notice }),
  lignes: { de: [`Neu ${numero}`], fr: [`Nouveau ${numero}`] },
});

const UN = nouveaute(1, '2026-03-10', '2026-03-01');
const DEUX = nouveaute(2, '2026-04-10');
const TROIS = nouveaute(3, '2026-05-10');
const ANCIEN = '2026-01-05T08:00:00.000Z';

it('un_compte_ancien_sans_marque_voit_la_plus_recente', () => {
  expect(nouveautesAMontrer([DEUX, TROIS], ANCIEN, 0)).toEqual({ derniere: TROIS, notice: false });
});

it('une_nouveaute_vue_ne_se_montre_plus', () => {
  expect(nouveautesAMontrer([UN, DEUX], ANCIEN, 2)).toBeUndefined();
  expect(nouveautesAMontrer([UN, DEUX], ANCIEN, 1)).toEqual({ derniere: DEUX, notice: false });
});

it('un_changement_de_la_notice_manque_se_dit_avec_la_suivante', () => {
  expect(nouveautesAMontrer([UN, DEUX], ANCIEN, 0)).toEqual({ derniere: DEUX, notice: true });
  expect(nouveautesAMontrer([UN], ANCIEN, 0)).toEqual({ derniere: UN, notice: true });
});

it('un_compte_cree_le_jour_dit_ou_apres_ne_voit_rien', () => {
  expect(nouveautesAMontrer([UN], '2026-03-09T23:59:59.999Z', 0)?.derniere).toBe(UN);
  expect(nouveautesAMontrer([UN], '2026-03-10T00:00:00.000Z', 0)).toBeUndefined();
  // La notice d'une nouveauté d'avant son compte ne lui est pas dite non plus.
  expect(nouveautesAMontrer([UN, DEUX], '2026-03-20T10:00:00.000Z', 0)).toEqual({
    derniere: DEUX,
    notice: false,
  });
});

it('sans_date_de_creation_ou_sans_nouveaute_rien_ne_se_montre', () => {
  expect(nouveautesAMontrer([UN], undefined, 0)).toBeUndefined();
  expect(nouveautesAMontrer([], ANCIEN, 0)).toBeUndefined();
});
