import { afterEach, expect, it, vi } from 'vitest';
import { analyserContenus } from '../../domaine/contenu/analyse.js';
import { exempleDeCours } from '../../domaine/contenu/exemple.fixture.js';
import type { ModuleFeuille } from '../../domaine/contenu/modele.js';
import { annulationDeTest } from '../../domaine/evenements.fixture.js';
import { NE_SAIT_PAS } from '../../domaine/feuilles/saisies.js';
import {
  creerIdEvenement,
  type Evenement,
  type EvenementDuJournal,
  VERSION_EVENEMENT,
} from '../../domaine/journal/evenement.js';
import {
  fermerLesBasesDeTest,
  ouvrirAutreConnexion,
  ouvrirBaseDeTest,
} from './base-locale.fixture.js';
import { cleDesSaisies, viderSaufLesFiles } from './base-locale.js';
import { ajouterEvenement, evenementsDuCours, fileDuCours } from './journal-local.js';
import {
  attendreLesSaisies,
  ecrireLaSaisie,
  effacerLesSaisies,
  fichesAvecSaisies,
  jugerEtRanger,
  lireLesSaisies,
  rendreLaFiche,
  retirerLaSaisie,
} from './saisies-locales.js';

/*
 * Le magasin des saisies d'une fiche remplie avant sa correction (lot F4, F4-E3) : dans `etat`,
 * sous `cleDesSaisies`, sans changer la version de la base. Le cours d'essai est inventé.
 */

afterEach(() => {
  vi.restoreAllMocks();
  fermerLesBasesDeTest();
});

const ALICE = 'p0000001';
const BERTHE = 'p0000002';
const COURS = 'j5by5stz';
const FICHE = '9wjxv82j';
const A = '2026-12-05T10:00:00.000+01:00';
const B = '2026-12-05T10:05:00.000+01:00';
const APPAREIL = '0b6c2f1e-6d5c-4a3b-9e8f-7a6b5c4d3e2f';

function feuille(): ModuleFeuille {
  const module = analyserContenus(exempleDeCours()).cours[0].modules.find(
    (m) => m.type === 'feuille',
  );
  if (module?.type !== 'feuille') throw new Error('pas de feuille');
  return module;
}

let n = 0;
/** Une réponse anticipée, comme la fabrique de l'application la construit. */
function fabrique(jugee: { unite: string; juste: boolean; reponduA: string }): Evenement {
  n += 1;
  return {
    id: creerIdEvenement(Date.now() + n, crypto.getRandomValues(new Uint8Array(10))),
    cours: COURS,
    type: 'reponse',
    unite: jugee.unite,
    resultat: { juste: jugee.juste, mode: 'anticipee' },
    repondu_a: jugee.reponduA,
    appareil: APPAREIL,
    v: VERSION_EVENEMENT,
  };
}

it('ecrire_relire_et_retirer_une_saisie', async () => {
  const base = await ouvrirBaseDeTest();
  expect(await lireLesSaisies(base, ALICE, COURS, FICHE)).toStrictEqual({
    rendue: false,
    elements: {},
  });

  await ecrireLaSaisie(base, ALICE, COURS, FICHE, 'npcgzqe2', true, A);
  await ecrireLaSaisie(base, ALICE, COURS, FICHE, 'x9wzygy4', 'halb so gross', B);
  expect(await lireLesSaisies(base, ALICE, COURS, FICHE)).toStrictEqual({
    rendue: false,
    elements: {
      npcgzqe2: { valeur: true, saisiA: A },
      x9wzygy4: { valeur: 'halb so gross', saisiA: B },
    },
  });
  // Une nouvelle saisie remplace l'ancienne, avec son heure.
  await ecrireLaSaisie(base, ALICE, COURS, FICHE, 'npcgzqe2', false, B);
  expect((await lireLesSaisies(base, ALICE, COURS, FICHE)).elements.npcgzqe2).toStrictEqual({
    valeur: false,
    saisiA: B,
  });
  // Un texte vide n'est pas une saisie : il la retire.
  await ecrireLaSaisie(base, ALICE, COURS, FICHE, 'x9wzygy4', '  ', B);
  await retirerLaSaisie(base, ALICE, COURS, FICHE, 'npcgzqe2');
  expect(await lireLesSaisies(base, ALICE, COURS, FICHE)).toStrictEqual({
    rendue: false,
    elements: {},
  });
  // Sans saisie ni rendu, la clé disparaît.
  expect(await base.getAllKeys('etat')).toEqual([]);
});

