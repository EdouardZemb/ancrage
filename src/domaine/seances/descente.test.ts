import { expect, it } from 'vitest';
import type { UniteDeCarte } from '../cartes/unites.js';
import type { QuestionDeCarte } from '../contenu/modele.js';
import type { EtatUnite } from '../progression/etat.js';
import {
  apresLaNotion,
  type Descente,
  notionsSupposees,
  ouvrirLaDescente,
  poserLaNotion,
  remonter,
  revenirAuDepart,
} from './descente.js';

/* Données factices, écrites à la main (invariant 7). Ce fichier est muté : pas de `describe`. */

function carte(id: string, emploie?: unknown): UniteDeCarte {
  return {
    id,
    carte: id,
    module: 'mc000001',
    numero: 1,
    type: 'k',
    sens: 'direct',
    question: `Terme ${id}`,
    reponse: `Définition ${id}`,
    ...(emploie === undefined ? {} : { emploie: emploie as string[] }),
  };
}

const inverse = (unite: UniteDeCarte): UniteDeCarte => ({
  ...unite,
  id: `${unite.id}:inverse`,
  sens: 'inverse',
});

/** La mayonnaise suppose l'émulsion et l'œuf, l'émulsion le tensioactif, qui suppose la molécule. */
const MAYONNAISE = carte('mayonnaise', ['emulsion', 'oeuf']);
const EMULSION = carte('emulsion', ['tensioactif', 'oeuf']);
const TENSIOACTIF = carte('tensioactif', ['molecule']);
const COURS = [MAYONNAISE, EMULSION, TENSIOACTIF, carte('oeuf'), carte('molecule')].flatMap((u) => [
  u,
  inverse(u),
]);

const boites = (paires: Record<string, number>): Map<string, EtatUnite> =>
  new Map(
    Object.entries(paires).map(([id, boite]) => [
      id,
      { boite, echeance: '2026-10-17', justes: 1, fausses: 0 },
    ]),
  );
const ids = (liste: readonly UniteDeCarte[]) => liste.map(({ id }) => id);
const RIEN = new Set<string>();
const NEUF = boites({});

function ouverte(depart: UniteDeCarte = MAYONNAISE): Descente {
  const descente = ouvrirLaDescente(depart, COURS, NEUF, RIEN);
  if (descente === null) throw new Error('Aucune notion à proposer');
  return descente;
}
/** Pose la notion `id` de la halte courante, puis y répond. */
function repondre(descente: Descente, id: string, juste: boolean, exclues = RIEN): Descente {
  const notion = descente.haltes.at(-1)?.notions.find((n) => n.id === id);
  if (notion === undefined) throw new Error(`Notion absente de la halte : ${id}`);
  return apresLaNotion(poserLaNotion(descente, notion), juste, COURS, NEUF, exclues);
}
const chemin = (d: Descente) => d.haltes.map(({ unite, notions }) => [unite.id, ids(notions)]);

it('les_notions_sont_les_unites_directes_dans_l_ordre_des_liens', () => {
  expect(ids(notionsSupposees(MAYONNAISE, COURS, NEUF, RIEN))).toEqual(['emulsion', 'oeuf']);
});

it('les_deux_sens_d_une_carte_supposent_les_memes_notions', () => {
  expect(ids(notionsSupposees(inverse(MAYONNAISE), COURS, NEUF, RIEN))).toEqual([
    'emulsion',
    'oeuf',
  ]);
});

it('les_jamais_vues_d_abord_puis_les_moins_solides_puis_l_ordre_des_liens', () => {
  const cartes = ['a', 'b', 'c', 'd'].map((id) => carte(id));
  const ordre = (etats: Record<string, number>, emploie: string[]) =>
    ids(notionsSupposees(carte('x', emploie), cartes, boites(etats), RIEN));
  expect(ordre({ a: 5, b: 1 }, ['a', 'b', 'c'])).toEqual(['c', 'b', 'a']);
  expect(ordre({ a: 2, b: 2, c: 2 }, ['c', 'a', 'b'])).toEqual(['c', 'a', 'b']);
});

