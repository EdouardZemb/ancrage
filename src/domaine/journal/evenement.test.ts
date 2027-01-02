import { expect, it, vi } from 'vitest';
import {
  absenceDeTest,
  annulationDeTest,
  cocheDeTest,
  decalageDeTest,
  ouvertureDeTest,
  reponseDeTest,
  serieDeTest,
  tempsPrevuDeTest,
} from '../evenements.fixture.js';
import { NIVEAUX_HAUTS } from '../niveaux.js';
import {
  comparerPositions,
  creerIdEvenement,
  type Evenement,
  estDeLaProgression,
  estPretest,
  estUneSerie,
  estUnJournalRange,
  fusionnerEvenements,
  horsDesRevisions,
  MODE_ANTICIPEE,
  MODE_PRETEST,
  MODES_DE_REPONSE,
  MODES_DE_REVISION,
  placerDansLeJournal,
  progressionDe,
  rangerLeJournal,
  reponsesAnnulees,
  retirerDuJournal,
  schemaEvenement,
  trierEvenements,
  VERSION_EVENEMENT,
  vitessesDeLaCarte,
} from './evenement.js';
import { horodatage } from './temps.js';

/*
 * NE PAS METTRE DE `describe` DANS CE FICHIER : voir le commentaire de `../acces.test.ts` (Stryker
 * ne retrouve pas un test placé dans une suite).
 *
 * Données factices, écrites à la main (invariant 7).
 */

const CARTE = 'abcd1234';
const COURS = 'cm5r8t23';
const APPAREIL = '4b3f0a52-7c1e-4d68-9a21-5e8f6c0d3b17';

const REPONSE: Evenement = {
  id: '01929f3a-5b3c-7000-8000-000000000001',
  cours: COURS,
  unite: CARTE,
  type: 'reponse',
  resultat: { juste: true },
  repondu_a: '2026-10-17T08:15:30.250+02:00',
  appareil: APPAREIL,
  v: 1,
};

const EXAMEN: Evenement = {
  ...REPONSE,
  id: '01929f3a-5b3c-7000-8000-000000000002',
  unite: 'exam0001',
  type: 'examen',
  resultat: { points: 18, questions: 24, note: 4.5, minutes: 12, chapitres: 3 },
};

/** Un événement de réponse valide, dont on remplace des champs. */
function reponse(champs: Record<string, unknown> = {}): unknown {
  return { ...REPONSE, ...champs };
}

/** Un événement d'examen valide, dont on remplace des champs du résultat. */
function examen(resultat: Record<string, unknown> = {}): unknown {
  return { ...EXAMEN, resultat: { ...EXAMEN.resultat, ...resultat } };
}

function accepte(valeur: unknown): boolean {
  return schemaEvenement.safeParse(valeur).success;
}

/** Les cas refusés : le nom dit pourquoi, il sert de message en cas d'échec du test. */
function toutRefuse(cas: [string, unknown][]): void {
  for (const [nom, valeur] of cas) expect(accepte(valeur), nom).toBe(false);
}

it('evenement_valide_accepte', () => {
  expect(VERSION_EVENEMENT).toBe(1);
  expect(schemaEvenement.parse(REPONSE)).toEqual(REPONSE);
  expect(schemaEvenement.parse(EXAMEN)).toEqual(EXAMEN);

  // L'unité d'une carte lue à l'envers, un faux, un décalage négatif, tout l'alphabet des
  // identifiants.
  expect(accepte(reponse({ unite: `${CARTE}:inverse` }))).toBe(true);
  expect(accepte(reponse({ resultat: { juste: false } }))).toBe(true);
  expect(accepte(reponse({ repondu_a: '2026-10-17T23:30:00.000-04:00' }))).toBe(true);
  expect(accepte(reponse({ repondu_a: '2028-02-29T00:00:00.000+00:00' }))).toBe(true);
  expect(accepte(reponse({ unite: '01234567', cours: '89abcdef' }))).toBe(true);
  expect(accepte(reponse({ unite: 'ghjkmnpq', cours: 'rstvwxyz' }))).toBe(true);

  // Un id fabriqué par `creerIdEvenement`.
  const id = creerIdEvenement(Date.UTC(2026, 9, 17), new Uint8Array(10).fill(0xab));
  expect(accepte(reponse({ id }))).toBe(true);
});

it('le_mode_d_une_reponse_est_facultatif_et_ferme', () => {
  // La liste de M3-P2, dans son ordre : un mode ajouté ou retiré change le format du journal.
  const gestes = [
    'retournee',
    'saisie',
    'corrigee',
    'choix',
    'assemblage',
    'pointage',
    'association',
    'montree',
    'lecture',
    'ecoutee',
  ];
  expect(MODES_DE_REVISION).toEqual(gestes);
  expect(MODE_PRETEST).toBe('pretest');
  expect(MODE_ANTICIPEE).toBe('anticipee');
  // Le mode d'un pré-test (ADR-0014) vient après les gestes ; celui d'une réponse anticipée
  // (ADR-0015), après lui.
  expect(MODES_DE_REPONSE).toEqual([...gestes, 'pretest', 'anticipee']);
  // Sans mode, accepté, et rendu sans la clé.
  expect(schemaEvenement.parse(REPONSE)).not.toHaveProperty('mode');
  // Avec chacun des modes, accepté, et conservé.
  for (const mode of MODES_DE_REPONSE) {
    const evenement = reponse({ resultat: { juste: false, mode } });
    expect(accepte(evenement), mode).toBe(true);
    expect(schemaEvenement.parse(evenement)).toEqual(evenement);
  }
  toutRefuse([
    ['un mode inconnu', reponse({ resultat: { juste: true, mode: 'devinee' } })],
    ['un mode vide', reponse({ resultat: { juste: true, mode: '' } })],
    ["un mode qui n'est pas un texte", reponse({ resultat: { juste: true, mode: 1 } })],
    ['un mode en majuscules', reponse({ resultat: { juste: true, mode: 'Saisie' } })],
    [
      'un mode et une autre clé',
      reponse({ resultat: { juste: true, mode: 'saisie', saisie: 'x' } }),
    ],
    ['un mode seul, sans juste', reponse({ resultat: { mode: 'saisie' } })],
    ["un mode dans le résultat d'un examen", examen({ mode: 'saisie' })],
  ]);
  // Le format n'a pas changé : un serveur d'avant refuserait tout autre `v`.
  expect(accepte(reponse({ v: 2, resultat: { juste: true, mode: 'saisie' } }))).toBe(false);
});

it('le_niveau_d_une_reponse_est_facultatif_et_ferme', () => {
  expect(NIVEAUX_HAUTS).toEqual(['discerner', 'expliquer', 'transferer']);
  // Absent, c'est la définition : la clé ne s'invente pas.
  expect(schemaEvenement.parse(REPONSE)).toEqual(REPONSE);
  for (const niveau of NIVEAUX_HAUTS) {
    const evenement = reponse({ resultat: { juste: true, mode: 'montree', niveau } });
    expect(schemaEvenement.parse(evenement)).toEqual(evenement);
  }
  toutRefuse([
    [
      'la définition, qui ne s’écrit pas',
      reponse({ resultat: { juste: true, niveau: 'retenir' } }),
    ],
    ['un niveau inconnu', reponse({ resultat: { juste: true, niveau: 'savoir' } })],
    ['un niveau en nombre', reponse({ resultat: { juste: true, niveau: 2 } })],
    ["un niveau dans le résultat d'un examen", examen({ niveau: 'expliquer' })],
  ]);
});

