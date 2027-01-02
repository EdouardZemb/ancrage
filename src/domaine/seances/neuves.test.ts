import { expect, it } from 'vitest';
import type { Planning } from '../contenu/modele.js';
import { CHAPITRE_1, CHAPITRE_2 } from '../cours/cours.fixture.js';
import { pretestDeTest, reponseDeTest } from '../evenements.fixture.js';
import type { Evenement } from '../journal/evenement.js';
import { ajouterJours } from '../journal/temps.js';
import { etatsDesUnites } from '../progression/etat.js';
import { posablesDuCours } from './heute.js';
import {
  type But,
  neuvesAVenir,
  neuvesDuJour,
  partageParEtape,
  rythmeDeLEtape,
  unitesDeLEtape,
} from './neuves.js';
import { datees, etape, leCours, SEMAINES } from './rythme.fixture.js';
import { horizonDuRythme, unitesDuPlanning } from './rythme.js';

/* Données factices, écrites à la main (invariant 7). Les attendus sont calculés à la main. */

const AUJOURDHUI = '2026-10-17';
const A_10H = `${AUJOURDHUI}T10:00:00.000+02:00`;
const HIER_A_10H = '2026-10-16T10:00:00.000+02:00';

interface Reglages {
  plafond?: number;
  but?: But;
  capacite?: number;
  gardees?: number;
  libre?: (jour: string) => boolean;
}

/** Ce que rend `neuvesDuJour` : les identifiants des candidates et le quota. */
function neuves(
  evenements: Evenement[],
  choix: { chapitre: string | 'tous'; sens: 'mix' | 'direct' | 'inverse' },
  planning?: { planning: Planning; depart: string; examen?: string },
  { plafond = 15, but = 'cours', capacite = 1000, gardees, libre }: Reglages = {},
) {
  const cours = leCours(plafond);
  const etats = etatsDesUnites(evenements, cours.cours.leitner);
  const resultat = neuvesDuJour(
    cours,
    posablesDuCours(cours),
    { etats, evenements, aujourdhui: AUJOURDHUI, libre },
    choix,
    { but, capacite, gardees },
    planning === undefined ? undefined : { examen: undefined, ...planning },
  );
  return { ids: resultat.candidates.map(({ id }) => id), quota: resultat.quota };
}

/** Celles que la séance mêle à ses révisions : les cartes neuves de l'étape en cours (M25-D7). */
function melees(lu: { planning: Planning; depart: string; examen?: string } | undefined, but: But) {
  const cours = leCours();
  const journal = { etats: new Map(), evenements: [], aujourdhui: AUJOURDHUI };
  const complet = lu && { examen: undefined, ...lu };
  const rendu = neuvesDuJour(
    cours,
    posablesDuCours(cours),
    journal,
    TOUS,
    { but, capacite: 1000 },
    complet,
  );
  return [...rendu.melees];
}

/** Les cartes neuves que le but laisse de côté. */
function aCote(
  evenements: Evenement[],
  lu: { planning: Planning; depart: string; examen?: string },
  but: But,
) {
  const cours = leCours();
  const etats = etatsDesUnites(evenements, cours.cours.leitner);
  const journal = { etats, evenements, aujourdhui: AUJOURDHUI };
  const choisi = { but, capacite: 1000 };
  const complet = { examen: undefined, ...lu };
  return neuvesDuJour(cours, posablesDuCours(cours), journal, TOUS, choisi, complet).aCote;
}

const TOUS = { chapitre: 'tous', sens: 'mix' } as const;

/** Un planning relatif parti le 14/10 : la semaine 2 s'ouvre le 21/10, l'horizon est à 4 jours. */
const SEMAINES_DU_14 = { planning: SEMAINES, depart: '2026-10-14' };

