import { expect, it } from 'vitest';
import type { ReglagesLeitner } from '../contenu/modele.js';
import {
  annulationDeTest,
  anticipeeDeTest,
  examenRemisDeTest,
  pretestDeTest,
  reponseDeTest,
} from '../evenements.fixture.js';
import { type Evenement, estUnJournalRange } from '../journal/evenement.js';
import { journalSansDoublon } from './etat.js';
import { apresNouveaux, type EtatTenu, etatTenu, pourLeRejeu } from './etat-tenu.js';
import { type Rejeu, rejeuDe } from './ordonnanceur.js';
import { fautesDuJournal } from './rebelles.js';

/*
 * NE PAS METTRE DE `describe` DANS CE FICHIER : voir le commentaire de `../acces.test.ts` (Stryker
 * ne retrouve pas un test placé dans une suite).
 *
 * Données factices, écrites à la main (invariant 7).
 */

const LEITNER: ReglagesLeitner = { intervalles: [0, 1, 2, 4, 8, 16], nouvellesParSeance: 15 };
const LEITNER_SEUL = rejeuDe({ leitner: LEITNER });
const FSRS = rejeuDe({ leitner: LEITNER, memoire: { algorithme: 'fsrs', retention: 0.9 } });
const PAR_CHAPITRE = rejeuDe({
  leitner: LEITNER,
  memoire: { algorithme: 'par-chapitre', retention: 0.9, chapitres: ['ch'] },
  chapitreDe: (unite) => (unite.startsWith('a') ? 'ch' : undefined),
});
const TROIS = [LEITNER_SEUL, FSRS, PAR_CHAPITRE];

const APPAREIL_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

const JOURNAL = [
  reponseDeTest(1, 'a1', true, '2026-03-02T12:00:00.000+01:00'),
  reponseDeTest(2, 'b1', false, '2026-03-02T12:05:00.000+01:00'),
  reponseDeTest(3, 'a1', true, '2026-03-04T12:00:00.000+01:00'),
  reponseDeTest(4, 'a2', true, '2026-03-04T12:10:00.000+01:00'),
];

const cles = (carte: ReadonlyMap<string, unknown>): string[] => [...carte.keys()];
const ids = (liste: readonly Evenement[] | undefined): string[] => (liste ?? []).map((e) => e.id);
const idDe = (n: number): string => reponseDeTest(n, 'x', true, '2026-03-02T12:00:00.000+01:00').id;

/** La copie égale le rejeu complet de `evenements`, l'ordre des clés compris. */
function egaleLeRejeuComplet(tenu: EtatTenu, rejeu: Rejeu, evenements: readonly Evenement[]): void {
  const etats = rejeu.ordonnanceur(evenements);
  const fautes = fautesDuJournal(evenements);
  expect(tenu.etats).toEqual(etats);
  expect(cles(tenu.etats)).toEqual(cles(etats));
  expect(tenu.fautes).toEqual(fautes);
  expect(cles(tenu.fautes)).toEqual(cles(fautes));
  // Les listes par unité, hors ordre des clés (hors contrat).
  const complet = etatTenu(evenements, rejeu).parUnite;
  expect(new Set(cles(tenu.parUnite))).toEqual(new Set(cles(complet)));
  for (const [unite, liste] of complet) expect(ids(tenu.parUnite.get(unite))).toEqual(ids(liste));
}