it('la_vitesse_d_une_serie_est_facultative_entiere_et_bornee', () => {
  for (const vitesse of [0, 1, 30, 239, 240]) {
    const evenement = reponse({ resultat: { juste: vitesse >= 30, mode: 'choix', vitesse } });
    expect(schemaEvenement.parse(evenement)).toEqual(evenement);
    expect(estUneSerie(schemaEvenement.parse(evenement) as Evenement)).toBe(true);
  }
  expect(estUneSerie(schemaEvenement.parse(REPONSE) as Evenement)).toBe(false);
  // Un examen n'est pas une série.
  expect(estUneSerie(schemaEvenement.parse(examen()) as Evenement)).toBe(false);
  toutRefuse([
    [
      'une vitesse au-dessus de la borne',
      reponse({ resultat: { juste: true, mode: 'choix', vitesse: 241 } }),
    ],
    ['une vitesse négative', reponse({ resultat: { juste: false, mode: 'choix', vitesse: -1 } })],
    ['une vitesse à virgule', reponse({ resultat: { juste: true, mode: 'choix', vitesse: 30.5 } })],
    ['une vitesse en texte', reponse({ resultat: { juste: true, mode: 'choix', vitesse: '30' } })],
    ['une vitesse sans mode', reponse({ resultat: { juste: true, vitesse: 30 } })],
    [
      'une vitesse dans un autre mode',
      reponse({ resultat: { juste: true, mode: 'saisie', vitesse: 30 } }),
    ],
    [
      'une vitesse à un niveau haut',
      reponse({ resultat: { juste: true, mode: 'choix', niveau: 'discerner', vitesse: 30 } }),
    ],
    ["une vitesse dans le résultat d'un examen", examen({ vitesse: 30 })],
  ]);
});

it('une_reponse_pretest_est_acceptee_et_conservee_juste_comme_fausse', () => {
  for (const juste of [true, false]) {
    const evenement = reponse({ resultat: { juste, mode: 'pretest' } });
    expect(accepte(evenement), String(juste)).toBe(true);
    expect(schemaEvenement.parse(evenement)).toEqual(evenement);
  }
});

it('est_pretest_ne_vaut_que_pour_une_reponse_de_ce_mode', () => {
  const lu = (valeur: unknown) => schemaEvenement.parse(valeur) as Evenement;
  expect(estPretest(lu(reponse({ resultat: { juste: true, mode: 'pretest' } })))).toBe(true);
  expect(estPretest(lu(reponse({ resultat: { juste: false, mode: 'pretest' } })))).toBe(true);
  expect(estPretest(lu(REPONSE))).toBe(false);
  for (const mode of MODES_DE_REVISION) {
    expect(estPretest(lu(reponse({ resultat: { juste: true, mode } }))), mode).toBe(false);
  }
  expect(estPretest(lu(EXAMEN))).toBe(false);
});

it('une_reponse_anticipee_est_acceptee_et_conservee_juste_comme_fausse', () => {
  for (const juste of [true, false]) {
    const evenement = reponse({ resultat: { juste, mode: 'anticipee' } });
    expect(accepte(evenement), String(juste)).toBe(true);
    expect(schemaEvenement.parse(evenement)).toEqual(evenement);
  }
  // Une réponse anticipée n'est pas un pré-test : le pré-test ne lit que les siens.
  const lue = reponse({ resultat: { juste: true, mode: 'anticipee' } }) as unknown as Evenement;
  expect(estPretest(lue)).toBe(false);
});

it('hors_des_revisions_vaut_pour_pretest_et_anticipee_et_pour_eux_seuls', () => {
  const lu = (valeur: unknown) => schemaEvenement.parse(valeur) as Evenement;
  for (const mode of ['pretest', 'anticipee']) {
    for (const juste of [true, false]) {
      expect(horsDesRevisions(lu(reponse({ resultat: { juste, mode } }))), mode).toBe(true);
    }
  }
  expect(horsDesRevisions(lu(REPONSE))).toBe(false);
  for (const mode of MODES_DE_REVISION) {
    expect(horsDesRevisions(lu(reponse({ resultat: { juste: false, mode } }))), mode).toBe(false);
  }
  expect(horsDesRevisions(lu(EXAMEN))).toBe(false);
});

it('un_examen_qui_porterait_un_mode_n_est_ni_un_pretest_ni_hors_des_revisions', () => {
  for (const mode of [MODE_PRETEST, MODE_ANTICIPEE]) {
    const examen = { ...EXAMEN, resultat: { ...EXAMEN.resultat, mode } } as Evenement;
    expect(estPretest(examen), mode).toBe(false);
    expect(horsDesRevisions(examen), mode).toBe(false);
  }
});

const absence = (resultat: unknown) => ({
  ...absenceDeTest(COURS, 1, '2026-12-26T14:00:00.000+01:00'),
  resultat,
});

it('une_absence_annonce_un_jour_libre_une_pause_les_deux_ou_rien', () => {
  const pause = { du: '2026-12-28', au: '2027-01-10' };
  for (const resultat of [
    { libre: 1, pause: null },
    { libre: 7, pause },
    { libre: null, pause: { du: '2026-12-28', au: '2026-12-28' } },
    { libre: null, pause: null },
  ]) {
    const evenement = absence(resultat);
    expect(schemaEvenement.parse(evenement)).toStrictEqual(evenement);
  }
});

it('une_absence_mal_reglee_est_refusee', () => {
  for (const resultat of [
    {},
    { libre: 7 },
    { pause: null },
    { libre: 0, pause: null },
    { libre: 8, pause: null },
    { libre: 1.5, pause: null },
    { libre: '7', pause: null },
    { libre: 7, pause: null, note: 'x' },
    // Quinze jours, une pause à l'envers, un jour qui n'existe pas, une clé en trop ou en moins.
    { libre: null, pause: { du: '2026-12-28', au: '2027-01-11' } },
    { libre: null, pause: { du: '2026-12-28', au: '2026-12-27' } },
    { libre: null, pause: { du: '2027-02-28', au: '2027-02-30' } },
    { libre: null, pause: { du: '2026-11-31', au: '2026-12-02' } },
    { libre: null, pause: { du: '2026-12-28' } },
    { libre: null, pause: { du: '2026-12-28', au: '2026-12-29', motif: 'x' } },
    { juste: true },
  ]) {
    expect(schemaEvenement.safeParse(absence(resultat)).success, JSON.stringify(resultat)).toBe(
      false,
    );
  }
});