it('neuves_du_jour_sans_planning_comme_avant', () => {
  // Une carte de CHAPITRE_1 découverte aujourd'hui : le plafond baisse d'une, quel que soit le choix.
  const journal = [reponseDeTest(1, 'c1000001', true, A_10H)];
  const tous = neuves(journal, TOUS);
  expect(tous.quota).toBe(14);
  // Les cartes neuves du choix, dans l'ordre du cours : 25 unités moins la découverte. Cet ordre
  // fait la clé du jour d'un cours sans planning : il est écrit en toutes lettres.
  expect(tous.ids).toEqual([
    'c1000001:inverse',
    ...[2, 3, 4, 5, 6, 7].flatMap((n) => [`c100000${n}`, `c100000${n}:inverse`]),
    'c1000008',
    ...[1, 2, 3, 4, 5].flatMap((n) => [`c200000${n}`, `c200000${n}:inverse`]),
  ]);
  const un = neuves(journal, { chapitre: CHAPITRE_1, sens: 'mix' });
  expect(un).toEqual({ quota: 14, ids: tous.ids.filter((id) => id.startsWith('c1')) });
  expect(un.ids).toHaveLength(14);
  const deux = neuves(journal, { chapitre: CHAPITRE_2, sens: 'mix' });
  expect(deux).toEqual({ quota: 14, ids: tous.ids.filter((id) => id.startsWith('c2')) });
  expect(deux.ids).toHaveLength(10);
});

it('neuves_du_jour_sans_planning_le_sens_choisi_filtre', () => {
  const direct = neuves([], { chapitre: CHAPITRE_2, sens: 'direct' });
  expect(direct).toEqual({
    quota: 15,
    ids: ['c2000001', 'c2000002', 'c2000003', 'c2000004', 'c2000005'],
  });
});

it('neuves_du_jour_avec_planning_coupe_au_quota_dans_l_ordre', () => {
  // CHAPITRE_1 seul est ouvert (15 unités), l'horizon est le 21/10 : 4 jours, 15/4 → 4.
  expect(neuves([], TOUS, SEMAINES_DU_14)).toEqual({
    quota: 4,
    ids: ['c1000001', 'c1000002', 'c1000003', 'c1000004'],
  });
});

it('neuves_du_jour_au_sens_choisi', () => {
  // Les directes de CHAPITRE_1 : 8 sur 4 jours, 2 par jour.
  expect(neuves([], { chapitre: 'tous', sens: 'direct' }, SEMAINES_DU_14)).toEqual({
    quota: 2,
    ids: ['c1000001', 'c1000002'],
  });
  // Les inverses : 7 sur 4 jours, 2 par jour.
  expect(neuves([], { chapitre: 'tous', sens: 'inverse' }, SEMAINES_DU_14)).toEqual({
    quota: 2,
    ids: ['c1000001:inverse', 'c1000002:inverse'],
  });
  // Le chapitre choisi ne joue pas : CHAPITRE_2 est fermé, le choix donne les mêmes neuves.
  expect(neuves([], { chapitre: CHAPITRE_2, sens: 'direct' }, SEMAINES_DU_14)).toEqual({
    quota: 2,
    ids: ['c1000001', 'c1000002'],
  });
});

it('neuves_du_jour_les_decouvertes_du_planning_ne_changent_pas_le_rythme', () => {
  // Trois cartes découvertes aujourd'hui : R = 12 neuves + 3 découvertes = 15 sur 4 jours, rythme 4 ;
  // quota 4 - 3 = 1. Sans les découvertes dans R, le rythme serait ⌈12 / 4⌉ = 3 et le quota 0.
  const journal = ['c1000001', 'c1000002', 'c1000003'].map((id, i) =>
    reponseDeTest(i + 1, id, true, A_10H),
  );
  expect(neuves(journal, TOUS, SEMAINES_DU_14)).toEqual({ quota: 1, ids: ['c1000004'] });
});

it('neuves_du_jour_le_plafond_du_cours_ne_borne_plus_l_etape_en_cours', () => {
  // Quinze cartes sur quatre jours : quatre, même quand le cours en dit deux par séance.
  expect(neuves([], TOUS, SEMAINES_DU_14, { plafond: 2 }).quota).toBe(4);
  // Trois cartes d'un module fermé, découvertes aujourd'hui, n'y changent rien.
  const hors = ['c2000001', 'c2000002', 'c2000003'].map((id, i) =>
    reponseDeTest(i + 1, id, true, A_10H),
  );
  expect(neuves(hors, TOUS, SEMAINES_DU_14, { plafond: 2 }).quota).toBe(4);
});