it('une_fiche_rendue_ne_change_plus_sauf_le_retrait_d_une_saisie', async () => {
  const base = await ouvrirBaseDeTest();
  await ecrireLaSaisie(base, ALICE, COURS, FICHE, 'x4jzxbsn', 'Zum Üben.', A);
  await rendreLaFiche(base, ALICE, COURS, FICHE);

  await ecrireLaSaisie(base, ALICE, COURS, FICHE, 'x4jzxbsn', 'Geändert.', B);
  await ecrireLaSaisie(base, ALICE, COURS, FICHE, 'npcgzqe2', true, B);
  expect(await lireLesSaisies(base, ALICE, COURS, FICHE)).toStrictEqual({
    rendue: true,
    elements: { x4jzxbsn: { valeur: 'Zum Üben.', saisiA: A } },
  });
  // La question ouverte jugée par l'apprenante retire sa saisie, même rendue.
  await retirerLaSaisie(base, ALICE, COURS, FICHE, 'x4jzxbsn');
  expect(await lireLesSaisies(base, ALICE, COURS, FICHE)).toStrictEqual({
    rendue: true,
    elements: {},
  });
});

it('les_fiches_qui_ont_des_saisies_pour_cette_personne_et_ce_cours', async () => {
  const base = await ouvrirBaseDeTest();
  await ecrireLaSaisie(base, ALICE, COURS, FICHE, 'npcgzqe2', true, A);
  await rendreLaFiche(base, ALICE, COURS, 'q2avnr01');
  await ecrireLaSaisie(base, ALICE, 'autrecrs', FICHE, 'npcgzqe2', true, A);
  await ecrireLaSaisie(base, BERTHE, COURS, 'b0000001', 'npcgzqe2', true, A);
  await base.put('etat', { cle: 'moi', valeur: { id: ALICE } as never });

  expect((await fichesAvecSaisies(base, ALICE, COURS)).sort()).toEqual([FICHE, 'q2avnr01'].sort());
  expect(await fichesAvecSaisies(base, BERTHE, COURS)).toEqual(['b0000001']);

  await effacerLesSaisies(base, ALICE, COURS, FICHE);
  expect(await fichesAvecSaisies(base, ALICE, COURS)).toEqual(['q2avnr01']);
});

it('juger_et_ranger_d_un_seul_tenant', async () => {
  const base = await ouvrirBaseDeTest();
  await ecrireLaSaisie(base, ALICE, COURS, FICHE, 'npcgzqe2', true, A);
  await ecrireLaSaisie(base, ALICE, COURS, FICHE, 'x9wzygy4', 'halb so gross', B);
  await ecrireLaSaisie(base, ALICE, COURS, FICHE, 'x4jzxbsn', 'Zum Üben.', A);
  await ecrireLaSaisie(base, ALICE, COURS, FICHE, 'ymn0s16n', ['oberes Ende'], A);
  await rendreLaFiche(base, ALICE, COURS, FICHE);

  const ranges = await jugerEtRanger(base, ALICE, COURS, feuille(), fabrique);

  expect(ranges.map((e) => [e.unite, e.type === 'reponse' && e.resultat, e.repondu_a])).toEqual([
    ['x9wzygy4', { juste: false, mode: 'anticipee' }, B],
    ['npcgzqe2', { juste: true, mode: 'anticipee' }, A],
  ]);
  const ids = (evenements: readonly EvenementDuJournal[]) => evenements.map((e) => e.id).sort();
  expect(ids(await evenementsDuCours(base, ALICE, COURS))).toEqual(ids(ranges));
  expect(ids(await fileDuCours(base, ALICE, COURS))).toEqual(ids(ranges));
  // Seule la question ouverte garde sa saisie ; la phrase à un trou de moins est écartée.
  expect(await lireLesSaisies(base, ALICE, COURS, FICHE)).toStrictEqual({
    rendue: true,
    elements: { x4jzxbsn: { valeur: 'Zum Üben.', saisiA: A } },
  });
  // Un second jugement ne range rien.
  expect(await jugerEtRanger(base, ALICE, COURS, feuille(), fabrique)).toEqual([]);
  expect(await evenementsDuCours(base, ALICE, COURS)).toHaveLength(2);
});