it('trois_notions_au_plus_et_ce_sont_les_moins_solides', () => {
  const cartes = ['a', 'b', 'c', 'd'].map((id) => carte(id));
  const notions = notionsSupposees(
    carte('x', ['a', 'b', 'c', 'd']),
    cartes,
    boites({ a: 5, b: 1, c: 1, d: 1 }),
    RIEN,
  );
  expect(ids(notions)).toEqual(['b', 'c', 'd']);
});

it('ni_la_carte_elle_meme_ni_les_exclues_ni_un_double', () => {
  const x = carte('x', ['x', 'oeuf', 'oeuf', 'emulsion']);
  expect(ids(notionsSupposees(x, [x, ...COURS], NEUF, new Set(['emulsion'])))).toEqual(['oeuf']);
  // Dans le sens inverse aussi : l'identifiant de l'unité n'est pas celui de la carte.
  expect(ids(notionsSupposees(inverse(x), [x, ...COURS], NEUF, new Set(['emulsion'])))).toEqual([
    'oeuf',
  ]);
});

it('une_valeur_illisible_ou_un_lien_perdu_ne_proposent_rien', () => {
  for (const illisible of [
    undefined,
    null,
    42,
    'oeuf',
    { 0: 'oeuf' },
    [null, 7, 'disparue', 'oeuf:inverse'],
  ]) {
    expect(notionsSupposees(carte('x', illisible), COURS, NEUF, RIEN)).toEqual([]);
  }
});

it('la_descente_s_ouvre_sur_la_carte_manquee_seulement_s_il_y_a_une_notion', () => {
  expect(ouverte()).toEqual({
    haltes: [{ unite: MAYONNAISE, notions: [EMULSION, carte('oeuf')] }],
    question: null,
    repondues: [],
  });
  expect(ouvrirLaDescente(carte('oeuf'), COURS, NEUF, RIEN)).toBeNull();
  expect(ouvrirLaDescente(MAYONNAISE, COURS, NEUF, new Set(['emulsion', 'oeuf']))).toBeNull();
});

it('une_notion_sue_ramene_a_la_halte_et_quitte_la_liste', () => {
  const apres = repondre(ouverte(), 'emulsion', true);
  expect(apres.question).toBeNull();
  expect(apres.repondues).toEqual(['emulsion']);
  expect(chemin(apres)).toEqual([['mayonnaise', ['oeuf']]]);
});

it('une_notion_manquee_devient_une_halte', () => {
  const apres = repondre(ouverte(), 'emulsion', false);
  expect(apres.question).toBeNull();
  expect(chemin(apres)).toEqual([
    ['mayonnaise', ['oeuf']],
    ['emulsion', ['tensioactif', 'oeuf']],
  ]);
});

it('une_notion_manquee_sans_notion_a_proposer_ramene_a_la_halte', () => {
  expect(chemin(repondre(ouverte(), 'oeuf', false))).toEqual([['mayonnaise', ['emulsion']]]);
  // Tout ce qu'elle emploie est exclu : pas de halte vide.
  const exclues = new Set(['tensioactif', 'oeuf']);
  expect(chemin(repondre(ouverte(), 'emulsion', false, exclues))).toEqual([
    ['mayonnaise', ['oeuf']],
  ]);
});

it('la_descente_s_arrete_a_deux_crans', () => {
  // Le tensioactif manqué emploie la molécule, mais il est au second cran.
  const fond = repondre(repondre(ouverte(), 'emulsion', false), 'tensioactif', false);
  expect(chemin(fond)).toEqual([
    ['mayonnaise', ['oeuf']],
    ['emulsion', ['oeuf']],
  ]);
});