it('une_annulation_nomme_une_reponse_et_rien_d_autre', () => {
  const annulation = annulationDeTest(3, REPONSE, '2026-10-17T08:15:32.000+02:00');
  expect(schemaEvenement.parse(annulation)).toStrictEqual(annulation);
  for (const resultat of [
    {},
    { reponse: '' },
    { reponse: null },
    { reponse: CARTE },
    // Un UUID d'une autre version, un identifiant en majuscules, une clé de plus.
    { reponse: APPAREIL },
    { reponse: '01929F3A-5B3C-7000-8000-00000000000A' },
    { reponse: REPONSE.id, motif: 'x' },
    { juste: true },
  ]) {
    expect(
      schemaEvenement.safeParse({ ...annulation, resultat }).success,
      JSON.stringify(resultat),
    ).toBe(false);
  }
});

it('une_coche_dit_si_l_objectif_est_atteint_et_rien_d_autre', () => {
  for (const atteint of [true, false]) {
    const coche = cocheDeTest(COURS, 3, CARTE, REPONSE.repondu_a, atteint);
    expect(schemaEvenement.parse(coche)).toStrictEqual(coche);
  }
  const coche = cocheDeTest(COURS, 3, CARTE, REPONSE.repondu_a);
  for (const resultat of [{}, { atteint: 'oui' }, { atteint: true, note: 1 }, { juste: true }]) {
    expect(
      schemaEvenement.safeParse({ ...coche, resultat }).success,
      JSON.stringify(resultat),
    ).toBe(false);
  }
});

it('un_decalage_porte_la_liste_entiere_et_ses_bornes', () => {
  const un = { depuis: '2026-10-17', semaines: 1 };
  const decalage = (resultat: unknown) => ({
    ...decalageDeTest(COURS, 3, REPONSE.repondu_a, []),
    resultat,
  });
  for (const decalages of [[], [un], [un, { ...un, semaines: 4 }], Array(12).fill(un)]) {
    const evenement = decalage({ decalages });
    expect(schemaEvenement.parse(evenement)).toStrictEqual(evenement);
  }
  for (const resultat of [
    {},
    { decalages: null },
    { decalages: [{ ...un, semaines: 0 }] },
    { decalages: [{ ...un, semaines: 5 }] },
    { decalages: [{ ...un, semaines: 1.5 }] },
    { decalages: [{ ...un, depuis: '2026-02-30' }] },
    { decalages: [{ depuis: un.depuis }] },
    { decalages: [{ ...un, motif: 'x' }] },
    { decalages: Array(13).fill(un) },
    { decalages: [un], motif: 'x' },
  ]) {
    expect(schemaEvenement.safeParse(decalage(resultat)).success, JSON.stringify(resultat)).toBe(
      false,
    );
  }
});

it('une_ouverture_porte_son_jour_et_rien_d_autre', () => {
  const ouverture = ouvertureDeTest(COURS, 3, CARTE, '2026-10-17');
  expect(schemaEvenement.parse(ouverture)).toStrictEqual(ouverture);
  for (const resultat of [
    {},
    { depuis: '2026-02-30' },
    { depuis: null },
    { depuis: '2026-10-17', fin: 'x' },
  ]) {
    expect(
      schemaEvenement.safeParse({ ...ouverture, resultat }).success,
      JSON.stringify(resultat),
    ).toBe(false);
  }
});

it('le_temps_prevu_tient_dans_ses_bornes_ou_n_est_pas_choisi', () => {
  const prevu = tempsPrevuDeTest(COURS, 3, REPONSE.repondu_a, 30);
  for (const minutes of [null, 5, 22, 240]) {
    const evenement = { ...prevu, resultat: { minutes } };
    expect(schemaEvenement.parse(evenement)).toStrictEqual(evenement);
  }
  for (const resultat of [
    {},
    { minutes: 4 },
    { minutes: 241 },
    { minutes: 7.5 },
    { minutes: 30, motif: 'x' },
  ]) {
    expect(
      schemaEvenement.safeParse({ ...prevu, resultat }).success,
      JSON.stringify(resultat),
    ).toBe(false);
  }
});

it('un_examen_peut_nommer_son_palier', () => {
  const nommer = (palier: unknown) => ({
    ...EXAMEN,
    resultat: { ...EXAMEN.resultat, palier },
  });
  expect(schemaEvenement.parse(nommer(CARTE))).toStrictEqual(nommer(CARTE));
  for (const palier of ['', 'un palier', null, `${CARTE}:inverse`]) {
    expect(schemaEvenement.safeParse(nommer(palier)).success, String(palier)).toBe(false);
  }
});

it('seuls_une_reponse_et_un_examen_sont_de_la_progression', () => {
  expect(estDeLaProgression(REPONSE)).toBe(true);
  expect(estDeLaProgression(EXAMEN)).toBe(true);
  expect(estDeLaProgression(absenceDeTest(COURS, 1, REPONSE.repondu_a))).toBe(false);
  expect(estDeLaProgression(annulationDeTest(3, REPONSE, REPONSE.repondu_a))).toBe(false);
  expect(estDeLaProgression(cocheDeTest(COURS, 3, CARTE, REPONSE.repondu_a))).toBe(false);
  expect(estDeLaProgression(decalageDeTest(COURS, 3, REPONSE.repondu_a, []))).toBe(false);
  expect(estDeLaProgression(ouvertureDeTest(COURS, 3, CARTE, '2026-10-17'))).toBe(false);
  expect(estDeLaProgression(tempsPrevuDeTest(COURS, 3, REPONSE.repondu_a, 30))).toBe(false);
  // Le type d'une version à venir, qu'un appareil range sans le valider.
  const aVenir = { ...REPONSE, type: 'a-venir' } as unknown as Evenement;
  expect(estDeLaProgression(aVenir)).toBe(false);
});

it('les_reponses_annulees_sont_celles_que_nomme_une_annulation', () => {
  const annulation = annulationDeTest(3, REPONSE, REPONSE.repondu_a);
  expect(reponsesAnnulees([REPONSE, EXAMEN])).toEqual(new Set());
  expect(reponsesAnnulees([annulation, REPONSE, { ...annulation, id: EXAMEN.id }])).toEqual(
    new Set([REPONSE.id]),
  );
});

it('la_progression_ecarte_ce_qui_est_annule_ou_n_en_est_pas', () => {
  const absence = absenceDeTest(COURS, 4, REPONSE.repondu_a);
  const annulation = annulationDeTest(3, REPONSE, REPONSE.repondu_a);
  // Dans les deux ordres d'arrivée.
  expect(progressionDe([REPONSE, EXAMEN, absence, annulation])).toEqual([EXAMEN]);
  expect(progressionDe([annulation, absence, EXAMEN, REPONSE])).toEqual([EXAMEN]);
  // L'unité n'entre pas dans la règle : seul l'identifiant désigne la réponse.
  expect(progressionDe([REPONSE, { ...annulation, unite: 'zzzz9999' }])).toEqual([]);
  // Une annulation connue d'avant vaut pour ce qui arrive.
  expect(progressionDe([REPONSE, EXAMEN], new Set([REPONSE.id]))).toEqual([EXAMEN]);
});