it('juger_et_ranger_sans_gardee_efface_la_cle', async () => {
  const base = await ouvrirBaseDeTest();
  await ecrireLaSaisie(base, ALICE, COURS, FICHE, 'npcgzqe2', true, A);
  await rendreLaFiche(base, ALICE, COURS, FICHE);
  await jugerEtRanger(base, ALICE, COURS, feuille(), fabrique);
  expect(await base.getAllKeys('etat')).toEqual([]);
  // Sans saisie, rien à juger.
  expect(await jugerEtRanger(base, ALICE, COURS, feuille(), fabrique)).toEqual([]);
});

it('juger_et_ranger_ecarte_un_element_deja_anticipe_au_journal', async () => {
  const base = await ouvrirBaseDeTest();
  await ecrireLaSaisie(base, ALICE, COURS, FICHE, 'npcgzqe2', true, A);
  await rendreLaFiche(base, ALICE, COURS, FICHE);
  const premier = await jugerEtRanger(base, ALICE, COURS, feuille(), fabrique);
  // Une saisie tapée à nouveau après le jugement, pour le même élément, n'est pas rejugée.
  await ecrireLaSaisie(base, ALICE, COURS, FICHE, 'npcgzqe2', false, B);
  expect(await jugerEtRanger(base, ALICE, COURS, feuille(), fabrique)).toEqual([]);
  expect((await evenementsDuCours(base, ALICE, COURS)).map((e) => e.id)).toEqual(
    premier.map((e) => e.id),
  );
  expect(await base.getAllKeys('etat')).toEqual([]);
});

it('juger_et_ranger_efface_la_saisie_gardee_d_une_question_ouverte_deja_repondue', async () => {
  const base = await ouvrirBaseDeTest();
  await ecrireLaSaisie(base, ALICE, COURS, FICHE, 'x4jzxbsn', 'Zum Üben.', A);
  await jugerEtRanger(base, ALICE, COURS, feuille(), fabrique);
  // L'auto-jugement de la question ouverte est au journal, mais la saisie n'a pas été retirée.
  const juge = fabrique({ unite: 'x4jzxbsn', juste: true, reponduA: B });
  if (juge.type !== 'reponse') throw new Error('une réponse attendue');
  await ajouterEvenement(base, ALICE, { ...juge, resultat: { juste: true, mode: 'retournee' } });
  expect(await jugerEtRanger(base, ALICE, COURS, feuille(), fabrique)).toEqual([]);
  expect(await base.getAllKeys('etat')).toEqual([]);
});

it('juger_et_ranger_ne_remplace_jamais_un_evenement_du_journal', async () => {
  // Le journal ne fait que grandir (invariant 5) : un identifiant déjà rangé n'est pas réécrit,
  // et rien ne se range ; les saisies restent, le passage suivant tirera d'autres identifiants.
  const base = await ouvrirBaseDeTest();
  await ecrireLaSaisie(base, ALICE, COURS, FICHE, 'npcgzqe2', true, A);
  const present = fabrique({ unite: 'x9wzygy4', juste: true, reponduA: A });
  await ajouterEvenement(base, ALICE, present);
  const memeId = (jugee: { unite: string; juste: boolean; reponduA: string }) => ({
    ...fabrique(jugee),
    id: present.id,
  });

  await expect(jugerEtRanger(base, ALICE, COURS, feuille(), memeId)).rejects.toThrow();

  expect(await evenementsDuCours(base, ALICE, COURS)).toStrictEqual([present]);
  expect(Object.keys((await lireLesSaisies(base, ALICE, COURS, FICHE)).elements)).toEqual([
    'npcgzqe2',
  ]);
});