it('neuves_du_jour_quota_jamais_negatif', () => {
  const vues = [1, 2, 3, 4, 5, 6].map((n) => reponseDeTest(n, `c100000${n}`, true, A_10H));
  // Six découvertes : au-delà du plafond de cinq sans planning, et du rythme de quatre avec un.
  expect(neuves(vues, TOUS, undefined, { plafond: 5 }).quota).toBe(0);
  expect(neuves(vues, TOUS, SEMAINES_DU_14)).toEqual({ quota: 0, ids: [] });
  // La journée est déjà pleine : ni l'un ni l'autre n'ajoute de carte.
  expect(neuves(vues, TOUS, undefined, { capacite: 3 }).quota).toBe(0);
  expect(neuves(vues.slice(0, 2), TOUS, SEMAINES_DU_14, { capacite: 1 })).toEqual({
    quota: 0,
    ids: [],
  });
});

it('neuves_du_jour_dans_la_place_que_laissent_les_reponses_et_les_dues', () => {
  // Hier : c1000008 juste, due aujourd'hui, et c1000007 fausse, due aussi. Aujourd'hui, c1000007 a
  // été reprise : elle ne compte qu'une fois. Deux places prises sur cinq.
  const journal = [
    reponseDeTest(1, 'c1000008', true, HIER_A_10H),
    reponseDeTest(2, 'c1000007', false, HIER_A_10H),
    reponseDeTest(3, 'c1000007', false, A_10H),
  ];
  // Treize cartes sur quatre jours : quatre, dont trois tiennent.
  expect(neuves(journal, TOUS, SEMAINES_DU_14, { capacite: 5 }).ids).toEqual([
    'c1000001',
    'c1000002',
    'c1000003',
  ]);
  expect(neuves(journal, TOUS, SEMAINES_DU_14, { capacite: 6 }).quota).toBe(4);
  expect(neuves(journal, TOUS, undefined, { capacite: 5 }).quota).toBe(3);
});

/** L'étape 1 (10/10) cite CHAPITRE_1, l'étape 2 (16/10) CHAPITRE_2 ; la 3, le 23/10, est à 6 jours. */
const DEUX_ETAPES = {
  planning: datees(
    ['2026-10-10', [CHAPITRE_1]],
    ['2026-10-16', [CHAPITRE_2]],
    ['2026-10-23', [], 'revision'],
  ),
  depart: '2026-10-10',
};

it('neuves_du_jour_a_jour_au_cours_l_etape_en_cours_seule', () => {
  // Dix cartes sur six jours : deux. Le retard, quinze cartes, reste à côté, et se dit.
  expect(neuves([], TOUS, DEUX_ETAPES)).toEqual({ quota: 2, ids: ['c2000001', 'c2000002'] });
  expect(aCote([], DEUX_ETAPES, 'cours')).toBe(15);
  expect(aCote([], DEUX_ETAPES, 'rattrapage')).toBe(0);
  // Une carte du retard déjà vue n'est plus à côté.
  expect(aCote([reponseDeTest(1, 'c1000001', true, HIER_A_10H)], DEUX_ETAPES, 'cours')).toBe(14);
  // L'étape vue en entier : plus rien, même avec du retard.
  const vues = leCours()
    .unites.filter(({ module }) => module === CHAPITRE_2)
    .map(({ id }, i) => reponseDeTest(i + 1, id, true, HIER_A_10H));
  expect(neuves(vues, TOUS, DEUX_ETAPES)).toEqual({ quota: 0, ids: [] });
});

it('neuves_du_jour_rattraper_l_etape_d_abord_puis_le_retard_jusqu_a_l_examen', () => {
  const rattraper = (examen: string | undefined, reglages: Reglages = {}, vues: Evenement[] = []) =>
    neuves(vues, TOUS, { ...DEUX_ETAPES, examen }, { ...reglages, but: 'rattrapage' }).ids;
  // L'examen à 15 jours : une carte du retard par jour, après les deux de l'étape.
  expect(rattraper('2026-11-01')).toEqual(['c2000001', 'c2000002', 'c1000001']);
  // Sans examen, ou l'examen aujourd'hui : l'horizon du planning, 15 cartes sur 6 jours.
  const surSixJours = ['c2000001', 'c2000002', 'c1000001', 'c1000002', 'c1000003'];
  expect(rattraper(undefined)).toEqual(surSixJours);
  expect(rattraper(AUJOURDHUI)).toEqual(surSixJours);
  // La place manque : l'étape la prend d'abord.
  expect(rattraper(undefined, { capacite: 3 })).toEqual(['c2000001', 'c2000002', 'c1000001']);
  // Chaque part compte ses découvertes du jour : l'étape a eu les siennes, pas le retard.
  const vues = [1, 2].map((n) => reponseDeTest(n, `c200000${n}`, true, A_10H));
  expect(rattraper(undefined, {}, vues)).toEqual(['c1000001', 'c1000002', 'c1000003']);
});

