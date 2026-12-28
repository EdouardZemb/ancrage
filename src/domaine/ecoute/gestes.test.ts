import { expect, it } from 'vitest';
import { appuyer, ECOUTE_NEUVE, ouEnEst, retirerLeVerdict } from './gestes.js';

const REPERES = [
  { debut: 0, reponse: 7, fin: 12 },
  { debut: 12, reponse: 20, fin: 25 },
  { debut: 25, reponse: 33, fin: 40 },
];

it('ou_en_est_l_ecoute', () => {
  const cas: [number, number, boolean][] = [
    [-1, 0, false],
    [0, 0, false],
    [6.9, 0, false],
    [6.96, 0, true],
    [7, 0, true],
    [11.9, 0, true],
    [11.96, 1, false],
    [12, 1, false],
    [24, 1, true],
    [40, 2, true],
  ];
  for (const [position, rang, reponse] of cas) {
    expect(ouEnEst(REPERES, position), String(position)).toEqual({ rang, reponse });
  }
});

it('pendant_la_question_suivant_donne_la_reponse_et_precedent_la_repete', () => {
  const suivant = appuyer(REPERES, 15, 'suivant', ECOUTE_NEUVE);
  expect(suivant.vers).toBe(20);
  expect(suivant.jugee).toBeUndefined();
  const precedent = appuyer(REPERES, 15, 'precedent', ECOUTE_NEUVE);
  expect(precedent.vers).toBe(12);
  expect(precedent.jugee).toBeUndefined();
  expect(precedent.ecoute.verdicts.size).toBe(0);
});

it('apres_la_reponse_l_appui_juge_et_passe_a_la_suite', () => {
  const su = appuyer(REPERES, 21, 'suivant', ECOUTE_NEUVE);
  expect(su).toMatchObject({ vers: 25, jugee: { rang: 1, juste: true } });
  const pasSu = appuyer(REPERES, 34, 'precedent', su.ecoute);
  expect(pasSu).toMatchObject({ vers: 40, jugee: { rang: 2, juste: false } });
  expect([...pasSu.ecoute.verdicts]).toEqual([
    [1, true],
    [2, false],
  ]);
});

it('un_appui_un_peu_tard_juge_la_carte_d_avant', () => {
  const tard = appuyer(REPERES, 13.9, 'precedent', ECOUTE_NEUVE);
  expect(tard).toMatchObject({ vers: 12, jugee: { rang: 0, juste: false } });
  // Au bout de deux secondes, il est pour la carte en cours.
  expect(appuyer(REPERES, 14, 'precedent', ECOUTE_NEUVE).jugee).toBeUndefined();
});

it('un_appui_tardif_ne_juge_ni_une_carte_jugee_ni_apres_un_premier_appui', () => {
  // La carte d'avant est jugée : le second appui est pour la question qui commence.
  const juge = appuyer(REPERES, 8, 'precedent', ECOUTE_NEUVE);
  const double = appuyer(REPERES, 12.5, 'suivant', juge.ecoute);
  expect(double.jugee).toBeUndefined();
  expect(double.vers).toBe(20);
  // La question répétée recommence : l'appui qui suit est pour elle.
  const repetee = appuyer(REPERES, 15, 'precedent', ECOUTE_NEUVE);
  const ensuite = appuyer(REPERES, 12.5, 'suivant', repetee.ecoute);
  expect(ensuite.jugee).toBeUndefined();
  expect(ensuite.vers).toBe(20);
});

it('la_premiere_carte_n_a_pas_de_carte_d_avant', () => {
  const geste = appuyer(REPERES, 0.5, 'suivant', ECOUTE_NEUVE);
  expect(geste.jugee).toBeUndefined();
  expect(geste.vers).toBe(7);
});

it('une_carte_ne_se_juge_qu_une_fois', () => {
  const premier = appuyer(REPERES, 8, 'suivant', ECOUTE_NEUVE);
  const second = appuyer(REPERES, 8, 'precedent', premier.ecoute);
  expect(second.jugee).toBeUndefined();
  expect(second.vers).toBe(12);
  expect(second.ecoute.verdicts.get(0)).toBe(true);
  expect(second.ecoute.touchee).toBe(0);
  expect(premier.ecoute.touchee).toBe(0);
  expect(ECOUTE_NEUVE.verdicts.size).toBe(0);
});

it('un_verdict_retire_ramene_a_la_reponse_et_la_carte_se_juge_de_nouveau', () => {
  const premier = appuyer(REPERES, 8, 'suivant', ECOUTE_NEUVE);
  const second = appuyer(REPERES, 21, 'precedent', premier.ecoute);
  const retire = retirerLeVerdict(REPERES, 1, second.ecoute);
  expect(retire.vers).toBe(20);
  expect([...retire.ecoute.verdicts]).toEqual([[0, true]]);
  // L'écoute d'avant n'a pas bougé.
  expect(second.ecoute.verdicts.size).toBe(2);

  const rejuge = appuyer(REPERES, retire.vers, 'suivant', retire.ecoute);
  expect(rejuge).toMatchObject({ vers: 25, jugee: { rang: 1, juste: true } });
});

it('le_verdict_retire_laisse_passer_la_carte_et_un_appui_tardif_la_juge_encore', () => {
  const juge = appuyer(REPERES, 8, 'suivant', ECOUTE_NEUVE);
  const { ecoute } = retirerLeVerdict(REPERES, 0, juge.ecoute);
  expect(ecoute.touchee).toBe(0);
  // La carte suivante vient de commencer d'elle-même.
  expect(appuyer(REPERES, 12.5, 'precedent', ecoute).jugee).toEqual({ rang: 0, juste: false });
});
