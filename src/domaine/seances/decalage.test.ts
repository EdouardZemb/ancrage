import { expect, it } from 'vitest';
import type { EtapeDePlanning, ExamenDePalier, Planning } from '../contenu/modele.js';
import { decalageDeTest, reponseDeTest } from '../evenements.fixture.js';
import type { Decalage } from '../journal/evenement.js';
import { decalagesDuJournal, effetDuDecalage, planningDecale } from './decalage.js';
import { departDuPlanning, ouvertureDe } from './planning.js';

/* Données factices, écrites à la main (invariant 7). */

const COURS = 'cccccccc';
const EXAMEN = { taille: 20, barre: 0.6 };

function etape(titre: string, quand: Partial<EtapeDePlanning>, palier = 'palier01') {
  return { titre, genre: 'cours', modules: [], palier, ...quand } satisfies EtapeDePlanning;
}

const palier = (id: string, examen?: ExamenDePalier) => ({ id, titre: id, but: 'b', examen });

const DATEES: Planning = {
  decalage: true,
  etapes: [
    etape('A', { seance: '2030-03-04' }),
    etape('B', { seance: '2030-03-11' }),
    etape('C', { seance: '2030-03-18' }, 'palier02'),
  ],
  paliers: [
    palier('palier01', { ...EXAMEN, date: '2030-03-15' }),
    palier('palier02', { ...EXAMEN, date: '2030-03-20' }),
    palier('palier03'),
  ],
};

const SEMAINES: Planning = {
  decalage: true,
  etapes: [
    etape('A', { semaine: 1 }),
    etape('B', { semaine: 2 }),
    etape('C', { semaine: 3 }, 'palier02'),
  ],
  paliers: [
    palier('palier01', { ...EXAMEN, semaine: 2 }),
    palier('palier02', { ...EXAMEN, semaine: 4 }),
  ],
};

const DEPART = '2030-03-01';
const le = (depuis: string, semaines = 1): Decalage => ({ depuis, semaines });
const jours = ({ etapes }: Planning) => etapes.map(({ seance, semaine }) => seance ?? semaine);
const examens = ({ paliers = [] }: Planning) =>
  paliers.map(({ examen }) => examen?.date ?? examen?.semaine);

it('ce_qui_vient_apres_le_geste_recule_et_ce_qui_est_ouvert_reste', () => {
  const decale = planningDecale(DATEES, DEPART, [le('2030-03-11', 2)]);
  expect(jours(decale)).toEqual(['2030-03-04', '2030-03-11', '2030-04-01']);
  expect(examens(decale)).toEqual(['2030-03-29', '2030-04-03', undefined]);
  // Le reste du planning ne change pas.
  expect(decale.etapes.map(({ titre, palier: p }) => [titre, p])).toEqual([
    ['A', 'palier01'],
    ['B', 'palier01'],
    ['C', 'palier02'],
  ]);
  expect(decale.paliers?.[0]).toMatchObject({ titre: 'palier01', examen: EXAMEN });
  expect(decale.decalage).toBe(true);
});

it('un_planning_en_semaines_recule_en_semaines', () => {
  const decale = planningDecale(SEMAINES, DEPART, [le('2030-03-08', 3)]);
  expect(jours(decale)).toEqual([1, 2, 6]);
  expect(examens(decale)).toEqual([2, 7]);
});

it('chaque_decalage_part_des_dates_que_les_autres_ont_laissees', () => {
  // Au second geste, B est ouverte d'après le manifeste, mais pas d'après le premier.
  const decale = planningDecale(DATEES, DEPART, [le('2030-03-10', 1), le('2030-03-12', 1)]);
  expect(jours(decale)).toEqual(['2030-03-04', '2030-03-25', '2030-04-01']);
});

it('ce_qui_n_a_ni_date_ni_semaine_n_en_recoit_pas', () => {
  const [une] = planningDecale(SEMAINES, DEPART, [le('2030-03-08')]).etapes;
  expect(une.seance).toBeUndefined();
  const [autre] = planningDecale(DATEES, DEPART, [le('2030-03-12')]).etapes;
  expect(autre.semaine).toBeUndefined();
});

it('sans_la_cle_ou_sans_decalage_le_planning_est_le_meme', () => {
  const sans: Planning = { ...DATEES, decalage: undefined };
  expect(planningDecale(sans, DEPART, [le('2030-03-01')])).toBe(sans);
  const faux: Planning = { ...DATEES, decalage: false };
  expect(planningDecale(faux, DEPART, [le('2030-03-01')])).toBe(faux);
  expect(planningDecale(DATEES, DEPART, [])).toBe(DATEES);
});

it('un_programme_sans_palier_se_decale', () => {
  const plat: Planning = { decalage: true, etapes: DATEES.etapes };
  expect(jours(planningDecale(plat, DEPART, [le('2030-03-12')]))[2]).toBe('2030-03-25');
});