/** Les mêmes étapes, avec une date d'examen : une part de la journée se garde à l'étape (M25-D2). */
const AVEC_EXAMEN = { ...DEUX_ETAPES, examen: '2026-11-01' };

it('neuves_du_jour_qui_deborde_la_part_gardee_a_l_etape_et_rien_d_autre', () => {
  // La journée est pleine : la part gardée vient quand même, sans le retard du but « rattrapage ».
  const deborde = (gardees: number, vues: Evenement[] = [], lu = AVEC_EXAMEN) =>
    neuves(vues, TOUS, lu, { but: 'rattrapage', capacite: 0, gardees });
  expect(deborde(2)).toEqual({ quota: 2, ids: ['c2000001', 'c2000002'] });
  expect(deborde(0)).toEqual({ quota: 0, ids: [] });
  // Comptée du matin : une carte de l'étape découverte aujourd'hui en fait partie, une autre non.
  const une = [reponseDeTest(1, 'c2000001', true, A_10H)];
  expect(deborde(2, une).ids).toEqual(['c2000002']);
  expect(deborde(2, [reponseDeTest(1, 'c1000001', true, A_10H)]).quota).toBe(2);
  // Plus de découvertes que la part, dans un autre onglet : rien de plus, et jamais un compte négatif.
  const trois = [1, 2, 3].map((n) => reponseDeTest(n, `c200000${n}`, true, A_10H));
  expect(deborde(2, trois)).toEqual({ quota: 0, ids: [] });
  // Un jour libre ne donne rien.
  const libre = (jour: string) => jour === AUJOURDHUI;
  expect(neuves([], TOUS, AVEC_EXAMEN, { gardees: 2, libre }).quota).toBe(0);
});

it('neuves_du_jour_qui_deborde_rien_ne_se_dit_a_cote', () => {
  const cours = leCours();
  const journal = { etats: new Map(), evenements: [], aujourdhui: AUJOURDHUI };
  const choisi = { but: 'cours', capacite: 1000, gardees: 2 } as const;
  const posables = posablesDuCours(cours);
  expect(neuvesDuJour(cours, posables, journal, TOUS, choisi, AVEC_EXAMEN)).toMatchObject({
    quota: 2,
    aCote: 0,
  });
});

it('neuves_du_jour_qui_deborde_sans_planning_aucune', () => {
  expect(neuves([], TOUS, undefined, { gardees: 0 })).toEqual({ quota: 0, ids: [] });
});

it('neuves_du_jour_celles_de_l_etape_se_melent_la_ou_une_part_se_garde', () => {
  expect(melees(AVEC_EXAMEN, 'cours')).toEqual(['c2000001', 'c2000002']);
  // Le rattrapage reste en fin de file.
  expect(melees(AVEC_EXAMEN, 'rattrapage')).toEqual(['c2000001', 'c2000002']);
  // Une étape sans carte rattrape : rien ne s'y mêle.
  expect(melees(SANS_CARTE, 'cours')).toEqual([]);
  // Sans date d'examen, ou sans planning : comme avant.
  expect(melees(DEUX_ETAPES, 'cours')).toEqual([]);
  expect(melees(undefined, 'cours')).toEqual([]);
});

it('neuves_du_jour_celles_de_l_etape_tiennent_dans_la_place', () => {
  // Une place : une carte de l'étape, et le compte de celles qui se mêlent la suit.
  const cours = leCours();
  const journal = { etats: new Map(), evenements: [], aujourdhui: AUJOURDHUI };
  const choisi = { but: 'rattrapage', capacite: 1 } as const;
  const posables = posablesDuCours(cours);
  const rendu = neuvesDuJour(cours, posables, journal, TOUS, choisi, AVEC_EXAMEN);
  expect(rendu.candidates.map(({ id }) => id)).toEqual(['c2000001']);
  expect([...rendu.melees]).toEqual(['c2000001']);
});

