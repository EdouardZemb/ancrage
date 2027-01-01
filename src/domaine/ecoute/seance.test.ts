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
  // Hors d'un cours de langue, aucun sens n'a la préférence : l'échéance seule décide.
  const alEnvers = new Map([
    [a.id, vue('2026-10-12')],
    [autreSens.id, vue('2026-10-20')],
  ]);
  expect(ids(cartesAEcouter(posables(), alEnvers, hasardDeterministe(1)))).toEqual([a.id]);
});

it('a_echeance_egale_le_hasard_departage', () => {
  const etats = new Map(cartes().map((p) => [p.id, vue('2026-10-17')]));
  const ordres = [1, 2, 3, 4].map((graine) =>
    ids(cartesAEcouter(posables(), etats, hasardDeterministe(graine))).join(),
  );
  expect(new Set(ordres).size).toBeGreaterThan(1);
});

it('dans_un_cours_de_langue_on_dit_la_langue_apprise', () => {
  const langue = posablesDuCours(preparerCours({ ...coursServiDeTest(), langueApprise: 'de' }));
  const unites = langue.flatMap((p) => (p.genre === 'carte' ? [p] : []));
  const inverse = unites.find((p) => p.unite.sens === 'inverse');
  const direct = unites.find((p) => p.unite.carte === inverse?.unite.carte && p !== inverse);
  const autre = unites.find((p) => p.unite.carte !== inverse?.unite.carte);
  if (!inverse || !direct || !autre) throw new Error('le cours de test a deux cartes');
  const ecoutees = (etats: [string, EtatUnite][]) =>
    ids(cartesAEcouter(langue, new Map(etats), hasardDeterministe(1)));

  // Le sens direct est le plus pressé : l'inverse passe quand même, à sa propre échéance.
  const direct10 = [direct.id, vue('2026-10-10')] as [string, EtatUnite];
  const autre15 = [autre.id, vue('2026-10-15')] as [string, EtatUnite];
  expect(ecoutees([direct10, autre15, [inverse.id, vue('2026-10-20')]])).toEqual([
    autre.id,
    inverse.id,
  ]);
  // Tant que l'inverse n'a pas été vu, le sens direct s'écoute.
  expect(ecoutees([direct10, autre15])).toEqual([direct.id, autre.id]);
});

it('ce_que_pose_la_journee_passe_d_abord_dans_son_ordre', () => {
  const uneParCarte = [...new Map(cartes().map((p) => [p.unite.carte, p])).values()].slice(0, 4);
  const [a, b, c, d] = uneParCarte;
  const etats = new Map([
    [a.id, vue('2026-10-02')],
    [b.id, vue('2026-10-10')],
    [c.id, vue('2026-10-17')],
    [d.id, vue('2026-10-01')],
  ]);
  const jamaisVue = cartes().filter((p) => !uneParCarte.includes(p))[0];
  const rangees = cartesAEcouter(posables(), etats, hasardDeterministe(1), [c, jamaisVue, b]);
  expect(ids(rangees)).toEqual([c.id, b.id, d.id, a.id]);
});
