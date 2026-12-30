import { expect, it } from 'vitest';
import { coursAvecDeuxGroupesDeTextes } from '../../../domaine/cours/cours.fixture.js';
import { preparerCours } from '../../../domaine/cours/prepare.js';
import { TEXTES_COURS } from '../textes-cours.js';
import { etiquetteDe, libelleDuGroupe, nomDuModule } from './examen-libelles.js';

const cours = preparerCours(coursAvecDeuxGroupesDeTextes());
const t = TEXTES_COURS.de;

it('une_question_de_texte_nomme_le_groupe_de_son_texte', () => {
  const etiquettes = cours.textes.map(({ textes: [texte] }) =>
    etiquetteDe(
      { genre: 'jeton', texte, jeton: { id: 'j', forme: 'x', sens: 'y' }, options: [] },
      cours,
      t,
    ),
  );
  expect(etiquettes).toEqual(['Berichte · Bericht 1', 'Menüs · Menü 1']);
  // Au résultat, tous les textes font un groupe, au titre de l'onglet.
  expect(libelleDuGroupe('textes', cours, t)).toBe('Berichte');
});

it('un_groupe_de_textes_a_revoir_se_nomme_par_son_titre', () => {
  expect(nomDuModule('te000002', cours)).toBe('Menüs');
});