it('juger_et_ranger_qui_echoue_dans_la_transaction_ne_laisse_rien', async () => {
  const base = await ouvrirBaseDeTest();
  await ecrireLaSaisie(base, ALICE, COURS, FICHE, 'npcgzqe2', true, A);
  await ecrireLaSaisie(base, ALICE, COURS, FICHE, 'x4jzxbsn', 'Zum Üben.', A);
  await rendreLaFiche(base, ALICE, COURS, FICHE);
  const avant = await lireLesSaisies(base, ALICE, COURS, FICHE);
  // La réécriture des saisies gardées échoue, après l'écriture des événements.
  const original = IDBObjectStore.prototype.put;
  vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (
    this: IDBObjectStore,
    ...args: Parameters<IDBObjectStore['put']>
  ) {
    if (this.name === 'etat') throw new DOMException('refusé', 'DataCloneError');
    return original.apply(this, args);
  });

  await expect(jugerEtRanger(base, ALICE, COURS, feuille(), fabrique)).rejects.toThrow();
  vi.restoreAllMocks();

  expect(await evenementsDuCours(base, ALICE, COURS)).toEqual([]);
  expect(await fileDuCours(base, ALICE, COURS)).toEqual([]);
  expect(await lireLesSaisies(base, ALICE, COURS, FICHE)).toStrictEqual(avant);
});

it('deux_jugements_croises_ne_rangent_qu_une_fois', async () => {
  const base = await ouvrirBaseDeTest();
  const autre = await ouvrirAutreConnexion(base);
  await ecrireLaSaisie(base, ALICE, COURS, FICHE, 'npcgzqe2', true, A);
  await ecrireLaSaisie(base, ALICE, COURS, FICHE, 'x9wzygy4', 'halb so gross', A);
  await rendreLaFiche(base, ALICE, COURS, FICHE);

  const [un, deux] = await Promise.all([
    jugerEtRanger(base, ALICE, COURS, feuille(), fabrique),
    jugerEtRanger(autre, ALICE, COURS, feuille(), fabrique),
  ]);

  expect(un.length + deux.length).toBe(2);
  expect(await evenementsDuCours(base, ALICE, COURS)).toHaveLength(2);
  expect(await fileDuCours(base, ALICE, COURS)).toHaveLength(2);
});

it('une_fiche_ni_rendue_ni_repondue_n_est_jugee_que_par_abgeben', async () => {
  const base = await ouvrirBaseDeTest();
  await ecrireLaSaisie(base, ALICE, COURS, FICHE, 'npcgzqe2', true, A);
  await ecrireLaSaisie(base, ALICE, COURS, FICHE, 'x9wzygy4', NE_SAIT_PAS, B);
  await ecrireLaSaisie(base, ALICE, COURS, FICHE, 'x4jzxbsn', 'Zum Üben.', A);
  const avant = await lireLesSaisies(base, ALICE, COURS, FICHE);

  expect(await jugerEtRanger(base, ALICE, COURS, feuille(), fabrique)).toEqual([]);
  expect(await lireLesSaisies(base, ALICE, COURS, FICHE)).toStrictEqual(avant);
  expect(await evenementsDuCours(base, ALICE, COURS)).toEqual([]);

  // « Weiss ich nicht » se juge faux ; la question ouverte garde sa saisie, et la fiche est rendue.
  const ranges = await jugerEtRanger(base, ALICE, COURS, feuille(), fabrique, true);
  expect(ranges.map((e) => [e.unite, e.type === 'reponse' && e.resultat.juste])).toEqual([
    ['x9wzygy4', false],
    ['npcgzqe2', true],
  ]);
  expect(await lireLesSaisies(base, ALICE, COURS, FICHE)).toStrictEqual({
    rendue: true,
    elements: { x4jzxbsn: { valeur: 'Zum Üben.', saisiA: A } },
  });
  // Rendue une fois, elle ne se rejuge pas.
  expect(await jugerEtRanger(base, ALICE, COURS, feuille(), fabrique, true)).toEqual([]);
});

