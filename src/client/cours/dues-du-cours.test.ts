import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { coursServiDeTest } from '../../domaine/cours/cours.fixture.js';
import { preparerCours } from '../../domaine/cours/prepare.js';
import type { CoursServi } from '../../domaine/cours/servi.js';
import { absenceDeTest, annulationDeTest } from '../../domaine/evenements.fixture.js';
import type { Evenement } from '../../domaine/journal/evenement.js';
import { fermerLesBasesDeTest, ouvrirBaseDeTest } from '../stockage/base-locale.fixture.js';
import type { BaseLocale } from '../stockage/base-locale.js';
import { enregistrerCours } from '../stockage/cours-local.js';
import { ALICE } from '../stockage/evenements.fixture.js';
import {
  ajouterEvenement,
  confirmerLEnvoi,
  recevoirEvenements,
} from '../stockage/journal-local.js';
import { contexteDeTest, reponseDeTest } from './contexte-cours.fixture.js';
import { duesDuCours, etatSurLAppareil } from './dues-du-cours.js';

const servi = coursServiDeTest();
const JOUR = '2026-10-17';

describe('duesDuCours', () => {
  it('compte_les_dues_de_tous_les_genres_pas_les_neuves', () => {
    const cours = preparerCours(servi);
    expect(duesDuCours(cours, [], JOUR)).toBe(0);
    const evenements = [
      reponseDeTest(1, 'w0000001', false, '2026-10-10'),
      reponseDeTest(2, 'fb000007', false, '2026-10-10'),
      reponseDeTest(3, 'e1000001', false, '2026-10-10'),
      // Une unité que le cours n'a plus ne compte pas.
      reponseDeTest(4, 'zz000000', false, '2026-10-10'),
    ];
    expect(duesDuCours(cours, evenements, JOUR)).toBe(3);
    // La veille de la première réponse, rien n'était dû.
    expect(duesDuCours(cours, evenements, '2026-10-09')).toBe(0);
  });

  it('un_rebelle_deja_repondu_aujourd_hui_ne_compte_pas', () => {
    // Une réussite, puis une faute par jour, assez pour être rebelle, dont une aujourd'hui : dû, mais « Heute » ne le pose plus.
    const fautes: Evenement[] = Array.from({ length: 12 }, (_, i) =>
      reponseDeTest(i, 'w0000001', i === 0, `2026-10-${String(i + 5).padStart(2, '0')}`),
    );
    const evenements = [...fautes, reponseDeTest(50, 'w0000001', false, JOUR)];
    const contexte = contexteDeTest({ cours: servi, evenements });
    expect(contexte.ecartes.has('w0000001')).toBe(true);
    expect(duesDuCours(preparerCours(servi), evenements, JOUR)).toBe(0);
    expect(duesDuCours(preparerCours(servi), fautes, JOUR)).toBe(1);
  });
});

describe('etatSurLAppareil', () => {
  let base: BaseLocale;
  beforeEach(async () => {
    base = await ouvrirBaseDeTest();
  });
  afterEach(fermerLesBasesDeTest);
  const etat = () => etatSurLAppareil(base, ALICE, servi.id, JOUR);

  it('absent_sans_copie_lisible', async () => {
    expect(await etat()).toEqual({ etat: 'absent' });
    await enregistrerCours(base, ALICE, { id: servi.id } as CoursServi);
    expect(await etat()).toEqual({ etat: 'absent' });
  });

  it('pas_commence_seulement_apres_une_lecture_du_serveur', async () => {
    await enregistrerCours(base, ALICE, servi);
    expect(await etat()).toEqual({ etat: 'non_synchronise' });
    await recevoirEvenements(base, ALICE, servi.id, [], 0);
    expect(await etat()).toEqual({ etat: 'pas_commence' });
  });

  it('un_curseur_cree_par_un_envoi_ne_prouve_pas_que_rien_n_est_commence', async () => {
    // Le journal local a été vidé, pas la file (décision 12 du lot 1d) ; elle part, sans lecture.
    await enregistrerCours(base, ALICE, servi);
    const reponse = reponseDeTest(1, 'w0000001', false, '2026-10-10');
    await ajouterEvenement(base, ALICE, reponse);
    await base.clear('evenements');
    await confirmerLEnvoi(base, ALICE, [reponse.id]);
    expect(await etat()).toEqual({ etat: 'non_synchronise' });
  });

  it('une_absence_annoncee_ne_dit_pas_le_cours_commence', async () => {
    await enregistrerCours(base, ALICE, servi);
    const absence = absenceDeTest(servi.id, 1, '2026-10-10T08:00:00.000+02:00');
    await recevoirEvenements(base, ALICE, servi.id, [absence], 1);
    expect(await etat()).toEqual({ etat: 'pas_commence' });
  });

  it('un_cours_dont_la_seule_reponse_est_annulee_n_est_pas_commence', async () => {
    await enregistrerCours(base, ALICE, servi);
    const reponse = reponseDeTest(1, 'w0000001', false, '2026-10-10');
    const annulation = annulationDeTest(2, reponse, '2026-10-10T08:01:00.000+02:00');
    await recevoirEvenements(base, ALICE, servi.id, [reponse, annulation], 2);
    expect(await etat()).toEqual({ etat: 'pas_commence' });
  });

  it('dues_d_apres_le_journal_local', async () => {
    await enregistrerCours(base, ALICE, servi);
    await ajouterEvenement(base, ALICE, reponseDeTest(1, 'w0000001', false, '2026-10-10'));
    expect(await etat()).toEqual({ etat: 'dues', n: 1 });
  });
});