it('au_lancement_la_copie_est_le_rejeu_complet', () => {
  for (const rejeu of TROIS) {
    const tenu = etatTenu([...JOURNAL].reverse(), rejeu);
    egaleLeRejeuComplet(tenu, rejeu, JOURNAL);
    expect(tenu.rejeu).toBe(rejeu);
    expect(tenu.journal).toEqual(journalSansDoublon(JOURNAL));
    expect(estUnJournalRange(tenu.journal)).toBe(true);
    expect(tenu.ids).toEqual(new Set(JOURNAL.map((e) => e.id)));
    expect(tenu.parUnite.get('a1')).toEqual([JOURNAL[0], JOURNAL[2]]);
    expect(estUnJournalRange(tenu.parUnite.get('a1') ?? [])).toBe(true);
    expect(cles(tenu.parUnite)).toEqual(['a1', 'b1', 'a2']);
  }
  expect(cles(etatTenu(JOURNAL, PAR_CHAPITRE).etats)).toEqual(['a1', 'a2', 'b1']);
  expect(cles(etatTenu(JOURNAL, LEITNER_SEUL).etats)).toEqual(['a1', 'b1', 'a2']);
  expect(cles(etatTenu(JOURNAL, PAR_CHAPITRE).fautes)).toEqual(['a1', 'b1', 'a2']);
});

it('au_lancement_pretests_et_examens_ne_font_pas_de_liste', () => {
  const journal = [
    ...JOURNAL,
    pretestDeTest(5, 'p1', false, '2026-03-01T08:00:00.000+01:00'),
    examenRemisDeTest('cm5r8t23', 6, '2026-03-05T08:00:00.000+01:00'),
  ];
  const tenu = etatTenu(journal, LEITNER_SEUL);
  expect(tenu.journal).toHaveLength(6);
  expect(tenu.ids.size).toBe(6);
  expect(cles(tenu.parUnite)).toEqual(['a1', 'b1', 'a2']);
  egaleLeRejeuComplet(tenu, LEITNER_SEUL, journal);
});

it('une_reponse_ne_recalcule_que_son_unite', () => {
  const avant = etatTenu(JOURNAL, PAR_CHAPITRE);
  const reponse = reponseDeTest(5, 'b1', true, '2026-03-05T09:00:00.000+01:00');

  const { tenu, recalculees } = apresNouveaux(avant, [reponse]);

  expect(recalculees).toEqual(new Set(['b1']));
  expect(tenu.etats.get('a1')).toBe(avant.etats.get('a1'));
  expect(tenu.etats.get('a2')).toBe(avant.etats.get('a2'));
  expect(tenu.fautes.get('a1')).toBe(avant.fautes.get('a1'));
  expect(tenu.fautes.get('b1')).not.toBe(avant.fautes.get('b1'));
  expect(tenu.parUnite.get('a1')).toBe(avant.parUnite.get('a1'));
  expect(tenu.etats.get('b1')).not.toEqual(avant.etats.get('b1'));
  expect(ids(tenu.parUnite.get('b1'))).toEqual([idDe(2), idDe(5)]);
  egaleLeRejeuComplet(tenu, PAR_CHAPITRE, [...JOURNAL, reponse]);
  expect(cles(tenu.etats)).toEqual(['a1', 'a2', 'b1']);
  expect(tenu.journal).toEqual(journalSansDoublon([...JOURNAL, reponse]));
  expect(tenu.ids).toEqual(new Set([...JOURNAL, reponse].map((e) => e.id)));
  expect(tenu.rejeu).toBe(PAR_CHAPITRE);
});

it('une_synchronisation_sans_nouveaute_ne_recalcule_rien', () => {
  const avant = etatTenu(JOURNAL, PAR_CHAPITRE);
  for (const lot of [[...JOURNAL].reverse().map((e) => ({ ...e })), []]) {
    const { tenu, recalculees } = apresNouveaux(avant, lot);
    expect(tenu).toBe(avant);
    expect(recalculees.size).toBe(0);
  }
});

it('un_id_deja_vu_est_ignore_meme_si_son_contenu_differe', () => {
  const avant = etatTenu(JOURNAL, PAR_CHAPITRE);
  const autre: Evenement = {
    ...JOURNAL[1],
    type: 'reponse',
    resultat: { juste: true },
    repondu_a: '2026-03-06T12:00:00.000+01:00',
  };
  const { tenu, recalculees } = apresNouveaux(avant, [autre]);
  expect(tenu).toBe(avant);
  expect(recalculees.size).toBe(0);
});

