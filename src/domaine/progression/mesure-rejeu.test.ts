import { expect, it } from 'vitest';
import { seuilDesRebelles } from '../cours/servi.js';
import { type Evenement, schemaEvenement } from '../journal/evenement.js';
import { jourDe } from '../journal/temps.js';
import { duesDuJour, sansLesEcartes } from '../seances/heute.js';
import { neuvesDuJour } from '../seances/neuves.js';
import { departDuPlanning } from '../seances/planning.js';
import { pretestDuJour } from '../seances/pretest.js';
import { revisionsDuJour } from '../seances/revisions.js';
import { etapeEnCours } from '../seances/semestre.js';
import { MODULES_INVENTES, NEUVES_INVENTEES } from './cours-invente.js';
import { apresNouveaux, etatTenu } from './etat-tenu.js';
import {
  CHAPITRE_INVENTE,
  COURS_INVENTE,
  journalInvente,
  uniteInventee,
} from './journal-invente.js';
import {
  contexteDeMesure,
  mediane,
  medianeDUneReponse,
  medianeDuRejeu,
  mesurerLaTaille,
  RYTHME_DE_MESURE,
  recalculDUneReponse,
  rejeuxDeMesure,
  reponseDePlus,
} from './mesure-rejeu.js';
import { reponduesLe, unitesRebelles } from './rebelles.js';

it('la_mediane_d_un_nombre_impair_est_la_valeur_du_milieu', () => {
  expect(mediane([9, 1, 5, 3, 7])).toBe(5);
});

it('la_mediane_d_un_nombre_pair_est_la_moyenne_des_deux_du_milieu', () => {
  expect(mediane([4, 1, 2, 3])).toBe(2.5);
});

it('la_mediane_du_rejeu_vient_de_l_horloge_injectee_et_rejoue_a_chaque_fois', () => {
  // Chaque rejeu lit l'horloge deux fois : au départ, puis à l'arrivée.
  const durees = [50, 10, 30];
  const lectures: number[] = [];
  let instant = 0;
  for (const duree of durees) {
    lectures.push(instant, instant + duree);
    instant += 1000;
  }
  let rang = 0;
  let rejeux = 0;

  const resultat = medianeDuRejeu(
    () => {
      rejeux++;
      return new Map();
    },
    [],
    3,
    () => lectures[rang++] as number,
  );

  expect(resultat).toBe(30);
  expect(rejeux).toBe(3);
});

it('la_mesure_d_une_taille_rend_une_duree_par_algorithme_sans_lire_l_horloge_reelle', () => {
  let t = 0;
  const maintenant = () => {
    t += 2;
    return t;
  };

  const resultat = mesurerLaTaille(200, { unites: 20, graine: 1, repetitions: 5, maintenant });

  expect(resultat).toEqual({
    rejeu: { leitner: 2, fsrs: 2, 'par-chapitre': 2 },
    vue: { leitner: 2, fsrs: 2, 'par-chapitre': 2 },
    neuve: { leitner: 2, fsrs: 2, 'par-chapitre': 2 },
  });
});

it('le_cours_invente_porte_les_unites_du_journal_et_son_planning', () => {
  const c = contexteDeMesure(20);

  expect(c.cours.unites).toHaveLength(20 + NEUVES_INVENTEES);
  expect(c.cours.unites.some((unite) => unite.sens === 'inverse')).toBe(false);
  for (const evenement of journalInvente(200, 20, 1)) {
    expect(c.cours.unitesConnues.has(evenement.unite)).toBe(true);
    expect(evenement.unite).not.toBe(uniteInventee(20));
  }
  expect(c.modules.get(uniteInventee(0))).toBe(CHAPITRE_INVENTE);
  expect(c.modules.get(uniteInventee(20))).toBe('chapitre-neuf');
  expect(MODULES_INVENTES).toEqual([CHAPITRE_INVENTE, 'chapitre-impair', 'chapitre-neuf']);
  expect(c.planning.etapes).toHaveLength(3);
  expect(
    etapeEnCours({ planning: c.planning, depart: '2026-09-03', examen: c.examen }, '2026-11-02')
      ?.genre,
  ).toBe('revision');
});

it('la_reponse_de_plus_suit_la_derniere_reponse_du_journal', () => {
  const j = journalInvente(200, 20, 1);
  const derniere = j.at(-1);
  if (derniere === undefined) throw new Error('journal vide');

  const r = reponseDePlus(j, 'm0000003');

  expect(r.unite).toBe('m0000003');
  expect(Date.parse(r.repondu_a)).toBe(Date.parse(derniere.repondu_a) + 60_000);
  expect(r.type).toBe('reponse');
  expect(r.type === 'reponse' && r.resultat).toEqual({ juste: true });
  expect(r.cours).toBe(COURS_INVENTE);
  expect(r.appareil).toBe(derniere.appareil);
  expect(j.some((e) => e.id === r.id)).toBe(false);
  expect(schemaEvenement.safeParse(r).success).toBe(true);
});