it('une_annulation_sans_cible_ou_qui_ne_vise_pas_une_reponse_ne_fait_rien', () => {
  const autre = reponseDeTest(9, CARTE, true, REPONSE.repondu_a);
  const surLExamen = annulationDeTest(3, EXAMEN, REPONSE.repondu_a);
  const surLAnnulation = annulationDeTest(4, { ...REPONSE, id: surLExamen.id }, REPONSE.repondu_a);
  expect(progressionDe([REPONSE, annulationDeTest(5, autre, REPONSE.repondu_a)])).toEqual([
    REPONSE,
  ]);
  expect(progressionDe([EXAMEN, surLExamen, surLAnnulation])).toEqual([EXAMEN]);
  // Annuler une annulation ne rend pas la réponse.
  const annulation = annulationDeTest(6, REPONSE, REPONSE.repondu_a);
  const defaite = annulationDeTest(7, { ...REPONSE, id: annulation.id }, REPONSE.repondu_a);
  expect(progressionDe([REPONSE, annulation, defaite])).toEqual([]);
});

it('la_progression_rend_le_meme_tableau_quand_rien_n_en_sort', () => {
  const journal = rangerLeJournal([REPONSE, EXAMEN]);
  expect(progressionDe(journal)).toBe(journal);
});

it('retirer_du_journal_rend_un_journal_range_sans_ces_evenements', () => {
  const autre = reponseDeTest(9, CARTE, false, '2026-10-18T08:00:00.000+02:00');
  const journal = rangerLeJournal([autre, REPONSE, EXAMEN]);
  const sans = retirerDuJournal(journal, new Set([REPONSE.id]));
  expect(sans).toEqual(journal.filter(({ id }) => id !== REPONSE.id));
  expect(sans).toHaveLength(2);
  expect(estUnJournalRange(sans)).toBe(true);
  expect(journal).toHaveLength(3);
  expect(retirerDuJournal(journal, new Set())).toBe(journal);
  expect(() => retirerDuJournal([REPONSE], new Set([REPONSE.id]))).toThrow(
    new RangeError("Le journal n'est pas rangé."),
  );
});

it('champ_personne_refuse', () => {
  toutRefuse([
    ['personne', reponse({ personne: 'p0000001' })],
    ['recu_a', reponse({ recu_a: '2026-10-17T08:15:31.000+02:00' })],
    ['un champ inconnu', reponse({ saisie: 'Herz' })],
    ['un champ inconnu dans le résultat', reponse({ resultat: { juste: true, saisie: 'Herz' } })],
    ['un champ inconnu dans un examen', examen({ saisie: 'Herz' })],
  ]);
});

it('champs_manquants_ou_mal_types_refuses', () => {
  const sans = (champ: string): unknown => {
    const { [champ]: _retire, ...reste } = REPONSE as unknown as Record<string, unknown>;
    return reste;
  };
  toutRefuse([
    ['id absent', sans('id')],
    ['cours absent', sans('cours')],
    ['unite absente', sans('unite')],
    ['type absent', sans('type')],
    ['resultat absent', sans('resultat')],
    ['repondu_a absent', sans('repondu_a')],
    ['appareil absent', sans('appareil')],
    ['v absent', sans('v')],
    ['v vaut 2', reponse({ v: 2 })],
    ['v vaut "1"', reponse({ v: '1' })],
    ['type inconnu', reponse({ type: 'abandon' })],
    ['pas un objet', 'reponse'],
    ['null', null],
    ['un tableau', [REPONSE]],
    ["juste n'est pas un booléen", reponse({ resultat: { juste: 1 } })],
    ['juste absent', reponse({ resultat: {} })],
    ["un résultat d'examen sur une réponse", reponse({ resultat: EXAMEN.resultat })],
    ['un résultat de réponse sur un examen', { ...EXAMEN, resultat: { juste: true } }],
  ]);
});

it('cours_et_unite_au_format_des_identifiants', () => {
  toutRefuse([
    ['cours trop court', reponse({ cours: 'cm5r8t2' })],
    ['cours trop long', reponse({ cours: 'cm5r8t234' })],
    ['cours en majuscules', reponse({ cours: 'CM5R8T23' })],
    ['cours avec un i', reponse({ cours: 'cm5r8t2i' })],
    ['cours avec un espace', reponse({ cours: 'cm5r8 23' })],
    ["cours précédé d'un retour à la ligne", reponse({ cours: `\n${COURS}` })],
    ["cours suivi d'un retour à la ligne", reponse({ cours: `${COURS}\n` })],
    ['cours vide', reponse({ cours: '' })],
    ['unite trop courte', reponse({ unite: 'abcd123' })],
    ['unite trop longue', reponse({ unite: 'abcd12345' })],
    ['unite en majuscules', reponse({ unite: 'ABCD1234' })],
    ['unite avec un u', reponse({ unite: 'abcd123u' })],
    ['unite vide', reponse({ unite: '' })],
    ['unite : sens inverse seul', reponse({ unite: ':inverse' })],
    ['unite : suffixe sans identifiant', reponse({ unite: 'inverse' })],
    ['unite : deux points seuls', reponse({ unite: `${CARTE}:` })],
    ['unite : suffixe inconnu', reponse({ unite: `${CARTE}:direct` })],
    ['unite : suffixe en majuscule', reponse({ unite: `${CARTE}:Inverse` })],
    ['unite : suffixe prolongé', reponse({ unite: `${CARTE}:inverses` })],
    ['unite : suffixe doublé', reponse({ unite: `${CARTE}:inverse:inverse` })],
    ['unite : identifiant trop long avant le suffixe', reponse({ unite: `${CARTE}x:inverse` })],
    ['unite : identifiant trop court avant le suffixe', reponse({ unite: 'abcd123:inverse' })],
    ['unite : suffixe sans deux points', reponse({ unite: `${CARTE}inverse` })],
    ["unite : suffixe suivi d'un retour à la ligne", reponse({ unite: `${CARTE}:inverse\n` })],
    ['unite : pas un texte', reponse({ unite: 12345678 })],
  ]);
});

it('id_non_v7_refuse', () => {
  toutRefuse([
    ['uuid v4', reponse({ id: '4b3f0a52-7c1e-4d68-9a21-5e8f6c0d3b17' })],
    ['version 6', reponse({ id: '01929f3a-5b3c-6000-8000-000000000001' })],
    ['version 8', reponse({ id: '01929f3a-5b3c-8000-8000-000000000001' })],
    ['variante 7', reponse({ id: '01929f3a-5b3c-7000-7000-000000000001' })],
    ['variante c', reponse({ id: '01929f3a-5b3c-7000-c000-000000000001' })],
    ['majuscules', reponse({ id: '01929F3A-5B3C-7000-8000-000000000001' })],
    ['sans tirets', reponse({ id: '01929f3a5b3c70008000000000000001' })],
    ['un chiffre de trop', reponse({ id: '01929f3a-5b3c-7000-8000-0000000000012' })],
    ['un chiffre de moins', reponse({ id: '01929f3a-5b3c-7000-8000-00000000001' })],
    ['un chiffre de trop au début', reponse({ id: '001929f3a-5b3c-7000-8000-000000000001' })],
    ['pas hexadécimal', reponse({ id: '01929f3a-5b3c-7000-8000-00000000000g' })],
    ["précédé d'un retour à la ligne", reponse({ id: '\n01929f3a-5b3c-7000-8000-000000000001' })],
    ["suivi d'un retour à la ligne", reponse({ id: '01929f3a-5b3c-7000-8000-000000000001\n' })],
    ['vide', reponse({ id: '' })],
    ['un identifiant de carte', reponse({ id: CARTE })],
  ]);
  for (const variante of ['8', '9', 'a', 'b']) {
    const id = `01929f3a-5b3c-7000-${variante}000-000000000001`;
    expect(accepte(reponse({ id })), variante).toBe(true);
  }
});

