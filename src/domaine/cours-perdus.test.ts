import { expect, it } from 'vitest';
import {
  coursDesGroupes,
  coursPerdusEnQuittant,
  type DroitAccorde,
  type PersonneAvecDroits,
  personnesQuiPerdent,
} from './cours-perdus.js';

const personne = (
  id: string,
  groupes: string[] = [],
  plus: Partial<PersonneAvecDroits> = {},
): PersonneAvecDroits => ({ id, proprietaire: false, groupes, ...plus });

const droit = (
  cours: string,
  type: 'personne' | 'groupe',
  id: string,
  coursTitre: string | null = cours,
): DroitAccorde => ({ id: `${cours}-${type}-${id}`, cours, coursTitre, sujet: { type, id } });

const ids = (personnes: readonly PersonneAvecDroits[]) => personnes.map(({ id }) => id);

it('un_droit_de_personne_retire_le_cours_a_elle_seule', () => {
  const sien = droit('a', 'personne', 'p1');

  expect(ids(personnesQuiPerdent(sien, [personne('p1'), personne('p2')], [sien]))).toEqual(['p1']);
});

it('un_droit_de_groupe_retire_le_cours_a_ses_membres', () => {
  const duGroupe = droit('a', 'groupe', 'g1');
  const personnes = [personne('p1', ['g1']), personne('p2', ['g2']), personne('p3', ['g2', 'g1'])];

  expect(ids(personnesQuiPerdent(duGroupe, personnes, [duGroupe]))).toEqual(['p1', 'p3']);
});

it('qui_a_le_cours_par_une_autre_voie_ne_le_perd_pas', () => {
  const duGroupe = droit('a', 'groupe', 'g1');
  const droits = [
    duGroupe,
    droit('a', 'personne', 'p1'),
    droit('a', 'groupe', 'g2'),
    // Un autre cours ne compense rien.
    droit('b', 'personne', 'p3'),
  ];
  const personnes = [personne('p1', ['g1']), personne('p2', ['g1', 'g2']), personne('p3', ['g1'])];

  expect(ids(personnesQuiPerdent(duGroupe, personnes, droits))).toEqual(['p3']);
});

it('un_groupe_ne_se_confond_pas_avec_une_personne_de_meme_identifiant', () => {
  const duGroupe = droit('a', 'groupe', 'x');
  const deLaPersonne = droit('a', 'personne', 'x');
  const personnes = [personne('x'), personne('p1', ['x'])];

  expect(ids(personnesQuiPerdent(duGroupe, personnes, [duGroupe, deLaPersonne]))).toEqual(['p1']);
  expect(ids(personnesQuiPerdent(deLaPersonne, personnes, [duGroupe, deLaPersonne]))).toEqual([
    'x',
  ]);
});

it('un_cours_suspendu_pour_les_groupes_n_est_pas_perdu_par_eux', () => {
  const duGroupe = droit('a', 'groupe', 'g1');
  const sien = droit('a', 'personne', 'p1');
  const personnes = [
    personne('p1', ['g1'], { droitsDeGroupe: [{ cours: 'a', suspendu: true }] }),
    personne('p2', ['g1'], { droitsDeGroupe: [{ cours: 'a', suspendu: true }] }),
  ];

  expect(personnesQuiPerdent(duGroupe, personnes, [duGroupe, sien])).toEqual([]);
  // Le droit suspendu du groupe ne remplace pas le sien.
  expect(ids(personnesQuiPerdent(sien, personnes, [duGroupe, sien]))).toEqual(['p1']);
});

it('un_droit_de_groupe_en_vigueur_compte', () => {
  const duGroupe = droit('a', 'groupe', 'g1');
  const membre = personne('p1', ['g1'], { droitsDeGroupe: [{ cours: 'a', suspendu: false }] });

  expect(ids(personnesQuiPerdent(duGroupe, [membre], [duGroupe]))).toEqual(['p1']);
});

it('un_cours_absent_du_serveur_n_est_perdu_par_personne', () => {
  const absent = droit('a', 'personne', 'p1', null);

  expect(personnesQuiPerdent(absent, [personne('p1')], [absent])).toEqual([]);
});

it('le_proprietaire_ne_perd_rien', () => {
  const duGroupe = droit('a', 'groupe', 'g1');
  const chef = personne('chef', ['g1'], { proprietaire: true });

  expect(personnesQuiPerdent(duGroupe, [chef], [duGroupe])).toEqual([]);
  expect(coursPerdusEnQuittant(chef, 'g1', [chef], [duGroupe])).toEqual([]);
});

it('quitter_un_groupe_retire_ses_cours_sauf_ceux_recus_autrement', () => {
  const droits = [
    droit('a', 'groupe', 'g1'),
    droit('b', 'groupe', 'g1'),
    droit('c', 'groupe', 'g1'),
    droit('d', 'groupe', 'g2'),
    droit('b', 'personne', 'p1'),
    droit('c', 'groupe', 'g2'),
  ];
  const membre = personne('p1', ['g1', 'g2']);

  expect(coursPerdusEnQuittant(membre, 'g1', [membre], droits)).toEqual(['a']);
  expect(coursPerdusEnQuittant(membre, 'g2', [membre], droits)).toEqual(['d']);
});

it('un_cours_perdu_ne_se_dit_qu_une_fois', () => {
  const membre = personne('p1', ['g1']);
  const droits = [
    droit('a', 'groupe', 'g1'),
    { ...droit('a', 'groupe', 'g1'), id: 'un-autre-droit' },
  ];

  expect(coursPerdusEnQuittant(membre, 'g1', [membre], droits)).toEqual(['a']);
});

it('quitter_un_groupe_au_cours_suspendu_ne_retire_rien', () => {
  const membre = personne('p1', ['g1']);
  // La suspension se lit sur la fiche d'un autre membre : elle tient au cours.
  const autre = personne('p2', ['g1'], { droitsDeGroupe: [{ cours: 'a', suspendu: true }] });

  expect(
    coursPerdusEnQuittant(membre, 'g1', [membre, autre], [droit('a', 'groupe', 'g1')]),
  ).toEqual([]);
});

it('les_cours_d_un_groupe_sont_ceux_qu_il_ouvre_vraiment', () => {
  const droits = [
    droit('a', 'groupe', 'g1'),
    droit('b', 'groupe', 'g1'),
    droit('c', 'groupe', 'g2'),
    droit('d', 'groupe', 'g1', null),
    // Le droit d'une personne n'est pas celui d'une personne neuve.
    droit('e', 'personne', ''),
  ];
  const membre = personne('p1', ['g1'], { droitsDeGroupe: [{ cours: 'b', suspendu: true }] });

  expect(coursDesGroupes(['g1'], [membre], droits)).toEqual(['a']);
  expect(coursDesGroupes([], [membre], droits)).toEqual([]);
});