it('rythme_de_l_etape_compte_du_matin', () => {
  const rythme = (
    lu: { planning: Planning; depart: string; examen: string | undefined },
    vues: string[] = [],
    libre: (jour: string) => boolean = () => false,
  ) => {
    const neuve = ({ id }: { id: string }) => !vues.includes(id);
    const partage = unitesDeLEtape(leCours().unites, lu, AUJOURDHUI);
    return rythmeDeLEtape(partage, neuve, AUJOURDHUI, lu, libre);
  };
  // Dix cartes sur six jours ; cinq, une fois cinq vues ; cinq jours, si demain est libre.
  expect(rythme(AVEC_EXAMEN)).toBe(2);
  expect(
    rythme(
      AVEC_EXAMEN,
      [1, 2, 3, 4, 5].map((n) => `c200000${n}`),
    ),
  ).toBe(1);
  // Quatre jours libres : dix cartes sur deux jours.
  expect(rythme(AVEC_EXAMEN, [], (jour) => jour > '2026-10-18')).toBe(5);
  // Une étape sans carte, ou aucune étape en cours : rien à garder.
  expect(rythme(SANS_CARTE)).toBe(0);
  expect(rythme({ ...AVEC_EXAMEN, planning: datees(['2026-10-20', [CHAPITRE_1]]) })).toBe(0);
});

it('un_programme_qui_suit_l_effort_partage_selon_toutes_les_etapes_du_jour', () => {
  const planning = datees(['2026-10-12', [CHAPITRE_1]], ['2026-10-12', [CHAPITRE_2]]);
  const modules = (effort?: true) => {
    const lu = { planning: { ...planning, effort }, depart: '2026-10-12', examen: undefined };
    const { deLEtape } = unitesDeLEtape(leCours().unites, lu, AUJOURDHUI);
    return new Set(deLEtape.map(({ module }) => module));
  };
  expect(modules(true)).toEqual(new Set([CHAPITRE_1, CHAPITRE_2]));
  expect(modules()).toEqual(new Set([CHAPITRE_2]));
});

it('partage_par_etape_celui_de_chaque_jour_calcule_une_fois_par_etape', () => {
  // Deux ouvertures à venir, puis la dernière étape, finie le septième jour.
  const planning = datees(
    ['2026-10-10', [CHAPITRE_1]],
    ['2026-10-20', ['sc000001']],
    ['2026-10-24', [CHAPITRE_2]],
  );
  const lu = { planning, depart: '2026-10-10', examen: '2026-12-01' };
  let lectures = 0;
  const unites = leCours().unites.map(({ id, module, sens }) => ({
    id,
    sens,
    get module() {
      lectures++;
      return module;
    },
  }));
  const partageDu = partageParEtape(unites, lu);
  const jours = Array.from({ length: 20 }, (_, n) => ajouterJours(AUJOURDHUI, n));
  const partages = jours.map(partageDu);
  const lues = lectures;
  expect(partages).toEqual(jours.map((jour) => unitesDeLEtape(unites, lu, jour)));
  // Quatre partages : chacune des trois étapes, et après la dernière.
  expect(new Set(partages).size).toBe(4);
  // Vingt jours de plus ne relisent aucune unité.
  lectures = 0;
  jours.map(partageDu);
  expect(lectures).toBe(0);
  expect(lues).toBeGreaterThan(0);
});

it('neuves_du_jour_une_etape_sans_carte_garde_la_regle_d_avant', () => {
  // L'étape en cours ne cite aucun module de cartes, et le cours n'a pas de date d'examen (M25-D2) :
  // tout ce qui est ouvert, 15 sur 4 jours.
  const planning = datees(
    ['2026-10-10', [CHAPITRE_1]],
    ['2026-10-16', ['sc000001']],
    ['2026-10-21', [CHAPITRE_2]],
  );
  const lu = { planning, depart: '2026-10-10' };
  expect(neuves([], TOUS, lu).quota).toBe(4);
  expect(aCote([], lu, 'cours')).toBe(0);
  // Là, le plafond du cours joue encore, toutes les cartes découvertes aujourd'hui comprises.
  expect(neuves([], TOUS, lu, { plafond: 3 }).quota).toBe(3);
  const hors = [reponseDeTest(1, 'c2000001', true, A_10H)];
  expect(neuves(hors, TOUS, lu, { plafond: 3 }).quota).toBe(2);
  expect(neuves([], TOUS, lu, { plafond: 3, capacite: 1 }).quota).toBe(1);
});