it('un_pretest_entre_au_journal_sans_rien_recalculer', () => {
  const avant = etatTenu(JOURNAL, PAR_CHAPITRE);
  const pretest = pretestDeTest(6, 'a1', false, '2026-03-05T08:00:00.000+01:00');

  const { tenu, recalculees } = apresNouveaux(avant, [pretest]);

  expect(recalculees.size).toBe(0);
  expect(tenu.journal).toEqual(journalSansDoublon([...JOURNAL, pretest]));
  expect(estUnJournalRange(tenu.journal)).toBe(true);
  expect(tenu.etats).toBe(avant.etats);
  expect(tenu.fautes).toBe(avant.fautes);
  expect(tenu.parUnite).toBe(avant.parUnite);
  expect(tenu.ids.has(pretest.id)).toBe(true);
  expect(tenu.ids.size).toBe(5);
});

it('une_reponse_anticipee_entre_au_journal_sans_rien_recalculer_ni_faire_de_liste', () => {
  const avant = etatTenu(JOURNAL, PAR_CHAPITRE);
  const anticipee = anticipeeDeTest(6, 'a1', false, '2026-03-05T08:00:00.000+01:00');

  const { tenu, recalculees } = apresNouveaux(avant, [anticipee]);

  expect(recalculees.size).toBe(0);
  expect(tenu.journal).toEqual(journalSansDoublon([...JOURNAL, anticipee]));
  expect(tenu.etats).toBe(avant.etats);
  expect(tenu.fautes).toBe(avant.fautes);
  expect(tenu.parUnite).toBe(avant.parUnite);
  expect(tenu.ids.has(anticipee.id)).toBe(true);
  // Au lancement non plus : l'unité qui n'a qu'une réponse anticipée n'a pas de liste.
  for (const rejeu of TROIS) {
    const lance = etatTenu(
      [anticipeeDeTest(7, 'p2', true, '2026-03-01T08:00:00.000+01:00')],
      rejeu,
    );
    expect(lance.parUnite.size).toBe(0);
    expect(lance.etats.size).toBe(0);
  }
});

it('un_examen_remis_recalcule_ses_unites', () => {
  const avant = etatTenu(JOURNAL, PAR_CHAPITRE);
  const lot = [
    reponseDeTest(7, 'a1', false, '2026-03-06T10:00:00.000+01:00'),
    reponseDeTest(8, 'b1', true, '2026-03-06T10:00:00.001+01:00'),
    reponseDeTest(9, 'c1', true, '2026-03-06T10:00:00.002+01:00'),
    examenRemisDeTest('cm5r8t23', 10, '2026-03-06T10:00:00.003+01:00'),
  ];

  const { tenu, recalculees } = apresNouveaux(avant, lot);

  expect(recalculees).toEqual(new Set(['a1', 'b1', 'c1']));
  expect(tenu.etats.has('exam0001')).toBe(false);
  expect(tenu.parUnite.has('exam0001')).toBe(false);
  expect(tenu.etats.get('a2')).toBe(avant.etats.get('a2'));
  egaleLeRejeuComplet(tenu, PAR_CHAPITRE, [...JOURNAL, ...lot]);
  expect(cles(tenu.etats)).toEqual(['a1', 'a2', 'b1', 'c1']);
  expect(tenu.journal).toHaveLength(8);
  expect(tenu.ids.has(idDe(10))).toBe(true);
});

