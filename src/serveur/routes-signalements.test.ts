import type { FastifyInstance } from 'fastify';
import { describe, expect, it } from 'vitest';
import type { Base } from './base/base.js';
import type { Depot } from './comptes/depot.js';
import { ORIGINE_DE_TEST } from './comptes/webauthn.fixture.js';
import {
  COURS_A_VERIFIER,
  COURS_SOURCE,
  ID_A_VERIFIER,
  ID_INEXISTANT,
  ID_SOURCE,
} from './cours-factices.fixture.js';
import { installerEnvironnement, ouvrirSessionDeTest } from './environnement.fixture.js';
import { creerDepotSignalements } from './signalements/depot-signalements.js';
import { signalementDeTest } from './signalements/signalements.fixture.js';

const T0 = new Date('2026-10-17T23:30:00.000Z');
const UN_JOUR = 24 * 60 * 60 * 1000;

/** Les deux premières cartes du premier module de cartes du cours `COURS_SOURCE`. */
const [CARTE, AUTRE_CARTE] = COURS_SOURCE.modules.flatMap((module) =>
  module.type === 'cartes'
    ? module.cartes.map(({ id, recto, verso }) => ({ id, recto, verso, fichier: module.fichier }))
    : [],
);
const MODULE = COURS_SOURCE.modules[0].id;

let base: Base;
let depot: Depot;
const { creerApp, journalServeur } = installerEnvironnement(
  (environnement) => {
    ({ base, depot } = environnement);
  },
  { debut: T0, cours: [COURS_A_VERIFIER, COURS_SOURCE] },
);

interface Compte {
  id: string;
  jeton: string;
}

function creerCompte({ proprietaire = false, cours = [] as string[] } = {}): Compte {
  const { id } = depot.creerPersonne({ nomAffiche: 'Lernende Test', langue: 'de', proprietaire });
  for (const unCours of cours) {
    depot.autoriser({ cours: unCours, sujet: { type: 'personne', id } });
  }
  return { id, jeton: ouvrirSessionDeTest(depot, id, new Date(T0.getTime() + UN_JOUR)).jeton };
}

function envoyer(
  app: FastifyInstance,
  cours: string,
  corps: object,
  compte?: Compte,
  personne: string | undefined = compte?.id,
) {
  return app.inject({
    method: 'POST',
    url: `/api/cours/${cours}/signalements`,
    headers: {
      origin: ORIGINE_DE_TEST,
      ...(personne === undefined ? {} : { 'x-ancrage-personne': personne }),
    },
    payload: corps,
    ...(compte === undefined ? {} : { cookies: { ancrage_session: compte.jeton } }),
  });
}

function administrer(app: FastifyInstance, method: 'GET' | 'DELETE', compte?: Compte, suite = '') {
  return app.inject({
    method,
    url: `/api/admin/signalements${suite}`,
    headers: { origin: ORIGINE_DE_TEST },
    ...(compte === undefined ? {} : { cookies: { ancrage_session: compte.jeton } }),
  });
}

const lignes = () => base.sqlite.prepare('select * from signalement').all();
const deLaCarte = (n: number, motif = 'reponse_fausse', element = CARTE.id) => ({
  ...signalementDeTest(n),
  element,
  motif,
});

