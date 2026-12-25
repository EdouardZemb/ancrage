import { expect, it } from 'vitest';
import { coursServiDeTest } from '../cours/cours.fixture.js';
import { preparerCours } from '../cours/prepare.js';
import { hasardDeterministe } from '../hasard.js';
import type { EtatUnite } from '../progression/etat.js';
import { type Posable, posablesDuCours } from '../seances/heute.js';
import { cartesAEcouter, DUREES, estAEcouter } from './seance.js';

const posables = () => posablesDuCours(preparerCours(coursServiDeTest()));
const cartes = () => posables().flatMap((p) => (p.genre === 'carte' ? [p] : []));
const vue = (echeance: string | null, boite = 1): EtatUnite => ({
  boite,
  echeance,
  justes: 1,
  fausses: 0,
});
const ids = (liste: readonly Posable[]) => liste.map(({ id }) => id);

it('les_durees_sont_celles_du_lot', () => {
  expect(DUREES).toEqual([5, 10, 20]);
});

it('seules_les_cartes_deja_vues_s_ecoutent', () => {
  const [a, b] = cartes();
  const mot = posables().find((p) => p.genre === 'mot') as Posable;
  const etats = new Map([
    [a.id, vue('2026-10-17')],
    [b.id, vue(null, 0)],
    [mot.id, vue('2026-10-17')],
  ]);
  expect([a, b, mot].map((p) => estAEcouter(p, etats))).toEqual([true, false, false]);
  expect(ids(cartesAEcouter(posables(), etats, hasardDeterministe(1)))).toEqual([a.id]);
});

it('l_echeance_la_plus_ancienne_vient_d_abord', () => {
  const uneParCarte = [...new Map(cartes().map((p) => [p.unite.carte, p])).values()].slice(0, 3);
  const [a, b, c] = uneParCarte;
  const etats = new Map([
    [a.id, vue('2026-11-02')],
    [b.id, vue('2026-10-10')],
    [c.id, vue('2026-10-17')],
  ]);
  const rangees = cartesAEcouter(posables(), etats, hasardDeterministe(1));
  expect(ids(rangees)).toEqual([b.id, c.id, a.id]);
});

it('une_carte_ne_passe_que_dans_un_sens_le_plus_presse', () => {
  const [a] = cartes();
  const autreSens = cartes().find((p) => p.unite.carte === a.unite.carte && p.id !== a.id);
  if (autreSens === undefined) throw new Error('la carte a deux sens');
  const etats = new Map([
    [a.id, vue('2026-10-20')],
    [autreSens.id, vue('2026-10-12')],
  ]);
  expect(ids(cartesAEcouter(posables(), etats, hasardDeterministe(1)))).toEqual([autreSens.id]);
});

it('a_echeance_egale_le_hasard_departage', () => {
  const etats = new Map(cartes().map((p) => [p.id, vue('2026-10-17')]));
  const ordres = [1, 2, 3, 4].map((graine) =>
    ids(cartesAEcouter(posables(), etats, hasardDeterministe(graine))).join(),
  );
  expect(new Set(ordres).size).toBeGreaterThan(1);
});