it('une_reponse_datee_d_avant_rejoue_son_unite_depuis_le_debut', () => {
  const avant = etatTenu(JOURNAL, FSRS);
  const reponse: Evenement = {
    ...reponseDeTest(11, 'a1', false, '2026-03-03T07:00:00.000-05:00'),
    appareil: APPAREIL_B,
  };

  const { tenu, recalculees } = apresNouveaux(avant, [reponse]);

  expect(recalculees).toEqual(new Set(['a1']));
  expect(ids(tenu.parUnite.get('a1'))).toEqual([idDe(1), idDe(11), idDe(3)]);
  expect(tenu.etats.get('a1')).not.toEqual(avant.etats.get('a1'));
  expect(tenu.etats.get('b1')).toBe(avant.etats.get('b1'));
  egaleLeRejeuComplet(tenu, FSRS, [...JOURNAL, reponse]);
});

it('une_reponse_datee_d_avant_la_premiere_de_son_unite_change_l_ordre', () => {
  const avant = etatTenu(JOURNAL, LEITNER_SEUL);
  const reponse = reponseDeTest(12, 'a2', true, '2026-03-01T12:00:00.000+01:00');

  const { tenu } = apresNouveaux(avant, [reponse]);

  expect(cles(tenu.etats)).toEqual(['a2', 'a1', 'b1']);
  expect(cles(tenu.fautes)).toEqual(['a2', 'a1', 'b1']);
  egaleLeRejeuComplet(tenu, LEITNER_SEUL, [...JOURNAL, reponse]);
});

it('une_unite_neuve_prend_place_a_la_fin_de_sa_part', () => {
  const avant = etatTenu(JOURNAL, PAR_CHAPITRE);
  const a3 = reponseDeTest(13, 'a3', true, '2026-03-07T12:00:00.000+01:00');
  const b2 = reponseDeTest(14, 'b2', true, '2026-03-08T12:00:00.000+01:00');

  const un = apresNouveaux(avant, [a3]).tenu;
  expect(cles(un.etats)).toEqual(['a1', 'a2', 'a3', 'b1']);
  egaleLeRejeuComplet(un, PAR_CHAPITRE, [...JOURNAL, a3]);

  const deux = apresNouveaux(un, [b2]).tenu;
  expect(cles(deux.etats)).toEqual(['a1', 'a2', 'a3', 'b1', 'b2']);
  expect(cles(deux.fautes)).toEqual(['a1', 'b1', 'a2', 'a3', 'b2']);
  egaleLeRejeuComplet(deux, PAR_CHAPITRE, [...JOURNAL, a3, b2]);
});

it('une_unite_deja_presente_garde_sa_place', () => {
  const avant = etatTenu(JOURNAL, LEITNER_SEUL);
  const reponse = reponseDeTest(15, 'a1', true, '2026-03-09T12:00:00.000+01:00');
  const { tenu } = apresNouveaux(avant, [reponse]);
  expect(cles(tenu.etats)).toEqual(['a1', 'b1', 'a2']);
  expect(cles(tenu.fautes)).toEqual(['a1', 'b1', 'a2']);
  egaleLeRejeuComplet(tenu, LEITNER_SEUL, [...JOURNAL, reponse]);
});

it('un_doublon_dans_le_lot_ne_compte_qu_une_fois', () => {
  const avant = etatTenu(JOURNAL, LEITNER_SEUL);
  const r = reponseDeTest(16, 'b1', true, '2026-03-05T09:00:00.000+01:00');

  const { tenu, recalculees } = apresNouveaux(avant, [r, { ...r }]);

  expect(tenu.journal).toHaveLength(5);
  expect(tenu.ids.size).toBe(5);
  expect(recalculees).toEqual(new Set(['b1']));
  expect(tenu.parUnite.get('b1')).toHaveLength(2);
});

