import { describe, expect, it } from 'vitest';
import type { Pont } from '../domaine/contenu/modele.js';
import {
  contenuAvecPonts,
  ID_ESSAI,
  ID_POTAGER,
  LAPPEN,
  ORGAN,
  PAILLIS,
  PONT,
  PONT_RETOUR,
  SEMIS,
} from '../domaine/contenu/ponts.fixture.js';
import type { Depot } from './comptes/depot.js';
import { ORIGINE_DE_TEST } from './comptes/webauthn.fixture.js';
import { COURS_SOURCE } from './cours-factices.fixture.js';
import { installerEnvironnement, ouvrirSessionDeTest } from './environnement.fixture.js';
import { demander, empreinteReponse } from './reponses.fixture.js';
import { signalementDeTest } from './signalements/signalements.fixture.js';

const T0 = new Date('2026-10-17T10:00:00.000Z');
const UN_JOUR = 24 * 60 * 60 * 1000;
const CONTENU = contenuAvecPonts();

let depot: Depot;
const { creerApp } = installerEnvironnement(
  (environnement) => {
    ({ depot } = environnement);
  },
  { debut: T0, ...CONTENU },
);

/** Une personne qui a les droits nommés, et le jeton de sa session. */
function compte({ cours = [] as string[], proprietaire = false } = {}) {
  const { id } = depot.creerPersonne({ nomAffiche: 'Lernende Test', langue: 'de', proprietaire });
  for (const unCours of cours) {
    depot.autoriser({ cours: unCours, sujet: { type: 'personne', id } });
  }
  return { id, jeton: ouvrirSessionDeTest(depot, id, new Date(T0.getTime() + UN_JOUR)).jeton };
}