it('repondu_a_sans_decalage_refuse', () => {
  toutRefuse([
    ['Z', reponse({ repondu_a: '2026-10-17T08:15:30.250Z' })],
    ['aucun décalage', reponse({ repondu_a: '2026-10-17T08:15:30.250' })],
    ['décalage sans minutes', reponse({ repondu_a: '2026-10-17T08:15:30.250+02' })],
    ['décalage sans deux points', reponse({ repondu_a: '2026-10-17T08:15:30.250+0200' })],
    ['pas de millisecondes', reponse({ repondu_a: '2026-10-17T08:15:30+02:00' })],
    ['millisecondes sur deux chiffres', reponse({ repondu_a: '2026-10-17T08:15:30.25+02:00' })],
    ['microsecondes', reponse({ repondu_a: '2026-10-17T08:15:30.250000+02:00' })],
    ['espace au lieu de T', reponse({ repondu_a: '2026-10-17 08:15:30.250+02:00' })],
    ['t minuscule', reponse({ repondu_a: '2026-10-17t08:15:30.250+02:00' })],
    ['jour seul', reponse({ repondu_a: '2026-10-17' })],
    ['année sur deux chiffres', reponse({ repondu_a: '26-10-17T08:15:30.250+02:00' })],
    ['année sur cinq chiffres', reponse({ repondu_a: '12026-10-17T08:15:30.250+02:00' })],
    // Sans le `^` du format, ce texte passerait, et `horodatage` lèverait au bord du calendrier.
    ['année étendue', reponse({ repondu_a: '+275760-09-13T01:00:00.000+01:00' })],
    ['mois sur un chiffre', reponse({ repondu_a: '2026-1-17T08:15:30.250+02:00' })],
    ['jour sur un chiffre', reponse({ repondu_a: '2026-10-7T08:15:30.250+02:00' })],
    ['heure sur un chiffre', reponse({ repondu_a: '2026-10-17T8:15:30.250+02:00' })],
    ['signe inconnu', reponse({ repondu_a: '2026-10-17T08:15:30.250*02:00' })],
    ['texte avant', reponse({ repondu_a: ' 2026-10-17T08:15:30.250+02:00' })],
    ['texte après', reponse({ repondu_a: '2026-10-17T08:15:30.250+02:00 ' })],
    ['retour à la ligne avant', reponse({ repondu_a: '\n2026-10-17T08:15:30.250+02:00' })],
    ['retour à la ligne après', reponse({ repondu_a: '2026-10-17T08:15:30.250+02:00\n' })],
    ['pas un texte', reponse({ repondu_a: 1760685330250 })],
    ['vide', reponse({ repondu_a: '' })],
  ]);
});

it('date_inexistante_refusee', () => {
  toutRefuse([
    ['30 février', reponse({ repondu_a: '2026-02-30T10:00:00.000+02:00' })],
    ["29 février d'une année ordinaire", reponse({ repondu_a: '2026-02-29T10:00:00.000+02:00' })],
    ["29 février d'un siècle ordinaire", reponse({ repondu_a: '2100-02-29T10:00:00.000+02:00' })],
    ['31 avril', reponse({ repondu_a: '2026-04-31T10:00:00.000+02:00' })],
    ['mois 13', reponse({ repondu_a: '2026-13-01T10:00:00.000+02:00' })],
    ['mois 00', reponse({ repondu_a: '2026-00-10T10:00:00.000+02:00' })],
    ['jour 00', reponse({ repondu_a: '2026-10-00T10:00:00.000+02:00' })],
    ['jour 32', reponse({ repondu_a: '2026-10-32T10:00:00.000+02:00' })],
    ['heure 24', reponse({ repondu_a: '2026-10-17T24:00:00.000+02:00' })],
    ['heure 25', reponse({ repondu_a: '2026-10-17T25:00:00.000+02:00' })],
    ['minute 60', reponse({ repondu_a: '2026-10-17T10:60:00.000+02:00' })],
    ['seconde 60', reponse({ repondu_a: '2026-10-17T10:00:60.000+02:00' })],
    ['minutes de décalage 60', reponse({ repondu_a: '2026-10-17T10:00:00.000+02:60' })],
    ['heures de décalage 24', reponse({ repondu_a: '2026-10-17T10:00:00.000+24:00' })],
    ['moins zéro', reponse({ repondu_a: '2026-10-17T10:00:00.000-00:00' })],
  ]);
  // Le dernier instant de la journée, un 29 février existant, des décalages extrêmes.
  expect(accepte(reponse({ repondu_a: '2026-10-17T23:59:59.999+02:00' }))).toBe(true);
  expect(accepte(reponse({ repondu_a: '2028-02-29T10:00:00.000+02:00' }))).toBe(true);
  expect(accepte(reponse({ repondu_a: '2026-10-17T10:00:00.000+23:59' }))).toBe(true);
  expect(accepte(reponse({ repondu_a: '2026-12-31T00:00:00.000-12:00' }))).toBe(true);
});

it('appareil_est_un_uuid', () => {
  expect(accepte(reponse({ appareil: '00000000-0000-4000-8000-000000000000' }))).toBe(true);
  expect(accepte(reponse({ appareil: 'abcdef01-2345-6789-abcd-ef0123456789' }))).toBe(true);
  toutRefuse([
    ['vide', reponse({ appareil: '' })],
    ['pas un uuid', reponse({ appareil: 'telephone-de-testa' })],
    ['sans tirets', reponse({ appareil: '4b3f0a527c1e4d689a215e8f6c0d3b17' })],
    ['majuscules', reponse({ appareil: '4B3F0A52-7C1E-4D68-9A21-5E8F6C0D3B17' })],
    ['un chiffre de trop', reponse({ appareil: '4b3f0a52-7c1e-4d68-9a21-5e8f6c0d3b170' })],
    ['un chiffre de moins', reponse({ appareil: '4b3f0a52-7c1e-4d68-9a21-5e8f6c0d3b1' })],
    ['un chiffre de trop au début', reponse({ appareil: '04b3f0a52-7c1e-4d68-9a21-5e8f6c0d3b17' })],
    ['pas hexadécimal', reponse({ appareil: '4b3f0a52-7c1e-4d68-9a21-5e8f6c0d3b1g' })],
    ["précédé d'un retour à la ligne", reponse({ appareil: `\n${APPAREIL}` })],
    ["suivi d'un retour à la ligne", reponse({ appareil: `${APPAREIL}\n` })],
    ['absent', { ...REPONSE, appareil: undefined }],
  ]);
});