/**
 * L'étape 1 (10/10) cite CHAPITRE_1, la 2 (16/10) un module sans carte, la 3 (21/10) CHAPITRE_2 :
 * l'ouverture suivante est à 4 jours, et quinze cartes sont ouvertes. Le cours a une date d'examen.
 */
const SANS_CARTE = {
  planning: datees(
    ['2026-10-10', [CHAPITRE_1]],
    ['2026-10-16', ['sc000001'], 'revision'],
    ['2026-10-21', [CHAPITRE_2]],
  ),
  depart: '2026-10-10',
  examen: '2026-12-01',
};

it('neuves_du_jour_une_etape_sans_carte_qu_une_autre_suit_sert_a_rattraper', () => {
  // Quinze cartes sur quatre jours : quatre, au-delà du plafond du cours, qui n'y joue plus (M25-D1).
  expect(neuves([], TOUS, SANS_CARTE, { plafond: 3 })).toEqual({
    quota: 4,
    ids: ['c1000001', 'c1000002', 'c1000003', 'c1000004'],
  });
  // Quel que soit le but, et rien ne reste à côté.
  expect(neuves([], TOUS, SANS_CARTE, { plafond: 3, but: 'rattrapage' }).quota).toBe(4);
  expect(aCote([], SANS_CARTE, 'cours')).toBe(0);
  // Sous le plafond, la journée est celle d'avant.
  expect(neuves([], TOUS, SANS_CARTE).quota).toBe(4);
  // La place du jour borne toujours.
  expect(neuves([], TOUS, SANS_CARTE, { plafond: 3, capacite: 2 }).quota).toBe(2);
  // Une carte découverte aujourd'hui compte dans le rythme du matin, et prend une place : trois.
  const vue = [reponseDeTest(1, 'c1000001', true, A_10H)];
  expect(neuves(vue, TOUS, SANS_CARTE, { plafond: 3 }).quota).toBe(3);
  // Un jour libre ne donne rien ; libre demain, il reste trois jours : cinq.
  const libreLe = (libre: string) => (jour: string) => jour === libre;
  expect(neuves([], TOUS, SANS_CARTE, { plafond: 3, libre: libreLe(AUJOURDHUI) }).quota).toBe(0);
  expect(neuves([], TOUS, SANS_CARTE, { plafond: 3, libre: libreLe('2026-10-18') }).quota).toBe(5);
});

it('neuves_du_jour_un_examen_qui_ne_vient_pas_apres_l_ouverture_suivante_garde_le_plafond', () => {
  const quota = (examen: string) =>
    neuves([], TOUS, { ...SANS_CARTE, examen }, { plafond: 3 }).quota;
  // L'examen, le 19/10, précède l'ouverture du 21/10 : on ne répartit pas jusqu'à lui (M25-D2).
  expect(quota('2026-10-19')).toBe(3);
  // Le jour même de l'ouverture, des cartes se découvriraient encore la veille de l'examen.
  expect(quota('2026-10-21')).toBe(3);
  // Le lendemain de l'ouverture, l'étape sert à rattraper.
  expect(quota('2026-10-22')).toBe(4);
  // Aujourd'hui, ou passé : l'examen ne vient pas après l'ouverture.
  expect(quota('2026-10-17')).toBe(3);
  expect(quota('2026-10-15')).toBe(3);
});

it('neuves_du_jour_une_derniere_etape_sans_carte_garde_le_plafond', () => {
  // Rien ne suit l'étape sans carte du 16/10 : quinze cartes sur six jours, trois, plafond de deux.
  const derniere = {
    planning: datees(['2026-10-10', [CHAPITRE_1]], ['2026-10-16', ['sc000001'], 'revision']),
    depart: '2026-10-10',
    examen: '2026-12-01',
  };
  expect(neuves([], TOUS, derniere, { plafond: 2 }).quota).toBe(2);
  // Passé son horizon de sept jours, tout viendrait d'un coup : le plafond le retient.
  const passee = {
    planning: datees(['2026-10-01', [CHAPITRE_1]], ['2026-10-05', ['sc000001'], 'revision']),
    depart: '2026-10-01',
    examen: '2026-12-01',
  };
  expect(neuves([], TOUS, passee, { plafond: 4 }).quota).toBe(4);
});