it('une_notion_partagee_par_deux_crans_ne_se_repose_pas', () => {
  const bas = repondre(repondre(ouverte(), 'emulsion', false), 'oeuf', true);
  expect(chemin(bas)).toEqual([
    ['mayonnaise', []],
    ['emulsion', ['tensioactif']],
  ]);
  // Dans l'autre ordre, l'œuf déjà répondu n'est pas proposé sous l'émulsion.
  const autre = repondre(repondre(ouverte(), 'oeuf', true), 'emulsion', false);
  expect(chemin(autre).at(-1)).toEqual(['emulsion', ['tensioactif']]);
});

it('la_carte_de_depart_n_est_jamais_proposee', () => {
  // Un cycle, que l'analyse du contenu refuse, ne ramène pas la carte de départ sous une notion.
  const boucle = [carte('a', ['b']), carte('b', ['a', 'c']), carte('c')];
  const depart = ouvrirLaDescente(inverse(boucle[0]), boucle, NEUF, RIEN) as Descente;
  const bas = apresLaNotion(poserLaNotion(depart, boucle[1]), false, boucle, NEUF, RIEN);
  expect(chemin(bas).at(-1)).toEqual(['b', ['c']]);
});

it('sans_notion_posee_une_reponse_ne_change_rien', () => {
  const descente = ouverte();
  expect(apresLaNotion(descente, false, COURS, NEUF, RIEN)).toBe(descente);
});

it('remonter_d_un_cran_puis_quitter', () => {
  const bas = repondre(ouverte(), 'emulsion', false);
  const haut = remonter(bas);
  expect(haut && chemin(haut)).toEqual([['mayonnaise', ['oeuf']]]);
  expect(haut?.repondues).toEqual(['emulsion']);
  expect(haut && remonter(haut)).toBeNull();
});

it('revenir_au_depart_depuis_une_question_ne_juge_rien', () => {
  const bas = repondre(ouverte(), 'emulsion', false);
  const depart = revenirAuDepart(poserLaNotion(bas, TENSIOACTIF));
  expect(depart.question).toBeNull();
  expect(depart.repondues).toEqual(['emulsion']);
  expect(chemin(depart)).toEqual([['mayonnaise', ['oeuf']]]);
});

it('une_question_haute_propose_ses_notions_a_defaut_celles_de_sa_carte', () => {
  const haute = (emploie?: string[]): QuestionDeCarte => ({
    id: 'q1',
    niveau: 'discerner',
    question: 'Tranchée ?',
    reponse: 'Oui',
    ...(emploie === undefined ? {} : { emploie }),
  });
  const halte = (question: QuestionDeCarte, exclues = RIEN) =>
    ouvrirLaDescente(MAYONNAISE, COURS, NEUF, exclues, question)?.haltes[0];
  const siennes = haute(['oeuf']);
  expect(halte(siennes)).toMatchObject({ unite: MAYONNAISE, haute: siennes });
  expect(ids(halte(siennes)?.notions ?? [])).toEqual(['oeuf']);
  for (const aDefaut of [haute(), haute([]), haute(['perdue'])]) {
    expect(ids(halte(aDefaut)?.notions ?? [])).toEqual(['emulsion', 'oeuf']);
  }
  // Rien à proposer d'aucun côté : pas de halte.
  expect(halte(siennes, new Set(['oeuf', 'emulsion']))).toBeUndefined();
  // Une définition manquée n'écrit pas la clé.
  expect(ouvrirLaDescente(MAYONNAISE, COURS, NEUF, RIEN)?.haltes[0]).not.toHaveProperty('haute');
});

it('la_question_haute_reste_a_sa_halte_apres_une_notion', () => {
  const question: QuestionDeCarte = {
    id: 'q1',
    niveau: 'expliquer',
    question: 'Pourquoi tient-elle ?',
    points: ['a', 'b'],
  };
  const depart = ouvrirLaDescente(MAYONNAISE, COURS, NEUF, RIEN, question);
  if (depart === null) throw new Error('pas de descente');
  expect(repondre(depart, 'oeuf', true).haltes[0]?.haute).toEqual(question);
});