it('resultat_d_examen_incoherent_refuse', () => {
  expect(accepte(EXAMEN)).toBe(true);
  // Les bornes permises : tout juste, tout faux, la plus petite durée, aucun chapitre.
  expect(accepte(examen({ points: 24 }))).toBe(true);
  expect(accepte(examen({ points: 0 }))).toBe(true);
  expect(accepte(examen({ points: 1, questions: 1, minutes: 1, chapitres: 0 }))).toBe(true);
  expect(accepte(examen({ note: 1 }))).toBe(true);
  expect(accepte(examen({ note: 6 }))).toBe(true);
  expect(accepte(examen({ note: 3.5 }))).toBe(true);
  expect(accepte(examen({ note: 5 }))).toBe(true);

  toutRefuse([
    ['points > questions', examen({ points: 25 })],
    ['points > questions, loin', examen({ points: 99, questions: 24 })],
    ['note de 4.3', examen({ note: 4.3 })],
    ['note de 4.25', examen({ note: 4.25 })],
    ['note de 4.75', examen({ note: 4.75 })],
    ['note sous 1', examen({ note: 0.5 })],
    ['note de 0', examen({ note: 0 })],
    ['note négative', examen({ note: -1 })],
    ['note de 6.5', examen({ note: 6.5 })],
    ['note de 7', examen({ note: 7 })],
    ['note NaN', examen({ note: Number.NaN })],
    ['note infinie', examen({ note: Number.POSITIVE_INFINITY })],
    ['note en texte', examen({ note: '4.5' })],
    ['points fractionnaires', examen({ points: 17.5 })],
    ['points négatifs', examen({ points: -1 })],
    ['points en texte', examen({ points: '18' })],
    ['questions fractionnaires', examen({ questions: 24.5 })],
    ['aucune question', examen({ points: 0, questions: 0 })],
    ['questions négatives', examen({ points: 0, questions: -1 })],
    ['minutes fractionnaires', examen({ minutes: 12.5 })],
    ['aucune minute', examen({ minutes: 0 })],
    ['minutes négatives', examen({ minutes: -3 })],
    ['chapitres fractionnaires', examen({ chapitres: 2.5 })],
    ['chapitres négatifs', examen({ chapitres: -1 })],
    ['points absents', examen({ points: undefined })],
    ['questions absentes', examen({ questions: undefined })],
    ['note absente', examen({ note: undefined })],
    ['minutes absentes', examen({ minutes: undefined })],
    ['chapitres absents', examen({ chapitres: undefined })],
  ]);
});

/** Les octets aléatoires d'un test, tous égaux à `valeur`. */
const octets = (valeur: number): Uint8Array => new Uint8Array(10).fill(valeur);

it('creer_id_evenement_est_un_uuidv7_croissant_avec_l_instant', () => {
  // Aucun bit aléatoire à 1 : seuls la version (7) et la variante (10) sont fixées.
  expect(creerIdEvenement(0, octets(0))).toBe('00000000-0000-7000-8000-000000000000');
  // La version et la variante masquent le début de l'aléa ; le reste passe tel quel.
  expect(creerIdEvenement(0, octets(0xff))).toBe('00000000-0000-7fff-bfff-ffffffffffff');
  // L'instant sur 48 bits, gros-boutiste ; l'aléa octet par octet.
  const aleatoire = Uint8Array.of(0xff, 0xee, 0xff, 1, 2, 3, 4, 5, 6, 7);
  expect(creerIdEvenement(0x0123456789ab, aleatoire)).toBe('01234567-89ab-7fee-bf01-020304050607');
  const autre = Uint8Array.of(0x1a, 0x2b, 0x4c, 0x5d, 0x6e, 0x7f, 8, 9, 10, 11);
  expect(creerIdEvenement(0x0123456789ab, autre)).toBe('01234567-89ab-7a2b-8c5d-6e7f08090a0b');
  expect(creerIdEvenement(2 ** 48 - 1, octets(0))).toBe('ffffffff-ffff-7000-8000-000000000000');

  // Un instant réel : le préfixe est l'instant en hexadécimal.
  const instant = Date.UTC(2026, 9, 17, 6, 15, 30, 250);
  const id = creerIdEvenement(instant, octets(0x5a));
  expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  expect(Number.parseInt(id.slice(0, 8) + id.slice(9, 13), 16)).toBe(instant);

  // Croissant avec l'instant, quel que soit l'aléa : l'instant décide, l'aléa départage.
  const instants = [0, 1, 255, 256, 65_535, 65_536, 2 ** 40, instant, instant + 1, 2 ** 48 - 1];
  for (let i = 1; i < instants.length; i++) {
    const avant = creerIdEvenement(instants[i - 1], octets(0xff));
    const apres = creerIdEvenement(instants[i], octets(0));
    expect(avant < apres, `${instants[i - 1]} puis ${instants[i]}`).toBe(true);
  }

  // Ce que `schemaEvenement` exige d'un id.
  for (const t of instants) {
    expect(accepte(reponse({ id: creerIdEvenement(t, octets(0xc3)) })), String(t)).toBe(true);
  }
});

it('creer_id_evenement_refuse_un_instant_ou_un_alea_impossible', () => {
  const instantImpossible = (instant: number) => () => creerIdEvenement(instant, octets(0));
  expect(instantImpossible(-1)).toThrow(RangeError);
  expect(instantImpossible(-1)).toThrow(/48 bits/);
  expect(instantImpossible(2 ** 48)).toThrow(/48 bits/);
  expect(instantImpossible(1.5)).toThrow(/48 bits/);
  expect(instantImpossible(Number.NaN)).toThrow(/48 bits/);
  expect(instantImpossible(Number.POSITIVE_INFINITY)).toThrow(/48 bits/);

  const aleaImpossible = (octetsTires: number) => () =>
    creerIdEvenement(0, new Uint8Array(octetsTires));
  expect(aleaImpossible(9)).toThrow(RangeError);
  expect(aleaImpossible(9)).toThrow(/10 octets/);
  expect(aleaImpossible(11)).toThrow(/10 octets/);
  expect(aleaImpossible(0)).toThrow(/10 octets/);
});

/** Un événement de réponse, dont on remplace des champs. */
function evt(champs: Partial<Evenement> & { id: string; repondu_a: string }): Evenement {
  return { ...REPONSE, ...champs } as Evenement;
}

const ID = (n: number): string => `01929f3a-5b3c-7000-8000-${String(n).padStart(12, '0')}`;