describe('POST /api/cours/:id/signalements', () => {
  it('range_l_element_le_motif_et_le_jour_sans_la_personne', async () => {
    const app = creerApp();
    const compte = creerCompte({ cours: [ID_SOURCE] });
    await app.ready();
    journalServeur.lignes = [];

    const reponse = await envoyer(app, ID_SOURCE, deLaCarte(1), compte);

    expect(reponse.statusCode).toBe(204);
    expect(reponse.headers['cache-control']).toBe('no-store');
    expect(lignes()).toStrictEqual([
      {
        id: signalementDeTest(1).id,
        cours: ID_SOURCE,
        element: CARTE.id,
        motif: 'reponse_fausse',
        recu_le: '2026-10-17',
      },
    ]);
    // Pas même la ligne d'une requête : son heure se rapprocherait de celle des réponses.
    expect(journalServeur.lignes).toEqual([]);
  });

  it('le_journal_technique_ne_montre_aucun_numero_saute', async () => {
    const app = creerApp();
    const compte = creerCompte({ cours: [ID_SOURCE] });
    await app.ready();
    journalServeur.lignes = [];

    for (const _ of [1, 2]) {
      await app.inject('/api/sante');
      await envoyer(app, ID_SOURCE, deLaCarte(1), compte);
    }

    // Un compteur dirait, par un trou entre deux lignes datées, l'heure du signalement.
    const reqIds = new Set(journalServeur.lignes.map((ligne) => JSON.parse(ligne).reqId));
    expect(reqIds.size).toBe(2);
    for (const reqId of reqIds) {
      expect(reqId).toMatch(/^[0-9a-f]{16}$/);
    }
  });

  it('un_second_envoi_ne_compte_pas_deux_fois', async () => {
    const app = creerApp();
    const compte = creerCompte({ cours: [ID_SOURCE] });

    for (const _ of [1, 2]) {
      expect((await envoyer(app, ID_SOURCE, deLaCarte(1), compte)).statusCode).toBe(204);
    }

    expect(lignes()).toHaveLength(1);
  });

  it('un_element_que_le_cours_n_a_pas_n_est_pas_range', async () => {
    const app = creerApp();
    const compte = creerCompte({ cours: [ID_SOURCE] });

    for (const element of [signalementDeTest(1).element, MODULE]) {
      const reponse = await envoyer(app, ID_SOURCE, deLaCarte(1, 'autre', element), compte);
      expect(reponse.statusCode).toBe(204);
    }

    expect(lignes()).toEqual([]);
  });

  it('un_corps_faux_est_refuse', async () => {
    const app = creerApp();
    const compte = creerCompte({ cours: [ID_SOURCE] });

    const reponse = await envoyer(app, ID_SOURCE, { ...deLaCarte(1), texte: 'libre' }, compte);

    expect(reponse.statusCode).toBe(400);
    expect(reponse.body).toBe('{"erreur":"requete"}');
    expect(lignes()).toEqual([]);
  });

  it('sans_droit_la_reponse_est_celle_d_un_cours_inexistant', async () => {
    const app = creerApp();
    const compte = creerCompte({ cours: [ID_A_VERIFIER] });

    const refuse = await envoyer(app, ID_SOURCE, deLaCarte(1), compte);
    const inexistant = await envoyer(app, ID_INEXISTANT, deLaCarte(1), compte);

    expect(refuse.statusCode).toBe(404);
    expect(refuse.body).toBe(inexistant.body);
    expect(inexistant.statusCode).toBe(404);
    expect((await envoyer(app, ID_SOURCE, deLaCarte(1))).statusCode).toBe(401);
    expect(lignes()).toEqual([]);
  });

  it('exige_la_personne_de_la_session', async () => {
    const app = creerApp();
    const compte = creerCompte({ cours: [ID_SOURCE] });
    const autre = creerCompte({ cours: [ID_SOURCE] });

    expect((await envoyer(app, ID_SOURCE, deLaCarte(1), compte, '')).statusCode).toBe(400);
    const refus = await envoyer(app, ID_SOURCE, deLaCarte(1), compte, autre.id);

    expect(refus.statusCode).toBe(409);
    expect(refus.body).toBe('{"erreur":"autre_personne"}');
    expect(lignes()).toEqual([]);
  });
});