it('apres_nouveaux_ne_change_pas_la_copie_d_avant', () => {
  const avant = etatTenu(JOURNAL, PAR_CHAPITRE);
  const instantane = {
    journal: [...avant.journal],
    etats: new Map(avant.etats),
    fautes: new Map(avant.fautes),
    ids: new Set(avant.ids),
    parUnite: new Map(avant.parUnite),
  };
  const listeDeB = avant.parUnite.get('b1') ?? [];
  const copieDeLaListe = [...listeDeB];

  apresNouveaux(avant, [
    reponseDeTest(17, 'b1', true, '2026-03-05T09:00:00.000+01:00'),
    reponseDeTest(18, 'z9', true, '2026-03-01T09:00:00.000+01:00'),
  ]);

  expect([...avant.journal]).toEqual(instantane.journal);
  expect(avant.etats).toEqual(instantane.etats);
  expect(cles(avant.etats)).toEqual(cles(instantane.etats));
  expect(avant.fautes).toEqual(instantane.fautes);
  expect(cles(avant.fautes)).toEqual(cles(instantane.fautes));
  expect(avant.ids).toEqual(instantane.ids);
  expect(avant.parUnite).toEqual(instantane.parUnite);
  expect(cles(avant.parUnite)).toEqual(cles(instantane.parUnite));
  expect([...listeDeB]).toEqual(copieDeLaListe);
});

it('pour_le_rejeu_garde_la_copie_ou_la_refait', () => {
  const t = etatTenu(JOURNAL, LEITNER_SEUL);
  expect(pourLeRejeu(t, LEITNER_SEUL)).toBe(t);

  const f = pourLeRejeu(t, FSRS);

  expect(f.rejeu).toBe(FSRS);
  expect(f.journal).toBe(t.journal);
  expect(f.etats).toEqual(FSRS.ordonnanceur(JOURNAL));
  expect(cles(f.etats)).toEqual(cles(FSRS.ordonnanceur(JOURNAL)));
  expect(f.etats).not.toEqual(t.etats);
  expect(f.etats.get('a1')?.echeance).not.toBe(t.etats.get('a1')?.echeance);
  expect(f.etats.get('a2')?.echeance).not.toBe(t.etats.get('a2')?.echeance);
});

it('un_journal_vide', () => {
  const vide = etatTenu([], LEITNER_SEUL);
  expect(vide.journal).toEqual([]);
  expect(estUnJournalRange(vide.journal)).toBe(true);
  expect(vide.etats.size).toBe(0);
  expect(vide.fautes.size).toBe(0);
  expect(vide.parUnite.size).toBe(0);
  expect(vide.ids.size).toBe(0);

  const { tenu, recalculees } = apresNouveaux(vide, [
    reponseDeTest(19, 'a1', true, '2026-03-02T12:00:00.000+01:00'),
  ]);
  expect(recalculees).toEqual(new Set(['a1']));
  expect(cles(tenu.etats)).toEqual(['a1']);
});

it('une_horloge_en_avance_reste_a_sa_place', () => {
  const avant = etatTenu(JOURNAL, FSRS);
  const enAvance = reponseDeTest(15, 'a1', true, '2027-01-01T12:00:00.000+01:00');
  const puis = reponseDeTest(16, 'a1', false, '2026-03-08T12:00:00.000+01:00');

  const un = apresNouveaux(avant, [enAvance]).tenu;
  const deux = apresNouveaux(un, [puis]).tenu;

  expect(ids(deux.parUnite.get('a1'))).toEqual([idDe(1), idDe(3), idDe(16), idDe(15)]);
  egaleLeRejeuComplet(deux, FSRS, [...JOURNAL, enAvance, puis]);
});

const T = '2026-03-02T12:00:00.000+01:00';

it('un_lot_qui_touche_deux_fois_une_unite_les_garde_toutes_deux', () => {
  const base = [
    reponseDeTest(1, 'a1', true, T),
    reponseDeTest(3, 'a1', true, '2026-03-04T12:00:00.000+01:00'),
  ];
  const lot = [
    reponseDeTest(60, 'a1', false, '2026-03-05T12:00:00.000+01:00'),
    reponseDeTest(61, 'a1', true, '2026-03-06T12:00:00.000+01:00'),
  ];

  const { tenu, recalculees } = apresNouveaux(etatTenu(base, LEITNER_SEUL), lot);

  expect(recalculees).toEqual(new Set(['a1']));
  expect(ids(tenu.parUnite.get('a1'))).toEqual([1, 3, 60, 61].map(idDe));
  egaleLeRejeuComplet(tenu, LEITNER_SEUL, [...base, ...lot]);
});