it('une_reponse_de_plus_a_un_journal_vide_est_refusee', () => {
  expect(() => reponseDePlus([], 'm0000003')).toThrow(new RangeError('Le journal est vide.'));
});

// La graine et l'unité sont trouvées une fois (boucle jetable), et écrites en dur : après la réponse,
// les rebelles, les écartés, les dues, les neuves et les révisions ne sont pas nuls, et les dues
// diffèrent avec et sans les écartés (un rebelle fautif plus tôt le même jour reste dû). Sans cela,
// retirer `sansLesEcartes` des posables ne changerait aucun compte.
const GRAINE_REBELLE = 2;
const UNITE_REBELLE = 'm0000000';

it('le_recalcul_d_une_reponse_passe_par_chaque_calcul_de_l_ecran', () => {
  const c = contexteDeMesure(25);
  const j = journalInvente(600, 20, GRAINE_REBELLE);
  const tenu = etatTenu(j, rejeuxDeMesure().fsrs);
  const r = reponseDePlus(j, UNITE_REBELLE);

  const recalcul = recalculDUneReponse(c, tenu, r);

  const apres = recalcul.apres.tenu;
  const jour = jourDe(r.repondu_a);
  const rebelles = unitesRebelles(c.posables, apres.fautes, seuilDesRebelles(c.cours.cours));
  const repondues = reponduesLe(apres.journal, jour);
  const ecartes = new Set([...rebelles].filter((id) => repondues.has(id)));
  const posables = sansLesEcartes(c.posables, ecartes);
  const planning = { planning: c.planning, depart: recalcul.depart, examen: c.examen };
  const neuves = neuvesDuJour(
    c.cours,
    posables,
    { etats: apres.etats, evenements: apres.journal, aujourdhui: jour },
    { chapitre: 'tous', sens: 'mix' },
    RYTHME_DE_MESURE,
    planning,
  );
  const revisions = sansLesEcartes(
    revisionsDuJour(
      c.posables,
      c.modules,
      { etats: apres.etats, evenements: apres.journal, aujourdhui: jour },
      planning,
    ),
    ecartes,
  );

  expect(recalcul.rebelles).toBe(rebelles.size);
  expect(recalcul.ecartes).toBe(ecartes.size);
  expect(recalcul.depart).toBe(departDuPlanning(apres.journal, jour));
  expect(recalcul.depart).toBe(jourDe(j[0]?.repondu_a ?? ''));
  expect(recalcul.dues).toBe(duesDuJour(posables, apres.etats, jour).length);
  expect(recalcul.neuves).toBe(neuves.candidates.length);
  expect(recalcul.revisions).toBe(revisions.length);
  expect(recalcul.pretest).toBe(
    pretestDuJour(c.planning, recalcul.depart, jour, c.cours.unites, apres.etats, apres.journal) !==
      undefined,
  );
  expect(recalcul.pretest).toBe(true);
  for (const compte of [
    recalcul.rebelles,
    recalcul.ecartes,
    recalcul.dues,
    recalcul.neuves,
    recalcul.revisions,
  ]) {
    expect(compte).toBeGreaterThan(0);
  }
  expect(recalcul.dues).toBeLessThan(duesDuJour(c.posables, apres.etats, jour).length);
});

it('la_mediane_d_une_reponse_part_toujours_de_la_meme_copie', () => {
  const c = contexteDeMesure(20);
  const j = journalInvente(200, 20, 1);
  const tenu = etatTenu(j, rejeuxDeMesure().fsrs);
  const r = reponseDePlus(j, 'm0000003');
  const horloge = [0, 5, 10, 13, 20, 24];
  let rang = 0;
  const vus: { recalculees: number; longueur: number }[] = [];

  const resultat = medianeDUneReponse(c, tenu, r, {
    repetitions: 3,
    maintenant: () => horloge[rang++] as number,
    surReponse: (recalcul) =>
      vus.push({
        recalculees: recalcul.apres.recalculees.size,
        longueur: recalcul.apres.tenu.journal.length,
      }),
  });

  expect(resultat).toBe(4);
  expect(vus).toEqual([
    { recalculees: 1, longueur: j.length + 1 },
    { recalculees: 1, longueur: j.length + 1 },
    { recalculees: 1, longueur: j.length + 1 },
  ]);
  expect(tenu.ids.has(r.id)).toBe(false);
  expect(tenu.journal).toHaveLength(j.length);
});