describe('/api/admin/signalements', () => {
  it('liste_par_element_du_plus_signale_au_moins_signale', async () => {
    const app = creerApp();
    const proprietaire = creerCompte({ proprietaire: true });
    const signalements = creerDepotSignalements(base);
    for (const [cours, signalement] of [
      ['disparu1', signalementDeTest(1)],
      [ID_SOURCE, deLaCarte(2, 'autre', AUTRE_CARTE.id)],
      [ID_SOURCE, deLaCarte(3, 'faute_de_frappe', AUTRE_CARTE.id)],
      [ID_SOURCE, deLaCarte(4, 'reponse_fausse')],
      [ID_SOURCE, deLaCarte(5, 'reponse_fausse')],
      [ID_SOURCE, deLaCarte(6, 'autre')],
    ] as const) {
      signalements.ajouter(cours, signalement as ReturnType<typeof signalementDeTest>, T0);
    }

    const reponse = await administrer(app, 'GET', proprietaire);

    expect(reponse.statusCode).toBe(200);
    expect(reponse.headers['cache-control']).toBe('no-store');
    // Exactement ces clés : ni personne, ni jour, ni identifiant d'envoi.
    expect(reponse.json()).toStrictEqual([
      {
        cours: ID_SOURCE,
        coursTitre: 'Quellenkurs',
        element: CARTE.id,
        fichier: CARTE.fichier,
        texte: CARTE.recto,
        reponse: CARTE.verso,
        total: 3,
        motifs: { autre: 1, reponse_fausse: 2 },
      },
      {
        cours: ID_SOURCE,
        coursTitre: 'Quellenkurs',
        element: AUTRE_CARTE.id,
        fichier: AUTRE_CARTE.fichier,
        texte: AUTRE_CARTE.recto,
        reponse: AUTRE_CARTE.verso,
        total: 2,
        motifs: { autre: 1, faute_de_frappe: 1 },
      },
      {
        cours: 'disparu1',
        coursTitre: null,
        element: signalementDeTest(1).element,
        fichier: null,
        texte: null,
        reponse: null,
        total: 1,
        motifs: { reponse_fausse: 1 },
      },
    ]);
  });

  it('une_carte_en_points_montre_ses_points_apres_sa_phrase', async () => {
    const app = creerApp();
    const proprietaire = creerCompte({ proprietaire: true });
    const carte = COURS_SOURCE.modules
      .flatMap((module) => (module.type === 'cartes' ? module.cartes : []))
      .find(({ definition }) => definition !== undefined);
    creerDepotSignalements(base).ajouter(
      ID_SOURCE,
      deLaCarte(1, 'autre', carte?.id) as ReturnType<typeof signalementDeTest>,
      T0,
    );

    const [signale] = (await administrer(app, 'GET', proprietaire)).json();

    expect(signale.reponse).toBe(
      `${carte?.verso} · Punkt eins · Punkt zwei · Punkt drei · à ne pas dire : Punkt vier (Darum nicht.)`,
    );
  });

  it('traite_efface_les_signalements_de_l_element_et_eux_seuls', async () => {
    const app = creerApp();
    const proprietaire = creerCompte({ proprietaire: true });
    const signalements = creerDepotSignalements(base);
    signalements.ajouter(ID_SOURCE, deLaCarte(1) as never, T0);
    signalements.ajouter(ID_SOURCE, deLaCarte(2, 'autre') as never, T0);
    signalements.ajouter(ID_SOURCE, deLaCarte(3, 'autre', AUTRE_CARTE.id) as never, T0);
    signalements.ajouter(ID_A_VERIFIER, deLaCarte(4) as never, T0);
    const chemin = `/${ID_SOURCE}/${CARTE.id}?vus=2`;

    expect((await administrer(app, 'DELETE', proprietaire, chemin)).statusCode).toBe(204);

    expect(lignes()).toMatchObject([
      { id: signalementDeTest(3).id },
      { id: signalementDeTest(4).id },
    ]);
    expect((await administrer(app, 'DELETE', proprietaire, chemin)).statusCode).toBe(404);
  });

  it('traite_n_efface_pas_un_signalement_que_la_liste_ne_montrait_pas', async () => {
    const app = creerApp();
    const proprietaire = creerCompte({ proprietaire: true });
    const signalements = creerDepotSignalements(base);
    signalements.ajouter(ID_SOURCE, deLaCarte(1) as never, T0);
    signalements.ajouter(ID_SOURCE, deLaCarte(2, 'autre') as never, T0);
    const chemin = `/${ID_SOURCE}/${CARTE.id}`;

    const perime = await administrer(app, 'DELETE', proprietaire, `${chemin}?vus=1`);
    expect(perime.statusCode).toBe(409);
    expect(perime.body).toBe('{"erreur":"signalements_changes"}');
    for (const suite of ['', '?vus=0', '?vus=deux', '?vus=1.5']) {
      const refus = await administrer(app, 'DELETE', proprietaire, `${chemin}${suite}`);
      expect(refus.statusCode, suite).toBe(400);
    }

    expect(lignes()).toHaveLength(2);
  });

  it('n_existe_que_pour_le_proprietaire', async () => {
    const app = creerApp();
    const compte = creerCompte({ cours: [ID_SOURCE] });
    creerDepotSignalements(base).ajouter(ID_SOURCE, deLaCarte(1) as never, T0);

    for (const [methode, suite] of [
      ['GET', ''],
      ['DELETE', `/${ID_SOURCE}/${CARTE.id}?vus=1`],
    ] as const) {
      const reponse = await administrer(app, methode, compte, suite);
      expect(reponse.statusCode).toBe(404);
      expect(reponse.body).toBe('{"erreur":"introuvable"}');
      expect((await administrer(app, methode, undefined, suite)).statusCode).toBe(401);
    }
    expect(lignes()).toHaveLength(1);
  });
});