it('deux_premieres_reponses_au_meme_instant_se_departagent_par_l_id', () => {
  const base = [reponseDeTest(9, 'x1', true, T), reponseDeTest(3, 'x2', true, T)];
  const neuve = reponseDeTest(5, 'x3', true, T);

  const { tenu } = apresNouveaux(etatTenu(base, LEITNER_SEUL), [neuve]);

  expect(cles(tenu.etats)).toEqual(['x2', 'x3', 'x1']);
  egaleLeRejeuComplet(tenu, LEITNER_SEUL, [...base, neuve]);
});

it('un_examen_dont_l_unite_est_celle_d_une_reponse_ne_recalcule_rien', () => {
  const examen: Evenement = {
    ...examenRemisDeTest('cm5r8t23', 20, '2026-03-01T08:00:00.000+01:00'),
    unite: 'a1',
  };
  const autre: Evenement = {
    ...examenRemisDeTest('cm5r8t23', 21, '2026-03-06T08:00:00.000+01:00'),
    unite: 'zz9',
  };
  for (const rejeu of TROIS) {
    const un = apresNouveaux(etatTenu(JOURNAL, rejeu), [examen, autre]);
    expect(un.recalculees.size).toBe(0);
    egaleLeRejeuComplet(un.tenu, rejeu, [...JOURNAL, examen, autre]);
    egaleLeRejeuComplet(etatTenu([...JOURNAL, examen, autre], rejeu), rejeu, [
      ...JOURNAL,
      examen,
      autre,
    ]);
    const reponse = reponseDeTest(30, 'a1', false, '2026-03-07T08:00:00.000+01:00');
    const deux = apresNouveaux(un.tenu, [reponse]);
    egaleLeRejeuComplet(deux.tenu, rejeu, [...JOURNAL, examen, autre, reponse]);
  }
});

it('une_unite_qui_n_avait_que_des_pretests_entre_au_premier_succes', () => {
  const pretests = [
    pretestDeTest(40, 'z1', false, '2026-03-01T08:00:00.000+01:00'),
    pretestDeTest(41, 'a2', true, '2026-03-01T09:00:00.000+01:00'),
    pretestDeTest(42, 'a3', true, '2026-03-01T10:00:00.000+01:00'),
  ];
  const suite = [
    reponseDeTest(43, 'z1', true, '2026-03-10T08:00:00.000+01:00'),
    reponseDeTest(44, 'a3', true, '2026-03-03T08:00:00.000+01:00'),
    reponseDeTest(45, 'a2', false, '2026-03-05T08:00:00.000+01:00'),
  ];
  for (const rejeu of TROIS) {
    let tenu = apresNouveaux(etatTenu(JOURNAL, rejeu), pretests).tenu;
    const arrives = [...JOURNAL, ...pretests];
    egaleLeRejeuComplet(tenu, rejeu, arrives);
    for (const reponse of suite) {
      tenu = apresNouveaux(tenu, [reponse]).tenu;
      arrives.push(reponse);
      egaleLeRejeuComplet(tenu, rejeu, arrives);
    }
  }
});

it('un_lot_qui_touche_une_unite_deux_fois_dont_une_datee_d_avant_sa_premiere', () => {
  const lot = [
    reponseDeTest(50, 'a1', false, '2026-03-05T08:00:00.000+01:00'),
    reponseDeTest(51, 'a1', true, '2026-03-01T08:00:00.000+01:00'),
    reponseDeTest(52, 'b1', true, '2026-03-06T08:00:00.000+01:00'),
    reponseDeTest(53, 'b1', true, '2026-03-02T11:00:00.000+01:00'),
    reponseDeTest(54, 'n1', true, '2026-03-02T11:30:00.000+01:00'),
    reponseDeTest(55, 'n1', true, '2026-02-20T11:30:00.000+01:00'),
  ];
  for (const rejeu of TROIS) {
    const { tenu, recalculees } = apresNouveaux(etatTenu(JOURNAL, rejeu), lot);
    expect(recalculees).toEqual(new Set(['a1', 'b1', 'n1']));
    egaleLeRejeuComplet(tenu, rejeu, [...JOURNAL, ...lot]);
  }
});

