import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { EXEMPLE, poserLeVoisin, VOISIN } from '../../../e2e/voisin/poser.js';
import type { Cours } from '../../domaine/contenu/modele.js';
import { ongletsDuCours, preparerCours } from '../../domaine/cours/prepare.js';
import { coursServiUtilisable, versCoursServi } from '../../domaine/cours/servi.js';
import { examenAvecMotsPossible, modulesDeLExamen } from '../../domaine/seances/examen.js';
import { chargerContenus } from './chargeur.js';

/*
 * Le cours voisin du parcours à deux cours (P1-D6) : il se charge à côté de l'exemple, sans erreur,
 * et n'a pas les modules que les textes de l'interface ne doivent pas supposer.
 */

let dossier: string;
let cours: Cours[];

beforeAll(() => {
  dossier = mkdtempSync(path.join(tmpdir(), 'ancrage-voisin-'));
  const charges = chargerContenus(poserLeVoisin(dossier));
  expect(charges.erreurs).toEqual([]);
  cours = charges.cours;
});

afterAll(() => rmSync(dossier, { recursive: true, force: true }));

it('le_voisin_se_charge_a_cote_de_l_exemple', () => {
  expect(cours.map(({ id, titre }) => ({ id, titre }))).toEqual(
    expect.arrayContaining([EXEMPLE, VOISIN]),
  );
  expect(cours).toHaveLength(2);
});

it('le_voisin_n_a_que_des_cartes_des_exercices_et_un_examen', () => {
  const voisin = cours.find(({ id }) => id === VOISIN.id);
  if (voisin === undefined) throw new Error('voisin introuvable');
  const servi = versCoursServi(voisin);
  expect(servi.langue).toBe('fr');
  expect(coursServiUtilisable(servi)).toBe(true);
  const prepare = preparerCours(servi);
  expect(ongletsDuCours(prepare)).toEqual([
    'heute',
    'apercu',
    'cartes',
    'quiz',
    'exercices',
    'examen',
    'progression',
  ]);
  expect(modulesDeLExamen(prepare)).toEqual(['exercices']);
  expect(examenAvecMotsPossible(prepare)).toBe(false);
});
