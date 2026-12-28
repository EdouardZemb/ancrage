import { expect, it } from 'vitest';
import type { EtapeDePlanning, Planning } from '../contenu/modele.js';
import { cocheDeTest, examenRemisDeTest, reponseDeTest } from '../evenements.fixture.js';
import type { Evenement } from '../journal/evenement.js';
import { objectifsAtteints, paliersDuProgramme, paliersValides } from './paliers.js';
import type { EtapeDuSemestre } from './semestre.js';

/* Données factices, écrites à la main (invariant 7). */

const COURS = 'cccccccc';
const JOUR = '2030-03-10';
const objectif = (id: string) => ({ id, texte: `Ich kann ${id}.` });

function etape(titre: string, palier: string, objectifs?: string[]): EtapeDePlanning {
  return {
    titre,
    genre: 'cours',
    modules: [],
    palier,
    ...(objectifs === undefined ? {} : { objectifs: objectifs.map(objectif) }),
  };
}

const EXAMEN = { taille: 20, barre: 0.6 };
const PLANNING: Planning = {
  etapes: [
    etape('Woche 1', 'palier01', ['objekt01', 'objekt02']),
    etape('Woche 2', 'palier01', ['objekt03']),
    etape('Woche 3', 'palier02'),
    etape('Woche 4', 'palier03'),
  ],
  paliers: [
    { id: 'palier01', titre: 'A', but: 'a', examen: EXAMEN },
    { id: 'palier02', titre: 'B', but: 'b' },
    { id: 'palier03', titre: 'C', but: 'c', examen: { taille: 10, barre: 0.8 } },
  ],
};

/** Les étapes du semestre, ouvertes aux jours donnés ; la première nommée `enCours` l'est. */
function semestre(enCours?: string, jours = ['2030-03-01', JOUR, '2030-03-11', '2030-03-20']) {
  return PLANNING.etapes.map(
    (celle, i): EtapeDuSemestre => ({
      etape: celle,
      ouverture: jours[i] ?? '',
      // « Sûre » avant même de s'ouvrir : ce que la personne a appris en avance.
      etat: 'sure',
      enCours: celle.titre === enCours,
      total: 1,
      boites: [1],
      sures: 1,
      retard: 0,
      avantLArrivee: false,
    }),
  );
}

function examen(n: number, points: number, palier?: string): Evenement {
  const remis = examenRemisDeTest(COURS, n, '2030-03-05T08:00:00.000+01:00');
  if (remis.type !== 'examen') throw new Error('attendu un examen');
  return {
    ...remis,
    resultat: {
      ...remis.resultat,
      points,
      questions: 20,
      ...(palier === undefined ? {} : { palier }),
    },
  };
}

it('la_derniere_coche_d_un_objectif_vaut', () => {
  const coche = (n: number, unite: string, atteint: boolean) =>
    cocheDeTest(COURS, n, unite, '2030-03-05T08:00:00.000+01:00', atteint);
  expect(objectifsAtteints([])).toEqual(new Set());
  expect(
    objectifsAtteints([
      coche(1, 'objekt01', true),
      coche(2, 'objekt02', true),
      coche(3, 'objekt01', false),
      coche(4, 'objekt03', false),
      coche(5, 'objekt03', true),
    ]),
  ).toEqual(new Set(['objekt02', 'objekt03']));
});

it('un_palier_est_valide_des_qu_un_passage_atteint_sa_barre', () => {
  const valides = (...evenements: Evenement[]) => [...paliersValides(PLANNING, evenements)];
  expect(valides()).toEqual([]);
  expect(valides(examen(1, 11, 'palier01'))).toEqual([]);
  expect(valides(examen(1, 12, 'palier01'))).toEqual(['palier01']);
  // Un passage moins bon, avant ou après, ne retire rien.
  expect(valides(examen(1, 3, 'palier01'), examen(2, 15, 'palier01'))).toEqual(['palier01']);
  expect(valides(examen(1, 15, 'palier01'), examen(2, 3, 'palier01'))).toEqual(['palier01']);
  // Chacun sa barre.
  expect(valides(examen(1, 15, 'palier03'))).toEqual([]);
  expect(valides(examen(1, 16, 'palier03'))).toEqual(['palier03']);
});

it('ni_un_examen_libre_ni_un_palier_sans_examen_ou_inconnu_ne_valident', () => {
  const reponse = reponseDeTest(4, 'x', true, '2030-03-05T08:00:00.000+01:00');
  const parfaits = [examen(1, 20), examen(2, 20, 'palier02'), examen(3, 20, 'inconnu1'), reponse];
  expect(paliersValides(PLANNING, parfaits)).toEqual(new Set());
  expect(paliersValides({ etapes: PLANNING.etapes }, [examen(1, 20, 'palier01')])).toEqual(
    new Set(),
  );
});

it('chaque_palier_a_ses_etapes_leur_rang_et_son_avancement', () => {
  const atteints = new Set(['objekt02', 'objekt03', 'ailleurs']);
  const paliers = paliersDuProgramme(PLANNING, semestre('Woche 2'), atteints, new Set(), JOUR);
  expect(paliers.map(({ palier }) => palier)).toEqual(PLANNING.paliers);
  expect(
    paliers.map(({ etapes }) => etapes.map(({ etape, rang }) => [rang, etape.etape.titre])),
  ).toEqual([
    [
      [1, 'Woche 1'],
      [2, 'Woche 2'],
    ],
    [[3, 'Woche 3']],
    [[4, 'Woche 4']],
  ]);
  expect(paliers.map(({ ouvertes, objectifs, atteints: n }) => [ouvertes, objectifs, n])).toEqual([
    [2, 3, 2],
    [0, 0, 0],
    [0, 0, 0],
  ]);
});

it('le_palier_courant_est_celui_de_l_etape_en_cours_sinon_du_premier_examen_a_valider', () => {
  const courant = (enCours: string | undefined, valides: string[]) =>
    paliersDuProgramme(PLANNING, semestre(enCours), new Set(), new Set(valides), JOUR)
      .filter((palier) => palier.courant)
      .map(({ palier }) => palier.id);
  expect(courant('Woche 3', [])).toEqual(['palier02']);
  expect(courant(undefined, [])).toEqual(['palier01']);
  // Un palier sans examen n'est jamais à valider.
  expect(courant(undefined, ['palier01'])).toEqual(['palier03']);
  expect(courant(undefined, ['palier01', 'palier03'])).toEqual(['palier03']);
});

it('un_planning_sans_paliers_n_en_a_aucun', () => {
  expect(
    paliersDuProgramme(
      { etapes: PLANNING.etapes },
      semestre('Woche 1'),
      new Set(),
      new Set(),
      JOUR,
    ),
  ).toEqual([]);
});