it('la_reponse_de_plus_ne_recalcule_que_son_unite', () => {
  const j = journalInvente(200, 20, 1);
  const derniere = j.at(-1);
  if (derniere === undefined) throw new Error('journal vide');
  for (const rejeu of Object.values(rejeuxDeMesure())) {
    const tenu = etatTenu(j, rejeu);

    const vue = apresNouveaux(tenu, [reponseDePlus(j, derniere.unite)]);
    expect(vue.recalculees).toEqual(new Set([derniere.unite]));
    expect(vue.tenu.etats.size).toBe(tenu.etats.size);

    const neuve = apresNouveaux(tenu, [reponseDePlus(j, uniteInventee(20))]);
    expect(neuve.recalculees).toEqual(new Set(['m0000020']));
    expect(neuve.tenu.etats.size).toBe(tenu.etats.size + 1);
    expect([...neuve.tenu.etats.keys()]).toEqual([
      ...rejeu.ordonnanceur(neuve.tenu.journal).keys(),
    ]);
  }
});

it('la_mesure_d_une_taille_chronometre_une_carte_vue_puis_une_carte_neuve', () => {
  const repetitions = 2;
  const j = journalInvente(200, 20, 1);
  const vue = j.at(-1)?.unite;
  const appels: { recalculees: ReadonlySet<string>; cles: string[]; journal: Evenement[] }[] = [];

  mesurerLaTaille(200, {
    unites: 20,
    graine: 1,
    repetitions,
    maintenant: () => 0,
    surReponse: ({ apres }) =>
      appels.push({
        recalculees: apres.recalculees,
        cles: [...apres.tenu.etats.keys()],
        journal: [...apres.tenu.journal],
      }),
  });

  const rejeux = Object.values(rejeuxDeMesure());
  expect(appels).toHaveLength(rejeux.length * 2 * repetitions);
  rejeux.forEach((rejeu, rang) => {
    const siens = appels.slice(rang * 2 * repetitions, (rang + 1) * 2 * repetitions);
    for (const appel of siens.slice(0, repetitions)) {
      expect(appel.recalculees).toEqual(new Set([vue]));
    }
    for (const appel of siens.slice(repetitions)) {
      expect(appel.recalculees).toEqual(new Set(['m0000020']));
      expect(appel.cles).toEqual([...rejeu.ordonnanceur(appel.journal).keys()]);
    }
  });
});

it('le_journal_mesure_est_celui_de_la_graine', () => {
  const vus: number[] = [];
  mesurerLaTaille(150, {
    unites: 10,
    graine: 4,
    repetitions: 1,
    maintenant: () => 0,
    surJournal: (journal) => vus.push(journal.length),
  });

  expect(vus).toEqual([150]);
  expect(journalInvente(150, 10, 4)).toHaveLength(150);
});

it('la_mesure_d_une_taille_range_chaque_mediane_a_sa_place', () => {
  // Une horloge dont la k-ième mesure dure k ms : chaque médiane dit de quelle mesure elle vient
  // (par algorithme, le rejeu complet, puis la carte déjà vue, puis la carte neuve).
  let lectures = 0;
  let t = 0;
  const maintenant = () => {
    lectures += 1;
    if (lectures % 2 === 0) t += lectures / 2;
    return t;
  };

  const resultat = mesurerLaTaille(200, { unites: 20, graine: 1, repetitions: 1, maintenant });

  expect(resultat).toEqual({
    rejeu: { leitner: 1, fsrs: 4, 'par-chapitre': 7 },
    vue: { leitner: 2, fsrs: 5, 'par-chapitre': 8 },
    neuve: { leitner: 3, fsrs: 6, 'par-chapitre': 9 },
  });
});

it('le_rejeu_complet_de_chaque_colonne_est_celui_de_son_algorithme', () => {
  // x7 : chaque algorithme rejoue le journal complet par son propre ordonnanceur.
  const vus: { algorithme: string; cles: string[] }[] = [];
  let journal: readonly Evenement[] = [];

  mesurerLaTaille(150, {
    unites: 10,
    graine: 3,
    repetitions: 1,
    maintenant: () => 0,
    surJournal: (j) => {
      journal = j;
    },
    surRejeu: (algorithme, etats) => vus.push({ algorithme, cles: [...etats.keys()] }),
  });

  expect(vus.map((v) => v.algorithme)).toEqual(['leitner', 'fsrs', 'par-chapitre']);
  const rejeux = rejeuxDeMesure();
  for (const { algorithme, cles } of vus) {
    expect(cles).toEqual([
      ...rejeux[algorithme as keyof typeof rejeux].ordonnanceur(journal).keys(),
    ]);
  }
});

it('le_crochet_du_rejeu_ne_change_pas_ce_que_l_horloge_lit', () => {
  // Le crochet s'appelle après la lecture de l'horloge : il n'entre pas dans la durée.
  const evenements: string[] = [];
  mesurerLaTaille(100, {
    unites: 10,
    graine: 1,
    repetitions: 1,
    maintenant: () => {
      evenements.push('horloge');
      return 0;
    },
    surRejeu: () => evenements.push('crochet'),
  });
  expect(evenements.slice(0, 3)).toEqual(['horloge', 'horloge', 'crochet']);
});