it('tri_par_instant_puis_id', () => {
  // Le 17 à 00:30 (+02:00) est le 16 à 22:30 UTC : avant le 16 à 23:00 UTC, bien que son texte
  // soit plus grand.
  const tot = evt({ id: ID(2), repondu_a: '2026-10-17T00:30:00.000+02:00' });
  const tard = evt({ id: ID(1), repondu_a: '2026-10-16T23:00:00.000+00:00' });
  expect(trierEvenements([tard, tot])).toEqual([tot, tard]);
  expect(trierEvenements([tot, tard])).toEqual([tot, tard]);

  // Des instants égaux, écrits avec des décalages différents : l'id départage.
  const a = evt({ id: ID(3), repondu_a: '2026-10-17T02:00:00.000+02:00' });
  const b = evt({ id: ID(4), repondu_a: '2026-10-16T22:00:00.000-02:00' });
  const c = evt({ id: ID(5), repondu_a: '2026-10-17T00:00:00.000+00:00' });
  expect(Date.parse(a.repondu_a)).toBe(Date.parse(b.repondu_a));
  expect(Date.parse(a.repondu_a)).toBe(Date.parse(c.repondu_a));
  expect(trierEvenements([c, b, a])).toEqual([a, b, c]);
  expect(trierEvenements([b, c, a])).toEqual([a, b, c]);
  expect(trierEvenements([a, b, c])).toEqual([a, b, c]);

  // Les millisecondes comptent.
  const m1 = evt({ id: ID(9), repondu_a: '2026-10-17T10:00:00.001+02:00' });
  const m2 = evt({ id: ID(8), repondu_a: '2026-10-17T10:00:00.002+02:00' });
  expect(trierEvenements([m2, m1])).toEqual([m1, m2]);

  // L'instant l'emporte sur l'id, dans les deux sens.
  const premier = evt({ id: ID(7), repondu_a: '2026-10-17T10:00:00.000+02:00' });
  const second = evt({ id: ID(6), repondu_a: '2026-10-17T10:00:01.000+02:00' });
  expect(trierEvenements([second, premier])).toEqual([premier, second]);
  expect(trierEvenements([premier, second])).toEqual([premier, second]);
});

it('tri_d_un_grand_journal_conforme_a_la_reference', () => {
  // 200 événements sur 25 instants, écrits avec trois décalages : beaucoup d'instants égaux, que
  // l'id départage. La référence trie une clé de texte, sans comparateur.
  let graine = 20261017;
  const suivant = (): number => {
    graine = (graine * 48271) % 2147483647;
    return graine;
  };
  const decalages = [120, -240, 0];
  const lignes = Array.from({ length: 200 }, (_, i) => {
    const instant = Date.UTC(2026, 9, 17, 6, 0, 0) + (suivant() % 25) * 60_000;
    const decalage = decalages[suivant() % decalages.length];
    const evenement = evt({ id: ID(i), repondu_a: horodatage(instant, decalage) });
    return { evenement, cle: `${instant}|${evenement.id}` };
  });
  for (let i = lignes.length - 1; i > 0; i--) {
    const j = suivant() % (i + 1);
    [lignes[i], lignes[j]] = [lignes[j], lignes[i]];
  }
  const attendu = lignes
    .map((ligne) => ligne.cle)
    .sort()
    .map((cle) => cle.slice(cle.indexOf('|') + 1));
  const triee = trierEvenements(lignes.map((ligne) => ligne.evenement));
  expect(triee.map((e) => e.id)).toEqual(attendu);
  expect(new Set(triee.map((e) => e.id)).size).toBe(200);
});

it('tri_laisse_l_entree_intacte', () => {
  const tard = evt({ id: ID(1), repondu_a: '2026-10-17T10:00:00.000+02:00' });
  const tot = evt({ id: ID(2), repondu_a: '2026-10-17T09:00:00.000+02:00' });
  const entree = [tard, tot];
  const triee = trierEvenements(entree);
  expect(triee).toEqual([tot, tard]);
  expect(triee).not.toBe(entree);
  expect(entree).toEqual([tard, tot]);

  expect(trierEvenements([])).toEqual([]);

  const dehors = evt({ id: ID(3), repondu_a: '2026-10-17T12:00:00.000+02:00' });
  const dedans = evt({ id: ID(2), repondu_a: '2026-10-17T11:00:00.000+02:00' });
  const desordre = [dehors, dedans];
  trierEvenements(desordre);
  expect(desordre).toEqual([dehors, dedans]);
});

// F2 : le comparateur, testé seul (voir son commentaire) : l'instant, puis l'`id`, et 0 à `id` égal.
it('comparateur_par_instant_puis_id_zero_a_egalite', () => {
  const position = (instant: number, id: string) => ({ instant, id });

  expect(comparerPositions(position(1, ID(9)), position(2, ID(1)))).toBeLessThan(0);
  expect(comparerPositions(position(2, ID(1)), position(1, ID(9)))).toBeGreaterThan(0);
  expect(comparerPositions(position(5, ID(1)), position(5, ID(2)))).toBe(-1);
  expect(comparerPositions(position(5, ID(2)), position(5, ID(1)))).toBe(1);
  // Un doublon, hors contrat : ni avant ni après.
  expect(comparerPositions(position(5, ID(3)), position(5, ID(3)))).toBe(0);
});

it('fusion_sans_doublon_meme_resultat_quel_que_soit_l_ordre', () => {
  const e1 = evt({ id: ID(1), repondu_a: '2026-10-17T08:00:00.000+02:00' });
  const e2 = evt({ id: ID(2), repondu_a: '2026-10-17T09:00:00.000+02:00' });
  const e3 = evt({ id: ID(3), repondu_a: '2026-10-17T03:30:00.000-04:00' });
  const e4 = evt({ id: ID(4), repondu_a: '2026-10-17T03:30:00.000-04:00' });
  const e5 = evt({ id: ID(5), repondu_a: '2026-10-16T23:00:00.000+00:00' });

  // e2 et e3 sont chez les deux. En UTC : e5 le 16 à 23:00, e1 à 06:00, e2 à 07:00, puis e3 et
  // e4 à 07:30 (départagés par l'id).
  const a = [e3, e1, e2];
  const b = [e5, e2, e4, e3];
  const attendu = [e5, e1, e2, e3, e4];
  expect(fusionnerEvenements(a, b)).toEqual(attendu);
  expect(fusionnerEvenements(b, a)).toEqual(attendu);

  // Idempotente, neutre pour le vide, et les entrées ne bougent pas.
  expect(fusionnerEvenements(attendu, attendu)).toEqual(attendu);
  expect(fusionnerEvenements(a, [])).toEqual(trierEvenements(a));
  expect(fusionnerEvenements([], b)).toEqual(trierEvenements(b));
  expect(fusionnerEvenements([], [])).toEqual([]);
  expect(a).toEqual([e3, e1, e2]);
  expect(b).toEqual([e5, e2, e4, e3]);

  // Un doublon dans une même liste n'est gardé qu'une fois.
  expect(fusionnerEvenements([e1, e1], [e1])).toEqual([e1]);
});