it('neuves_du_jour_sans_etape_en_cours_le_plafond_reste', () => {
  // Avant la première ouverture, le 20/10 : CHAPITRE_2, que rien ne nomme, est ouvert. Dix cartes
  // sur trois jours, quatre : le plafond de deux les retient, une ouverture a beau suivre.
  const avant = {
    planning: datees(['2026-10-20', [CHAPITRE_1]]),
    depart: '2026-10-20',
    examen: '2026-12-01',
  };
  expect(neuves([], TOUS, avant, { plafond: 2 }).quota).toBe(2);
});

it('neuves_du_jour_une_etape_dont_les_cartes_sont_vues_n_est_pas_sans_carte', () => {
  // L'étape 2 a ses cartes, toutes vues : le but règle le rattrapage, comme avant (M22-D1).
  const vues = leCours()
    .unites.filter(({ module }) => module === CHAPITRE_2)
    .map(({ id }, i) => reponseDeTest(i + 1, id, true, HIER_A_10H));
  const lu = { ...DEUX_ETAPES, examen: '2026-12-01' };
  expect(neuves(vues, TOUS, lu)).toEqual({ quota: 0, ids: [] });
});

it('neuves_du_jour_derniere_etape_horizon_de_sept_jours', () => {
  // Dernière ouverture le 12/10 : horizon le 19/10, 2 jours. Dix cartes : cinq ; et quinze : huit.
  const planning = datees(['2026-10-09', [CHAPITRE_1]], ['2026-10-12', [CHAPITRE_2]]);
  const lu = { planning, depart: '2026-10-09' };
  expect(neuves([], TOUS, lu).quota).toBe(5);
  expect(neuves([], TOUS, lu, { but: 'rattrapage' }).quota).toBe(13);
});

it('neuves_du_jour_une_derniere_revision_dure_jusqu_a_l_examen', () => {
  // La dernière étape s'est ouverte le 05/10 : l'horizon, le 12/10, est passé. L'examen est dans
  // cinq jours : quinze cartes, trois par jour.
  const planning = datees(['2026-10-05', [CHAPITRE_1], 'revision']);
  const lu = { planning, depart: '2026-10-05', examen: '2026-10-22' };
  expect(neuves([], TOUS, lu).quota).toBe(3);
});

it('neuves_du_jour_horizon_d_aujourd_hui_donne_un_jour_et_le_plafond_borne', () => {
  // Une seule étape, passée le 10/10 : horizon le 17/10, J = 1. R = 25, plafond 15.
  const planning = datees(['2026-10-10', [CHAPITRE_1, CHAPITRE_2]]);
  const rendu = neuves([], TOUS, { planning, depart: '2026-10-10' });
  expect(rendu.quota).toBe(15);
  expect(rendu.ids).toHaveLength(15);
});

it('neuves_du_jour_les_modules_non_nommes_sont_du_rattrapage', () => {
  // Aucune étape ne nomme CHAPITRE_1 : dix cartes sur 4 jours, puis quinze, soit 3 et 4.
  const planning: Planning = {
    etapes: [
      etape('Woche 1', { semaine: 1 }, [CHAPITRE_2]),
      etape('Woche 2', { semaine: 2 }, [CHAPITRE_2]),
    ],
  };
  const lu = { planning, depart: '2026-10-14' };
  const etapeSeule = ['c2000001', 'c2000002', 'c2000003'];
  expect(neuves([], TOUS, lu).ids).toEqual(etapeSeule);
  expect(neuves([], TOUS, lu, { but: 'rattrapage' }).ids).toEqual([
    ...etapeSeule,
    ...['c1000001', 'c1000002', 'c1000003', 'c1000004'],
  ]);
});

it('neuves_du_jour_l_examen_borne_l_horizon', () => {
  // L'examen le 19/10, avant la semaine 2 (21/10) : 2 jours. R = 15, 15/2 → 8.
  const rendu = neuves([], TOUS, { ...SEMAINES_DU_14, examen: '2026-10-19' });
  expect(rendu.quota).toBe(8);
  expect(rendu.ids).toHaveLength(8);
});

