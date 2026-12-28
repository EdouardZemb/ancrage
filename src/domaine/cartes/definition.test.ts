import { expect, it } from 'vitest';
import type { DefinitionEnPoints } from '../contenu/modele.js';
import { jugerLaDefinition, pointsDeLaDefinition } from './definition.js';

const EMULSION: DefinitionEnPoints = {
  indispensables: ['zwei Flüssigkeiten', 'feine Tropfen'],
  enPlus: ['Eigelb hält sie'],
  aNePasDire: [
    { texte: 'eine löst sich auf', pourquoi: 'Das ist eine Lösung.' },
    { texte: 'fest' },
  ],
};

it('les_points_se_suivent_par_sorte_et_gardent_leur_raison', () => {
  expect(pointsDeLaDefinition(EMULSION)).toEqual([
    { sorte: 'indispensable', texte: 'zwei Flüssigkeiten' },
    { sorte: 'indispensable', texte: 'feine Tropfen' },
    { sorte: 'en_plus', texte: 'Eigelb hält sie' },
    { sorte: 'a_ne_pas_dire', texte: 'eine löst sich auf', pourquoi: 'Das ist eine Lösung.' },
    { sorte: 'a_ne_pas_dire', texte: 'fest' },
  ]);
  expect(pointsDeLaDefinition({ indispensables: ['a', 'b'] })).toHaveLength(2);
});

it('la_carte_est_sue_quand_tout_l_indispensable_y_est_et_rien_de_faux', () => {
  const juger = (...coches: number[]) => jugerLaDefinition(EMULSION, coches);
  expect(juger()).toEqual({ su: false, manquants: 2, faux: false });
  expect(juger(1)).toEqual({ su: false, manquants: 1, faux: false });
  expect(juger(1, 0)).toEqual({ su: true, manquants: 0, faux: false });
  // Un point en plus n'y change rien, ni seul, ni avec les autres.
  expect(juger(2)).toEqual({ su: false, manquants: 2, faux: false });
  expect(juger(0, 1, 2)).toEqual({ su: true, manquants: 0, faux: false });
  // Un seul point à ne pas dire suffit, le premier comme le dernier.
  expect(juger(0, 1, 3)).toEqual({ su: false, manquants: 0, faux: true });
  expect(juger(0, 1, 2, 4)).toEqual({ su: false, manquants: 0, faux: true });
  expect(juger(0, 4)).toEqual({ su: false, manquants: 1, faux: true });
});