it('une_reponse_deja_au_journal_l_emporte_sur_la_saisie_d_une_fiche_pas_rendue', async () => {
  const base = await ouvrirBaseDeTest();
  await ecrireLaSaisie(base, ALICE, COURS, FICHE, 'npcgzqe2', true, A);
  await ecrireLaSaisie(base, ALICE, COURS, FICHE, 'x9wzygy4', 'halb so gross', A);
  const ailleurs = fabrique({ unite: 'npcgzqe2', juste: false, reponduA: B });
  if (ailleurs.type !== 'reponse') throw new Error('une réponse attendue');
  await ajouterEvenement(base, ALICE, {
    ...ailleurs,
    resultat: { juste: false, mode: 'choix' },
  });

  const ranges = await jugerEtRanger(base, ALICE, COURS, feuille(), fabrique);

  expect(ranges.map((e) => e.unite)).toEqual(['x9wzygy4']);
  expect(await base.getAllKeys('etat')).toEqual([]);
});

it('une_reponse_annulee_ne_ferme_pas_la_saisie_de_son_element', async () => {
  const base = await ouvrirBaseDeTest();
  await ecrireLaSaisie(base, ALICE, COURS, FICHE, 'npcgzqe2', true, A);
  await rendreLaFiche(base, ALICE, COURS, FICHE);
  const annulee = fabrique({ unite: 'npcgzqe2', juste: false, reponduA: B });
  await ajouterEvenement(base, ALICE, annulee);
  await ajouterEvenement(base, ALICE, annulationDeTest(1, annulee, B));

  const ranges = await jugerEtRanger(base, ALICE, COURS, feuille(), fabrique);

  expect(ranges.map((e) => e.unite)).toEqual(['npcgzqe2']);
});

it('attendre_les_saisies_attend_les_gestes_en_cours_meme_en_echec', async () => {
  const base = await ouvrirBaseDeTest();
  await attendreLesSaisies(base);

  // Chaque geste se note à la fin de sa transaction : relire la base ne prouverait rien, car une
  // lecture attend d'elle-même les écritures déjà ouvertes.
  const finis: string[] = [];
  const finir = (geste: string) => () => void finis.push(geste);
  void ecrireLaSaisie(base, ALICE, COURS, FICHE, 'npcgzqe2', true, A).then(finir('écrire'));
  void retirerLaSaisie(base, ALICE, COURS, FICHE, 'x9wzygy4').then(finir('retirer'));
  void rendreLaFiche(base, ALICE, COURS, FICHE).then(finir('rendre'));
  await attendreLesSaisies(base);
  expect(finis).toEqual(['écrire', 'retirer', 'rendre']);

  // Un geste qui échoue regarde celui qui l'a lancé : l'attente se règle quand même.
  vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
    throw new DOMException('refusé', 'DataCloneError');
  });
  const geste = ecrireLaSaisie(base, ALICE, COURS, FICHE, 'npcgzqe2', false, B);
  const echec = expect(geste).rejects.toThrow('refusé');
  await expect(attendreLesSaisies(base)).resolves.toBeUndefined();
  await echec;
});

it('la_deconnexion_efface_les_saisies', async () => {
  const base = await ouvrirBaseDeTest();
  await ecrireLaSaisie(base, ALICE, COURS, FICHE, 'npcgzqe2', true, A);
  await viderSaufLesFiles(base);
  expect(await base.getAllKeys('etat')).toEqual([]);
  expect(cleDesSaisies(ALICE, COURS, FICHE)).toBe(`saisies/${ALICE}/${COURS}/${FICHE}`);
});