it('fusion_garde_le_premier_recu_a_id_egal', () => {
  const premier = evt({ id: ID(1), repondu_a: '2026-10-17T08:00:00.000+02:00', unite: 'aaaaaaaa' });
  const autre = evt({ id: ID(1), repondu_a: '2026-10-17T08:00:00.000+02:00', unite: 'bbbbbbbb' });
  expect(fusionnerEvenements([premier], [autre])).toEqual([premier]);
  expect(fusionnerEvenements([autre], [premier])).toEqual([autre]);
  expect(fusionnerEvenements([premier, autre], [])).toEqual([premier]);
});

/** Une réponse à `u1` à `heure` h le 2 mars 2026 (+01:00), d'`id` `n`. */
const aHeure = (n: number, heure: number): Evenement =>
  reponseDeTest(n, 'u1', true, `2026-03-02T${String(heure).padStart(2, '0')}:00:00.000+01:00`);

const E10 = aHeure(10, 10);
const E11 = aHeure(11, 11);
const E12 = aHeure(12, 12);

it('ranger_un_journal_deja_dans_l_ordre_ne_le_trie_pas', () => {
  const donne = [aHeure(1, 10), aHeure(2, 10), aHeure(3, 11)];
  const tri = vi.spyOn(Array.prototype, 'sort');
  const journal = rangerLeJournal(donne);
  const tris = tri.mock.calls.length;
  tri.mockRestore();
  expect(tris).toBe(0);
  expect(journal).toEqual(donne);
  // Une copie : ce que l'appelant fait de sa liste ne touche pas le journal rangé.
  expect(journal).not.toBe(donne);
});

it('ranger_un_journal_trie_un_id_en_double_ou_une_seule_inversion', () => {
  const [a, b, c] = [aHeure(1, 10), aHeure(2, 11), aHeure(3, 12)];
  expect(rangerLeJournal([a, c, b])).toEqual([a, b, c]);
  expect(rangerLeJournal([b, a, c])).toEqual([a, b, c]);
  // Le même instant : l'`id` départage.
  const jumeau = aHeure(4, 10);
  expect(rangerLeJournal([jumeau, a, b])).toEqual([a, jumeau, b]);
  // Le même `id` à deux heures : l'ordre est bon, et le premier reçu fait foi.
  expect(rangerLeJournal([a, b, { ...a, repondu_a: c.repondu_a }])).toEqual([a, b]);
});

it('ranger_le_journal_trie_et_dedoublonne', () => {
  const donne = [E12, E10, E11, { ...E10 }];
  const journal = rangerLeJournal(donne);

  expect(journal).toEqual(fusionnerEvenements([E12, E10, E11], []));
  expect(estUnJournalRange(journal)).toBe(true);
  expect(estUnJournalRange([...journal])).toBe(false);
  expect(estUnJournalRange(trierEvenements([E10]))).toBe(false);
  expect(rangerLeJournal(journal)).toBe(journal);
  expect(donne).toHaveLength(4);
});

it('placer_dans_le_journal_met_chaque_evenement_a_sa_place', () => {
  const journal = rangerLeJournal([aHeure(2, 10), aHeure(4, 11), aHeure(6, 12)]);
  const nouveaux = [aHeure(8, 13), aHeure(1, 9), aHeure(5, 11), aHeure(3, 11)];

  const resultat = placerDansLeJournal(journal, nouveaux);

  expect(resultat).toEqual(trierEvenements([...journal, ...nouveaux]));
  expect(resultat.map((e) => e.id)).toEqual([1, 2, 3, 4, 5, 6, 8].map((n) => ID(n)));
  expect(estUnJournalRange(resultat)).toBe(true);
  expect(journal).toHaveLength(3);
  expect(estUnJournalRange(journal)).toBe(true);
});

it('placer_ignore_une_position_deja_presente', () => {
  const journal = rangerLeJournal([E10, E11]);
  const neuve = aHeure(13, 13);

  const resultat = placerDansLeJournal(journal, [{ ...E11 }, neuve, { ...neuve }]);

  expect(resultat).toEqual([E10, E11, neuve]);
});

it('placer_rien_rend_le_meme_journal', () => {
  const journal = rangerLeJournal([E10, E11]);
  expect(placerDansLeJournal(journal, [])).toBe(journal);
});

it('placer_dans_un_journal_qui_n_est_pas_range_est_refuse', () => {
  const pasRange = trierEvenements([E10]);
  expect(() => placerDansLeJournal(pasRange, [E11])).toThrow(RangeError);
  expect(() => placerDansLeJournal(pasRange, [E11])).toThrow("Le journal n'est pas rangé.");
  expect(() => placerDansLeJournal(pasRange, [])).toThrow(RangeError);
  expect(() => placerDansLeJournal(pasRange, [])).toThrow("Le journal n'est pas rangé.");
});

it('placer_garde_la_queue_du_journal_dans_l_ordre', () => {
  const journal = rangerLeJournal([E10, E11, E12, aHeure(13, 13)]);
  const neuve = aHeure(9, 9);
  const aMilieu = aHeure(20, 11);

  expect(placerDansLeJournal(journal, [aMilieu])).toEqual([E10, E11, aMilieu, E12, aHeure(13, 13)]);
  expect(placerDansLeJournal(journal, [neuve])).toEqual([neuve, ...journal]);
});

it('la_faute_prevue_est_facultative_bornee_et_celle_d_une_reponse_fausse', () => {
  const avec = (resultat: Record<string, unknown>) =>
    schemaEvenement.safeParse(reponse({ resultat: { juste: false, mode: 'saisie', ...resultat } }))
      .success;
  expect(avec({})).toBe(true);
  for (const faute of ['cas', 'mauvais-cas', 'a', 'abcdefghijklmnopqrst']) {
    expect(avec({ faute }), faute).toBe(true);
  }
  for (const faute of ['', 'Cas', 'mauvais cas', '-cas', 'été', 'abcdefghijklmnopqrstu', 3]) {
    expect(avec({ faute }), `${faute}`).toBe(false);
  }
  expect(avec({ faute: 'cas', juste: true })).toBe(false);
});

it('les_vitesses_d_une_carte_se_lisent_dans_l_ordre_sans_les_autres_reponses', () => {
  const a = '2026-10-17T12:00:00.000+02:00';
  const journal = [
    serieDeTest(1, 'c1000001', false, 12, a),
    reponseDeTest(2, 'c1000001', true, a),
    serieDeTest(3, 'c1000002', true, 50, a),
    serieDeTest(4, 'c1000001', true, 0, a),
    serieDeTest(5, 'c1000001', true, 31, a),
  ];
  expect(vitessesDeLaCarte(journal, 'c1000001')).toEqual([12, 0, 31]);
  expect(vitessesDeLaCarte(journal, 'c1000003')).toEqual([]);
  // Une annulée sort avec la progression (ADR-0021).
  const annulation = {
    ...journal[4],
    id: '01900000-0000-7000-8000-0000000000aa',
    type: 'annulation' as const,
    resultat: { reponse: journal[4].id },
  };
  expect(vitessesDeLaCarte(progressionDe([...journal, annulation]), 'c1000001')).toEqual([12, 0]);
});