/** Un événement dont chaque lecture de l'unité se compte ; rien d'autre ne change. */
function piege(evenement: Evenement, lectures: { n: number }): Evenement {
  const { unite, ...reste } = evenement;
  return Object.defineProperty({ ...reste }, 'unite', {
    enumerable: true,
    get: () => {
      lectures.n += 1;
      return unite;
    },
  }) as Evenement;
}

it('une_reponse_ne_lit_aucune_reponse_d_une_autre_unite', () => {
  // Critère 1 : seules les réponses de l'unité répondue sont rejouées ; celles d'`a1` et d'`a2`,
  // piégées après le lancement, ne sont pas même lues.
  const lectures = { n: 0 };
  const journal = JOURNAL.map((e) => (e.unite === 'b1' ? e : piege(e, lectures)));
  const avant = etatTenu(journal, PAR_CHAPITRE);
  lectures.n = 0;
  const { tenu } = apresNouveaux(avant, [
    reponseDeTest(5, 'b1', true, '2026-03-05T09:00:00.000+01:00'),
  ]);
  expect(lectures.n).toBe(0);
  expect(tenu.etats.get('a1')).toBe(avant.etats.get('a1'));
});

it('une_reponse_a_une_unite_deja_vue_ne_refait_pas_l_ordre_des_cles', () => {
  // M11-D5 : une unité dont la première réponse ne change pas garde sa place sans que l'ordre se
  // refasse (`part` n'est pas lu) ; une unité neuve le refait.
  const parts: string[] = [];
  const espion: Rejeu = {
    ordonnanceur: PAR_CHAPITRE.ordonnanceur,
    part: (unite) => {
      parts.push(unite);
      return PAR_CHAPITRE.part(unite);
    },
  };
  const avant = etatTenu(JOURNAL, espion);
  const { tenu } = apresNouveaux(avant, [
    reponseDeTest(5, 'b1', true, '2026-03-05T09:00:00.000+01:00'),
  ]);
  expect(parts).toEqual([]);
  apresNouveaux(tenu, [reponseDeTest(13, 'a3', true, '2026-03-07T12:00:00.000+01:00')]);
  expect(new Set(parts)).toEqual(new Set(['a1', 'a2', 'a3', 'b1']));
});

const TARD = '2026-03-09T12:00:00.000+01:00';

it('une_annulation_retire_sa_reponse_et_ne_rejoue_que_son_unite', () => {
  const reste = JOURNAL.filter(({ id }) => id !== JOURNAL[2].id);
  for (const rejeu of TROIS) {
    const avant = etatTenu(JOURNAL, rejeu);
    const { tenu, recalculees } = apresNouveaux(avant, [annulationDeTest(9, JOURNAL[2], TARD)]);
    expect(recalculees).toEqual(new Set(['a1']));
    expect(ids(tenu.journal)).toEqual(ids(reste));
    expect(tenu.ids).toEqual(new Set(ids(reste)));
    expect(tenu.annulees).toEqual(new Set([JOURNAL[2].id]));
    expect(estUnJournalRange(tenu.journal)).toBe(true);
    egaleLeRejeuComplet(tenu, rejeu, reste);
    // La copie d'avant ne change pas.
    expect(ids(avant.journal)).toEqual(ids(JOURNAL));
    expect(avant.annulees.size).toBe(0);
    expect(tenu.etats.get('b1')).toBe(avant.etats.get('b1'));
  }
});

