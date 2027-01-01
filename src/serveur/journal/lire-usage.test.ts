import { expect, it } from 'vitest';
import { annulationDeTest } from '../../domaine/evenements.fixture.js';
import type { Evenement, EvenementDuJournal } from '../../domaine/journal/evenement.js';
import { estUneRevision } from '../../domaine/utilisation.js';
import type { Base } from '../base/base.js';
import type { Depot } from '../comptes/depot.js';
import { installerEnvironnement } from '../environnement.fixture.js';
import { creerDepotJournal } from './depot-journal.js';
import { examenDeTest, reponseDeTest } from './evenements.fixture.js';
import { lireUsage, personnesQuiOntRepondu } from './lire-usage.js';

/*
 * Ce que l'administration compte quand des réponses sont annulées (ADR-0021). Le reste de la requête
 * est gardé par `routes-utilisation.test.ts`, qui la lit par la route.
 */

const COURS = 'cm5r8t23';
const AUTRE_COURS = 'q3m8vx2k';
const PLUS_TARD = '2026-10-17T08:16:30.250+02:00';

let base: Base;
let depot: Depot;
installerEnvironnement((environnement) => {
  ({ base, depot } = environnement);
});

function personneAvec(...evenements: EvenementDuJournal[]): string {
  const { id } = depot.creerPersonne({ nomAffiche: 'Lernende Test', langue: 'de' });
  creerDepotJournal(base).ajouter(id, evenements, '2026-10-17T08:17:00.000Z');
  return id;
}

const annuler = (reponse: Evenement, n = 90) => annulationDeTest(n, reponse, PLUS_TARD);

it('une_reponse_annulee_ne_compte_plus_ni_son_annulation', () => {
  const fausse = reponseDeTest(COURS, 1, false);
  const personne = personneAvec(fausse, reponseDeTest(COURS, 2), annuler(fausse));

  expect(lireUsage(base, COURS)).toMatchObject([
    { personne, type: 'reponse', nombre: 1, justes: 1 },
  ]);
  expect([...personnesQuiOntRepondu(base)]).toEqual([personne]);
});

it('une_annulation_arrivee_avant_sa_reponse_ou_deux_fois_vaut_autant', () => {
  const reponse = reponseDeTest(COURS, 1);
  personneAvec(annuler(reponse, 90), reponse, annuler(reponse, 91));

  expect(lireUsage(base, COURS)).toEqual([]);
  // Sa seule réponse est annulée : elle n'a pas répondu.
  expect(personnesQuiOntRepondu(base).size).toBe(0);
});

it('une_annulation_ne_touche_ni_une_autre_personne_ni_un_autre_cours_ni_un_examen', () => {
  const reponse = reponseDeTest(COURS, 1);
  const examen = examenDeTest(COURS, 2);
  const ailleurs = reponseDeTest(AUTRE_COURS, 3);
  const [a, b] = [
    personneAvec(reponse, examen, ailleurs, annuler(examen, 91), {
      ...annuler(ailleurs, 92),
      cours: COURS,
    }),
    personneAvec(annuler(reponse), annuler(reponseDeTest(COURS, 4), 93)),
  ];

  const lues = lireUsage(base, COURS).map(({ personne, type, nombre }) => [personne, type, nombre]);
  expect(lues.sort()).toEqual([
    [a, 'examen', 1],
    [a, 'reponse', 1],
  ]);
  expect(lireUsage(base, AUTRE_COURS)).toMatchObject([{ personne: a, nombre: 1 }]);
  expect(personnesQuiOntRepondu(base).has(b)).toBe(false);
});

it('la_premiere_reponse_du_jour_dit_si_elle_est_juste', () => {
  const a = (n: number, juste: boolean, heure: string) => ({
    ...reponseDeTest(COURS, n, juste),
    unite: 'abcd1234',
    repondu_a: `2026-10-17T${heure}:00.000+02:00`,
  });
  // Arrivées dans le désordre : c'est l'heure de la réponse qui compte, pas son rang.
  personneAvec(a(1, true, '09:00'), a(2, false, '08:00'), a(3, true, '10:00'));
  expect(lireUsage(base, COURS)).toMatchObject([
    { nombre: 3, justes: 2, premiere: '2026-10-17T08:00:00.000+02:00', premiereJuste: 0 },
  ]);
  personneAvec(a(4, true, '07:00'), a(5, false, '08:00'));
  expect(
    lireUsage(base, COURS)
      .map(({ premiereJuste }) => premiereJuste)
      .sort(),
  ).toEqual([0, 1]);
});

it('chaque_reponse_annulee_se_trouve_par_son_index', () => {
  // Chercher l'`id` de chaque réponse parmi les annulations relirait toute la table pour chacune.
  const preparer = base.sqlite.prepare.bind(base.sqlite);
  const requetes: string[] = [];
  base.sqlite.prepare = ((sql: string) => {
    requetes.push(sql);
    return preparer(sql);
  }) as typeof base.sqlite.prepare;
  lireUsage(base, COURS);
  personnesQuiOntRepondu(base);
  base.sqlite.prepare = preparer;

  expect(requetes).toHaveLength(2);
  for (const sql of requetes) {
    const parametres = sql.includes('?') ? [COURS] : [];
    const plan = preparer(`explain query plan ${sql}`).all(...parametres) as { detail: string }[];
    expect(plan.map(({ detail }) => detail)).toContainEqual(
      expect.stringMatching(
        /^SEARCH reponse USING INDEX evenement_personne_id \(personne=\? AND id=\?\)/,
      ),
    );
  }
});

it('une_serie_de_notes_tirees_se_range_et_compte_comme_une_revision_de_sa_carte', () => {
  // Le serveur accepte la vitesse (ADR-0026) ; l'usage ne compte pas les choix à part.
  const serie = {
    ...reponseDeTest(COURS, 1, false),
    resultat: { juste: false, mode: 'choix', vitesse: 12 },
  } as Evenement;
  const personne = personneAvec(serie, reponseDeTest(COURS, 2));
  const lignes = lireUsage(base, COURS);
  expect(lignes).toHaveLength(2);
  expect(lignes.every(estUneRevision)).toBe(true);
  expect(lignes.find(({ mode }) => mode === 'choix')).toMatchObject({
    personne,
    type: 'reponse',
    nombre: 1,
    justes: 0,
    niveau: null,
  });
});