describe('GET /api/ponts', () => {
  it('rend_chaque_pont_avec_ses_deux_notions', async () => {
    const { jeton } = compte({ cours: [ID_ESSAI, ID_POTAGER] });

    const reponse = await demander(creerApp(), '/api/ponts', jeton);

    expect(reponse.statusCode).toBe(200);
    expect(reponse.headers['cache-control']).toBe('no-store');
    const [premier, second] = reponse.json();
    expect(premier).toStrictEqual({
      id: PONT,
      question: "Qu'ont en commun l'organe inventé et le semis en ligne ?",
      points: ['Les deux sont inventés', 'Les deux servent aux essais'],
      aide: 'Pense aux essais.',
      notions: [
        {
          cours: { id: ID_ESSAI, titre: 'Übungskurs', langue: 'de' },
          carte: expect.objectContaining({ id: ORGAN }),
        },
        {
          cours: { id: ID_POTAGER, titre: 'Potager', langue: 'fr' },
          carte: {
            id: SEMIS,
            recto: 'Semis en ligne',
            verso: 'Des graines posées dans un sillon droit.',
          },
        },
      ],
    });
    // Le second s'attache à l'autre cours : ses notions suivent l'ordre du pont.
    expect(second.id).toBe(PONT_RETOUR);
    expect(second.notions.map((notion: { carte: { id: string } }) => notion.carte.id)).toEqual([
      PAILLIS,
      LAPPEN,
    ]);
  });

  it.each([[[ID_ESSAI]], [[ID_POTAGER]], [[]]])(
    'sans_les_deux_droits_la_reponse_est_celle_d_un_contenu_sans_pont (%j)',
    async (cours) => {
      const { jeton } = compte({ cours });

      const reponse = await demander(creerApp(), '/api/ponts', jeton);
      const temoin = await demander(creerApp(CONTENU.cours, {}, []), '/api/ponts', jeton);

      expect(reponse.json()).toEqual([]);
      expect(empreinteReponse(reponse)).toEqual(empreinteReponse(temoin));
    },
  );

  it('le_cours_lui_meme_ne_dit_rien_de_ses_ponts', async () => {
    const { jeton } = compte({ cours: [ID_ESSAI] });

    const { body, statusCode } = await demander(creerApp(), `/api/cours/${ID_ESSAI}`, jeton);

    expect(statusCode).toBe(200);
    for (const trace of [PONT, PONT_RETOUR, ID_POTAGER, SEMIS, 'Potager']) {
      expect(body).not.toContain(trace);
    }
  });

  it('un_groupe_ne_recoit_que_les_ponts_relus_de_cours_relus', async () => {
    const personne = compte();
    const groupe = depot.creerGroupe('Klasse Test');
    depot.ajouterMembre(groupe.id, personne.id);
    for (const cours of [ID_ESSAI, ID_POTAGER]) {
      depot.autoriser({ cours, sujet: { type: 'groupe', id: groupe.id } });
    }
    const relus = [{ ...COURS_SOURCE, id: ID_ESSAI }, ...CONTENU.cours.slice(1)];
    const [premier, second] = CONTENU.ponts;
    const ponts: Pont[] = [premier, { ...second, statut: 'à vérifier' }];

    const recus = await demander(creerApp(relus, {}, ponts), '/api/ponts', personne.jeton);
    // Le cours d'essai a des éléments « à vérifier », sans dérogation (invariant 9).
    const nonRelu = await demander(creerApp(), '/api/ponts', personne.jeton);

    expect(recus.json().map(({ id }: { id: string }) => id)).toEqual([PONT]);
    expect(nonRelu.json()).toEqual([]);
  });

  it('un_droit_retire_ferme_le_pont_aussitot', async () => {
    const personne = compte({ cours: [ID_ESSAI] });
    const droit = depot.autoriser({
      cours: ID_POTAGER,
      sujet: { type: 'personne', id: personne.id },
    });
    const app = creerApp();
    const avant = await demander(app, '/api/ponts', personne.jeton);

    depot.retirerAutorisation(droit.id);

    expect(avant.json()).toHaveLength(2);
    expect((await demander(app, '/api/ponts', personne.jeton)).json()).toEqual([]);
  });

  it('refuse_sans_session_et_a_une_autre_personne_que_celle_nommee', async () => {
    const app = creerApp();
    const { jeton } = compte({ cours: [ID_ESSAI, ID_POTAGER] });

    const sansSession = await demander(app, '/api/ponts');
    const autre = await app.inject({
      method: 'GET',
      url: '/api/ponts',
      headers: { 'x-ancrage-personne': compte().id },
      cookies: { ancrage_session: jeton },
    });

    expect(sansSession.statusCode).toBe(401);
    expect(autre.statusCode).toBe(409);
    expect(autre.body).not.toContain(PONT);
  });
});

describe('le signalement d un pont', () => {
  it('se_range_au_cours_d_attache_et_a_lui_seul', async () => {
    const app = creerApp();
    const personne = compte({ cours: [ID_ESSAI, ID_POTAGER], proprietaire: true });
    const envoyer = (cours: string) =>
      app.inject({
        method: 'POST',
        url: `/api/cours/${cours}/signalements`,
        headers: { origin: ORIGINE_DE_TEST, 'x-ancrage-personne': personne.id },
        payload: { ...signalementDeTest(1), element: PONT, motif: 'reponse_fausse' },
        cookies: { ancrage_session: personne.jeton },
      });

    // L'envoi répond de même à un élément inconnu du cours : seul l'attache le range.
    for (const cours of [ID_POTAGER, ID_ESSAI]) {
      expect((await envoyer(cours)).statusCode).toBe(204);
    }
    const liste = await demander(app, '/api/admin/signalements', personne.jeton);
    expect(liste.json()).toEqual([
      expect.objectContaining({
        cours: ID_ESSAI,
        element: PONT,
        fichier: 'ponts.yaml',
        texte: "Qu'ont en commun l'organe inventé et le semis en ligne ?",
        reponse: 'Les deux sont inventés · Les deux servent aux essais',
        total: 1,
      }),
    ]);
  });
});