it('annuler_la_seule_reponse_d_une_unite_la_rend_neuve', () => {
  const { tenu, recalculees } = apresNouveaux(etatTenu(JOURNAL, FSRS), [
    annulationDeTest(9, JOURNAL[1], TARD),
  ]);
  expect(recalculees).toEqual(new Set(['b1']));
  for (const carte of [tenu.etats, tenu.fautes, tenu.parUnite]) expect(carte.has('b1')).toBe(false);
  egaleLeRejeuComplet(
    tenu,
    FSRS,
    JOURNAL.filter((e) => e.unite !== 'b1'),
  );
});

it('annuler_la_premiere_reponse_d_une_unite_refait_l_ordre', () => {
  const { tenu } = apresNouveaux(etatTenu(JOURNAL, LEITNER_SEUL), [
    annulationDeTest(9, JOURNAL[0], TARD),
  ]);
  expect(cles(tenu.etats)).toEqual(['b1', 'a1', 'a2']);
  egaleLeRejeuComplet(tenu, LEITNER_SEUL, JOURNAL.slice(1));
});

it('une_annulation_vaut_avant_sa_reponse_et_dans_le_meme_lot', () => {
  const annulation = annulationDeTest(9, JOURNAL[3], TARD);
  const trois = JOURNAL.slice(0, 3);
  const avant = apresNouveaux(etatTenu(trois, FSRS), [annulation]);
  expect(avant.recalculees.size).toBe(0);
  expect(avant.tenu.annulees).toEqual(new Set([JOURNAL[3].id]));
  const arrivee = apresNouveaux(avant.tenu, [JOURNAL[3]]);
  expect(arrivee.tenu).toBe(avant.tenu);
  egaleLeRejeuComplet(arrivee.tenu, FSRS, trois);

  const ensemble = apresNouveaux(etatTenu(trois, FSRS), [JOURNAL[3], annulation]);
  expect(ensemble.recalculees.size).toBe(0);
  egaleLeRejeuComplet(ensemble.tenu, FSRS, trois);
});

it('une_synchronisation_qui_relit_l_annulee_et_son_annulation_ne_refait_rien', () => {
  const annulation = annulationDeTest(9, JOURNAL[2], TARD);
  const { tenu } = apresNouveaux(etatTenu(JOURNAL, FSRS), [annulation]);
  const relu = apresNouveaux(tenu, [...JOURNAL, annulation]);
  expect(relu.tenu).toBe(tenu);
  expect(relu.recalculees.size).toBe(0);
});

it('l_annulation_d_un_pretest_ne_rejoue_rien', () => {
  const pretest = pretestDeTest(8, 'a1', false, '2026-03-01T12:00:00.000+01:00');
  const { tenu, recalculees } = apresNouveaux(etatTenu([pretest, ...JOURNAL], FSRS), [
    annulationDeTest(9, pretest, TARD),
  ]);
  expect(recalculees.size).toBe(0);
  expect(ids(tenu.journal)).toEqual(ids(JOURNAL));
  egaleLeRejeuComplet(tenu, FSRS, JOURNAL);
});

it('les_annulees_suivent_le_lancement_et_le_changement_de_rejeu', () => {
  const annulation = annulationDeTest(9, JOURNAL[2], TARD);
  const lance = etatTenu([...JOURNAL, annulation], LEITNER_SEUL);
  expect(lance.annulees).toEqual(new Set([JOURNAL[2].id]));
  const refait = pourLeRejeu(lance, FSRS);
  expect(refait.annulees).toEqual(lance.annulees);
  const reste = JOURNAL.filter(({ id }) => id !== JOURNAL[2].id);
  egaleLeRejeuComplet(refait, FSRS, reste);
  // Une réponse déjà annulée, relue par le lancement suivant, ne revient pas.
  egaleLeRejeuComplet(etatTenu(JOURNAL, FSRS, refait.annulees), FSRS, reste);
});