it('neuves_du_jour_un_pretest_ne_change_rien', () => {
  const sans = [reponseDeTest(1, 'c1000008', true, HIER_A_10H)];
  const avec = [
    ...sans,
    pretestDeTest(2, 'c1000001', false, HIER_A_10H),
    pretestDeTest(3, 'c1000002', true, A_10H),
    pretestDeTest(4, 'c2000001', true, A_10H),
  ];
  expect(neuves(avec, TOUS, SEMAINES_DU_14)).toEqual(neuves(sans, TOUS, SEMAINES_DU_14));
  expect(neuves(avec, TOUS)).toEqual(neuves(sans, TOUS));
});

it('neuves_du_jour_une_unite_absente_des_posables_n_est_pas_candidate', () => {
  const cours = leCours();
  const posables = posablesDuCours(cours).filter(({ id }) => id !== 'c1000002');
  const evenements: Evenement[] = [];
  const etats = etatsDesUnites(evenements, cours.cours.leitner);
  const rendu = neuvesDuJour(
    cours,
    posables,
    { etats, evenements, aujourdhui: AUJOURDHUI },
    TOUS,
    { but: 'cours', capacite: 1000 },
    {
      ...SEMAINES_DU_14,
      examen: undefined,
    },
  );
  expect(rendu.candidates.map(({ id }) => id)).toEqual([
    'c1000001',
    'c1000003',
    'c1000004',
    'c1000005',
  ]);
});

it('neuves_du_jour_pendant_un_trou_rien_au_dela_des_etapes_ouvertes', () => {
  // La semaine du 01/10 cite CHAPITRE_1 ; celle du 01/12 cite CHAPITRE_2 : le 17/10, un trou de
  // 45 jours sépare les deux (C-D14).
  const planning = datees(['2026-10-01', [CHAPITRE_1]], ['2026-12-01', [CHAPITRE_2]]);
  const cours = leCours();
  const ordre = unitesDuPlanning(planning, '2026-10-01', AUJOURDHUI, cours.unites);
  expect(ordre.length).toBeGreaterThan(0);
  expect(ordre.every(({ module }) => module === CHAPITRE_1)).toBe(true);
  expect(horizonDuRythme(planning, '2026-10-01', AUJOURDHUI, undefined)).toBe('2026-12-01');
  // Quinze cartes neuves à répartir sur 45 jours : une par jour, de CHAPITRE_1 seulement.
  const trou = { planning, depart: '2026-10-01' };
  const rendu = neuves([], TOUS, trou);
  expect(rendu.quota).toBe(1);
  expect(rendu.ids).toEqual(['c1000001']);
  // CHAPITRE_1 entièrement vu : aucune candidate, un quota nul, malgré les neuves de CHAPITRE_2.
  const vus = cours.unites
    .filter(({ module }) => module === CHAPITRE_1)
    .map(({ id }, i) => reponseDeTest(i + 1, id, true, HIER_A_10H));
  expect(neuves(vus, TOUS, trou)).toEqual({ ids: [], quota: 0 });
});

it('neuves_du_jour_aucune_un_jour_libre_et_davantage_les_autres', () => {
  const aujourdhui = { libre: (jour: string) => jour === AUJOURDHUI };
  expect(neuves([], TOUS, SEMAINES_DU_14, aujourdhui)).toEqual({ quota: 0, ids: [] });
  expect(neuves([], TOUS, undefined, aujourdhui).quota).toBe(0);
  // Quinze cartes en quatre jours dont un libre : cinq par jour.
  const demain = { libre: (jour: string) => jour === '2026-10-18' };
  expect(neuves([], TOUS, SEMAINES_DU_14, demain).quota).toBe(5);
  expect(neuves([], TOUS, undefined, demain).quota).toBe(15);
});

it('neuves_a_venir_ce_qui_est_deja_decouvert_ce_jour_la_se_retire_du_plafond', () => {
  // Une seule étape, finie depuis longtemps : ce qui est ouvert avance à son rythme, sous le plafond.
  const lu = {
    planning: datees(['2026-09-01', [CHAPITRE_1]]),
    depart: '2026-09-01',
    examen: undefined,
  };
  const { unites } = leCours();
  const vues = new Set([unites[0].id]);
  const reglages = { but: 'cours', plafond: 3, libre: () => false } as const;
  const avenir = neuvesAVenir(unites, ({ id }) => !vues.has(id), reglages, lu);
  expect(avenir.nouvelles(AUJOURDHUI, 100)).toHaveLength(3);
  expect(avenir.nouvelles(AUJOURDHUI, 100, undefined, vues)).toHaveLength(2);
});