it('decale_avant_la_premiere_reponse_le_programme_suit_le_depart', () => {
  // Posé le 1er mars, sans réponse : le départ est ce jour-là, et la première étape est ouverte.
  const decalages = [le('2030-03-01')];
  const auJour = (reponses: Parameters<typeof departDuPlanning>[0], aujourdhui: string) => {
    const depart = departDuPlanning(reponses, aujourdhui);
    const { etapes } = planningDecale(SEMAINES, depart, decalages);
    return etapes.map((une) => ouvertureDe(une, depart));
  };
  expect(auJour([], '2030-03-01')).toEqual(['2030-03-01', '2030-03-15', '2030-03-22']);
  // Le départ avance tant que rien n'est répondu : la première étape ne se referme pas.
  const reponse = reponseDeTest(1, 'c1000001', true, '2030-03-03T09:00:00.000+01:00');
  expect(auJour([], '2030-03-03')).toEqual(['2030-03-03', '2030-03-17', '2030-03-24']);
  expect(auJour([reponse], '2030-03-09')).toEqual(['2030-03-03', '2030-03-17', '2030-03-24']);
  // La réponse annulée ne compte plus : le départ est de nouveau le jour même.
  expect(auJour([], '2030-03-09')).toEqual(['2030-03-09', '2030-03-23', '2030-03-30']);
});

it('un_programme_date_decale_avant_la_premiere_reponse_le_reste_les_jours_suivants', () => {
  // Posé la veille de la première étape ; deux jours plus tard, toujours rien : le départ a avancé.
  const decalages = [le('2030-03-03', 1)];
  for (const depart of ['2030-03-03', '2030-03-05', '2030-03-20']) {
    expect(jours(planningDecale(DATEES, depart, decalages))).toEqual([
      '2030-03-11',
      '2030-03-18',
      '2030-03-25',
    ]);
  }
});

it('quels_que_soient_deux_gestes_les_etapes_restent_dans_l_ordre_et_aucune_n_avance', () => {
  const gestes = Array.from({ length: 24 }, (_, i) => `2030-03-${String(i + 1).padStart(2, '0')}`);
  for (const planning of [DATEES, SEMAINES]) {
    const avant = planning.etapes.map((une) => ouvertureDe(une, DEPART));
    for (const un of gestes) {
      for (const autre of gestes) {
        const apres = planningDecale(planning, DEPART, [le(un, 4), le(autre, 1)]).etapes.map(
          (une) => ouvertureDe(une, DEPART),
        );
        expect(apres).toEqual([...apres].sort());
        expect(apres.every((jour, i) => jour >= avant[i])).toBe(true);
      }
    }
  }
});

it('les_decalages_sont_ceux_du_dernier_reglage', () => {
  expect(decalagesDuJournal([])).toEqual([]);
  expect(decalagesDuJournal([])).toBe(decalagesDuJournal([]));
  const un = decalageDeTest(COURS, 1, '2030-03-01T09:00:00.000+01:00', [le('2030-03-01')]);
  const deux = decalageDeTest(COURS, 2, '2030-03-02T09:00:00.000+01:00', []);
  expect(decalagesDuJournal([un])).toEqual([le('2030-03-01')]);
  expect(decalagesDuJournal([un, deux])).toEqual([]);
});

const effet = (
  planning: Planning,
  avant: Decalage[],
  apres: Decalage[],
  aujourdhui: string,
  examen?: string,
) =>
  effetDuDecalage(
    planningDecale(planning, DEPART, avant),
    planningDecale(planning, DEPART, apres),
    DEPART,
    aujourdhui,
    examen,
  );

it('l_effet_dit_la_nouvelle_date_de_la_derniere_etape', () => {
  expect(effet(DATEES, [], [le('2030-03-12', 2)], '2030-03-12')).toEqual({
    fin: { quoi: 'etape', avant: '2030-03-18', apres: '2030-04-01' },
    apresLExamen: false,
    ouvertes: 0,
  });
});

it('l_effet_avertit_quand_une_date_passe_l_examen_final', () => {
  const decaler = (examen: string) =>
    effet(DATEES, [], [le('2030-03-12', 1)], '2030-03-12', examen)?.apresLExamen;
  // L'étape C va au 25, l'examen du second palier au 27.
  expect(decaler('2030-03-26')).toBe(true);
  expect(decaler('2030-03-27')).toBe(false);
});

it('quand_les_etapes_sont_ouvertes_l_effet_nomme_l_examen_de_palier_qui_reste', () => {
  expect(effet(DATEES, [], [le('2030-03-18')], '2030-03-18')?.fin).toEqual({
    quoi: 'examen',
    avant: '2030-03-20',
    apres: '2030-03-27',
  });
});

it('plus_rien_a_venir_aucun_effet', () => {
  expect(effet(DATEES, [], [le('2030-03-20')], '2030-03-20')).toBeUndefined();
  const plat: Planning = { decalage: true, etapes: DATEES.etapes };
  expect(effet(plat, [], [le('2030-03-18')], '2030-03-18')).toBeUndefined();
});

it('revenir_en_arriere_compte_les_etapes_qui_s_ouvrent_aussitot', () => {
  const pose = [le('2030-03-04', 2)];
  // B était au 11, C au 18 : le 18, les deux s'ouvrent ; le 17, une seule ; le 25, B l'est déjà.
  expect(effet(DATEES, pose, [], '2030-03-18')).toMatchObject({
    fin: { quoi: 'etape', avant: '2030-04-01', apres: '2030-03-18' },
    ouvertes: 2,
  });
  expect(effet(DATEES, pose, [], '2030-03-17')?.ouvertes).toBe(1);
  expect(effet(DATEES, pose, [], '2030-03-25')?.ouvertes).toBe(1);
  // Le 15, un examen de palier s'ouvre aussi : ce n'est pas une étape.
  expect(effet(DATEES, pose, [], '2030-03-15')?.ouvertes).toBe(1);
});
