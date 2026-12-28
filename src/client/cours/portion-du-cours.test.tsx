// @vitest-environment happy-dom
import { cleanup, screen } from '@testing-library/preact';
import { afterEach, expect, it } from 'vitest';
import { CHAPITRE_1, CHAPITRE_2, coursServiDeTest } from '../../domaine/cours/cours.fixture.js';
import type { CoursServi } from '../../domaine/cours/servi.js';
import type { Evenement } from '../../domaine/journal/evenement.js';
import { ajouterJours } from '../../domaine/journal/temps.js';
import { posablesDuCours } from '../../domaine/seances/heute.js';
import { contexteDeTest, rendreDansLeCours, reponseDeTest } from './contexte-cours.fixture.js';
import { usePortionDuCours } from './portion-du-cours.js';

/*
 * L'ordre de la portion du jour, là où le lot M25 joue (M25-D6) : un cours tout en FSRS qui a un
 * planning et une date d'examen. Vingt cartes solides, sues trois fois en août, sont dues depuis fin
 * septembre ; une carte fragile, sue une fois le 9 octobre, est due depuis le 11. Le 17, vingt et
 * une sont dues pour une portion de vingt : par échéance, la carte fragile en sort ; par fragilité,
 * elle y entre, et la dernière des solides en sort. Données factices, écrites à la main
 * (invariant 7).
 */

afterEach(cleanup);

/** Une seule étape suffit : le lot joue dès que le cours a un planning et une date d'examen. */
const ETAPE = { titre: 'Woche 1', seance: '2026-10-14', genre: 'cours', modules: [CHAPITRE_1] };
const PLANNING = { etapes: [ETAPE] };
const FSRS = { algorithme: 'fsrs', retention: 0.9 } as const;
const EXAMEN = '2026-11-20';

function Sonde() {
  const { portion } = usePortionDuCours();
  return <output>{portion === undefined ? 'aucune' : [...portion].join(' ')}</output>;
}

/** Les identifiants de la portion que rend le hook, dans leur ordre ; `courte`, une petite journée. */
function rendue(cours: CoursServi, evenements: Evenement[], courte = false): string[] {
  const memoire = new Map<string, unknown>(courte ? [['heute/courte', '2026-10-17']] : []);
  rendreDansLeCours(<Sonde />, contexteDeTest({ cours, evenements, memoire }));
  const portion = (screen.getByRole('status').textContent ?? '').split(' ');
  cleanup();
  return portion;
}

/** La portion du jour d'un cours aux `champs` donnés, et les unités du jeu d'essai. */
function portionDe(champs: Record<string, unknown>, courte = false) {
  const cours = { ...coursServiDeTest(), ...champs } as CoursServi;
  const posables = posablesDuCours(contexteDeTest({ cours }).cours);
  const ids = posables.slice(0, 21).map(({ id }) => id);
  const [fragile, derniereSolide] = [ids[20], ids[19]];
  let rang = 0;
  // Dix unités par jour : l'habitude donne la plus petite portion, vingt.
  const evenements = ids.slice(0, 20).flatMap((id, i) => {
    const fin = i < 10 ? '2026-08-14' : '2026-08-15';
    return [-13, -11, 0].map((jours) => reponseDeTest(++rang, id, true, ajouterJours(fin, jours)));
  });
  evenements.push(reponseDeTest(++rang, fragile, true, '2026-10-09'));
  return { portion: rendue(cours, evenements, courte), fragile, derniereSolide };
}

it('la_portion_prend_les_plus_fragiles_dans_un_cours_en_fsrs_a_planning_et_examen', () => {
  const champs = { memoire: { ...FSRS, examen: EXAMEN }, planning: PLANNING };
  const { portion, fragile, derniereSolide } = portionDe(champs);
  expect(portion).toHaveLength(20);
  expect(portion[0]).toBe(fragile);
  expect(portion).not.toContain(derniereSolide);
});

it('la_portion_garde_l_ordre_des_echeances_ailleurs', () => {
  const parEcheance = (champs: Record<string, unknown>, courte = false) => {
    const { portion, fragile, derniereSolide } = portionDe(champs, courte);
    expect(portion).toHaveLength(20);
    expect(portion).not.toContain(fragile);
    expect(portion).toContain(derniereSolide);
  };
  // Sans planning, puis sans date d'examen : le lot M25 n'y joue pas (M25-D2).
  parEcheance({ memoire: { ...FSRS, examen: EXAMEN } });
  parEcheance({ memoire: FSRS, planning: PLANNING });
  // Un cours `par-chapitre`, chapitres en FSRS compris.
  const chapitres = [CHAPITRE_1, CHAPITRE_2];
  const parChapitre = { algorithme: 'par-chapitre', retention: 0.9, examen: EXAMEN, chapitres };
  parEcheance({ memoire: parChapitre, planning: PLANNING });
  // La petite journée n'y change pas non plus.
  parEcheance({ memoire: { ...FSRS, examen: EXAMEN } }, true);
});

it('la_petite_journee_est_dans_la_portion_les_plus_anciennes_echeances_d_abord', () => {
  // Vingt solides le même jour : l'habitude donne une portion de 25, les dix fragiles puis quinze
  // solides. La petite journée en prend vingt, dans l'ordre de M22-D6 : les quinze solides, plus
  // anciennes, puis cinq fragiles. Qui la finit puis continue ne retrouve que le reste.
  const champs = { memoire: { ...FSRS, examen: EXAMEN }, planning: PLANNING };
  const cours = { ...coursServiDeTest(), ...champs } as CoursServi;
  const ids = posablesDuCours(contexteDeTest({ cours }).cours).map(({ id }) => id);
  const [solides, fragiles] = [ids.slice(0, 20), ids.slice(20, 30)];
  let rang = 0;
  const evenements = [
    ...solides.flatMap((id) =>
      ['2026-08-01', '2026-08-03', '2026-08-14'].map((j) => reponseDeTest(++rang, id, true, j)),
    ),
    ...fragiles.map((id) => reponseDeTest(++rang, id, true, '2026-10-09')),
  ];
  const entiere = rendue(cours, evenements);
  expect(entiere).toEqual([...fragiles, ...solides.slice(0, 15)]);
  const petite = rendue(cours, evenements, true);
  expect(petite).toEqual([...solides.slice(0, 15), ...fragiles.slice(0, 5)]);
  // Une portion d'une séance est déjà la petite journée.
  const reduite = portionDe(champs, true);
  expect(new Set(reduite.portion)).toEqual(new Set(portionDe(champs).portion));
  // Quand tout tient dans une journée ordinaire, la petite garde vingt des dues, comme avant.
  const vingtTrois = evenements.filter(({ unite }) => !fragiles.slice(3).includes(unite));
  expect(rendue(cours, vingtTrois)).toEqual(['aucune']);
  expect(rendue(cours, vingtTrois, true)).toEqual(solides);
});
