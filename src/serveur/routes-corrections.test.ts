import type { FastifyInstance } from 'fastify';
import { beforeEach, describe, expect, it } from 'vitest';
import { valeursDe } from '../domaine/corrections/champs.js';
import { cartesSituees } from '../domaine/corrections/cours-corrige.js';
import type { Depot } from './comptes/depot.js';
import { ORIGINE_DE_TEST } from './comptes/webauthn.fixture.js';
import { coursDExemple, DOSSIER_EXEMPLE } from './contenus/exemple.disque.fixture.js';
import { COURS_SOURCE, ID_INEXISTANT, ID_SOURCE } from './cours-factices.fixture.js';
import { installerEnvironnement, profilsDeTest, T0 } from './environnement.fixture.js';

const COURS = coursDExemple();
const CARTE = 'pg1458ga';
const AUTRE = 'hvxcj27n';
const RECTO = valeursDe(cartesSituees(COURS).get(CARTE)?.carte ?? never()).recto;
const INTROUVABLE = { erreur: 'introuvable' };

function never(): never {
  throw new Error('carte de l’exemple introuvable');
}

interface Compte {
  id: string;
  jeton: string;
}

let depot: Depot;
let app: FastifyInstance;
let proprietaire: Compte;
let editeur: Compte;
const { creerApp } = installerEnvironnement(
  (environnement) => {
    ({ depot } = environnement);
  },
  { cours: [COURS, COURS_SOURCE], dossierContenu: DOSSIER_EXEMPLE },
);
const profils = profilsDeTest(() => depot, T0);

/** Une personne qui apprend ce cours, avec ou sans le droit de le modifier. */
function creerCompte(
  nom: string,
  permissions: readonly ('modifier' | 'verifier')[] = [],
  { apprend = true, chef = false } = {},
): Compte {
  const personne = profils.creerPersonne(nom, chef);
  if (apprend) depot.autoriser({ cours: COURS.id, sujet: { type: 'personne', id: personne.id } });
  if (permissions.length > 0) depot.fixerDroitsDeModifier(COURS.id, personne.id, permissions);
  return { id: personne.id, jeton: profils.connecter(personne).jeton };
}

beforeEach(() => {
  app = creerApp();
  proprietaire = creerCompte('Prüfer Test', [], { apprend: false, chef: true });
  editeur = creerCompte('Bearbeitung Test', ['modifier']);
});

type Methode = 'GET' | 'POST' | 'PUT' | 'DELETE';

async function demander(
  compte: Compte,
  method: Methode,
  url: string,
  corps?: object,
  personne: string | undefined = compte.id,
) {
  const reponse = await app.inject({
    method,
    url,
    headers: {
      origin: ORIGINE_DE_TEST,
      ...(personne === undefined ? {} : { 'x-ancrage-personne': personne }),
    },
    cookies: { ancrage_session: compte.jeton },
    ...(corps === undefined ? {} : { payload: corps }),
  });
  return { code: reponse.statusCode, corps: reponse.body && reponse.json(), reponse };
}

const DE_LA_CARTE = `/api/cours/${COURS.id}/cartes/${CARTE}`;
const recto = (avant: string, apres: string) => ({ champs: { recto: { avant, apres } } });
const corriger = (compte: Compte, avant: string, apres: string) =>
  demander(compte, 'POST', `${DE_LA_CARTE}/corrections`, recto(avant, apres));
const suivi = async () => (await demander(proprietaire, 'GET', '/api/admin/corrections')).corps;
/** Le recto que le cours sert à cette personne. */
async function rectoServi(compte: Compte): Promise<string> {
  const { corps } = await demander(compte, 'GET', `/api/cours/${COURS.id}`);
  const cartes = corps.modules.flatMap((m: { cartes?: object[] }) => m.cartes ?? []);
  return cartes.find(({ id }: { id: string }) => id === CARTE).recto;
}

describe('les routes d’une carte', () => {
  it('une_correction_se_montre_a_toute_la_classe_des_la_lecture_suivante', async () => {
    const eleve = creerCompte('Lernende Test');
    expect(await rectoServi(eleve)).toBe(RECTO);

    const faite = await corriger(editeur, RECTO, 'überbrühen');

    expect(faite.code).toBe(200);
    expect(faite.corps.valeurs.recto).toBe('überbrühen');
    expect(faite.corps.siennes).toStrictEqual([
      {
        id: expect.any(String),
        champs: [{ champ: 'recto', avant: RECTO, apres: 'überbrühen' }],
        creeLe: T0.toISOString(),
        etat: 'active',
      },
    ]);
    expect(faite.reponse.headers['cache-control']).toBe('no-store');
    expect(await rectoServi(eleve)).toBe('überbrühen');
  });

  it('sans_le_droit_le_cours_repond_comme_un_cours_inexistant', async () => {
    const sansDroit = [
      creerCompte('Lernende Test'),
      // Le droit de modifier n'ouvre rien à qui n'apprend pas ce cours.
      creerCompte('Fremde Test', ['modifier'], { apprend: false }),
    ];
    for (const compte of sansDroit) {
      for (const [methode, suite] of [
        ['GET', `cartes/${CARTE}`],
        ['POST', `cartes/${CARTE}/corrections`],
        ['POST', 'corrections/inconnue/annulation'],
      ] as const) {
        const refus = await demander(compte, methode, `/api/cours/${COURS.id}/${suite}`);
        const absent = await demander(compte, methode, `/api/cours/${ID_INEXISTANT}/${suite}`);
        expect([refus.code, refus.corps]).toStrictEqual([404, INTROUVABLE]);
        expect([absent.code, absent.corps]).toStrictEqual([404, INTROUVABLE]);
      }
    }
  });

  it('la_personne_de_l_ecran_est_exigee', async () => {
    const url = `${DE_LA_CARTE}/corrections`;
    const corps = recto(RECTO, 'neu');

    for (const [methode, adresse] of [
      ['GET', DE_LA_CARTE],
      ['POST', url],
      ['POST', `/api/cours/${COURS.id}/corrections/inconnue/annulation`],
    ] as const) {
      expect((await demander(editeur, methode, adresse, undefined, '')).code).toBe(400);
      const autre = await demander(editeur, methode, adresse, undefined, proprietaire.id);
      expect([autre.code, autre.corps]).toStrictEqual([409, { erreur: 'autre_personne' }]);
    }
    await demander(editeur, 'POST', url, corps, proprietaire.id);
    expect((await suivi()).corrections).toStrictEqual([]);
  });

  it('un_corps_mal_forme_une_carte_absente_un_conflit_et_un_refus_se_disent', async () => {
    const url = `${DE_LA_CARTE}/corrections`;
    for (const corps of [{}, { champs: {} }, { champs: { type: { avant: 'a', apres: 'b' } } }]) {
      const mal = await demander(editeur, 'POST', url, corps);
      expect([mal.code, mal.corps]).toStrictEqual([400, { erreur: 'requete' }]);
    }

    const ailleurs = `/api/cours/${COURS.id}/cartes/zzzzzzz1`;
    for (const absente of [
      await demander(editeur, 'GET', ailleurs),
      await demander(editeur, 'POST', `${ailleurs}/corrections`, recto('a', 'b')),
    ]) {
      expect([absente.code, absente.corps]).toStrictEqual([404, INTROUVABLE]);
    }

    const conflit = await corriger(editeur, 'ein alter Text', 'neu');
    expect(conflit.code).toBe(409);
    expect(conflit.corps).toMatchObject({ erreur: 'carte_changee', valeurs: { recto: RECTO } });

    const enDouble = cartesSituees(COURS).get(AUTRE)?.carte.recto ?? never();
    const refuse = await corriger(editeur, RECTO, enDouble);
    expect([refuse.code, refuse.corps]).toStrictEqual([
      422,
      {
        erreur: 'correction_refusee',
        refus: [{ champ: 'recto', raison: 'question_en_double' }],
      },
    ]);
  });

  it('chacun_ne_voit_et_n_annule_que_les_siennes', async () => {
    const autre = creerCompte('Zweite Test', ['modifier']);
    const { corps } = await corriger(editeur, RECTO, 'eins');
    const url = `/api/cours/${COURS.id}/corrections/${corps.siennes[0].id}/annulation`;

    const vue = await demander(autre, 'GET', DE_LA_CARTE);
    expect(vue.corps).toMatchObject({ valeurs: { recto: 'eins' }, siennes: [] });
    expect(vue.reponse.body).not.toContain(editeur.id);
    const refus = await demander(autre, 'POST', url);
    expect([refus.code, refus.corps]).toStrictEqual([404, INTROUVABLE]);

    const annulee = await demander(editeur, 'POST', url);
    expect(annulee.code).toBe(200);
    expect(annulee.corps).toMatchObject({
      valeurs: { recto: RECTO },
      siennes: [{ etat: 'annulee' }],
    });
  });

  it('seul_le_droit_de_verifier_laisse_la_carte_verifiee', async () => {
    const verifie = creerCompte('Prüfung Test', ['modifier', 'verifier']);
    const statut = async () => {
      const { corps } = await demander(verifie, 'GET', `/api/cours/${COURS.id}`);
      return corps.modules
        .flatMap((m: { cartes?: object[] }) => m.cartes ?? [])
        .find(({ id }: { id: string }) => id === CARTE).statut;
    };

    await corriger(verifie, RECTO, 'eins');
    expect(await statut()).toBe('vérifié');
    // Le propriétaire modifie tout, et ne vérifie que s'il s'en est donné le droit (ED1-D8).
    await corriger(proprietaire, 'eins', 'zwei');
    expect(await statut()).toBe('à vérifier');
  });
});

describe('les éditeurs', () => {
  const url = (personne: string, cours = COURS.id) => `/api/admin/editeurs/${cours}/${personne}`;

  it('le_droit_se_donne_se_change_et_se_retire', async () => {
    const eleve = creerCompte('Lernende Test');
    const lire = async () =>
      (await demander(proprietaire, 'GET', '/api/admin/editeurs')).corps.editeurs.filter(
        ({ personne }: { personne: string }) => personne === eleve.id,
      );
    const sien = { cours: COURS.id, personne: eleve.id, apprend: true };

    for (const verifie of [false, true, false]) {
      const mis = await demander(proprietaire, 'PUT', url(eleve.id), { verifie });
      expect(mis.code).toBe(204);
      expect(await lire()).toStrictEqual([{ ...sien, verifie }]);
    }
    expect((await corriger(eleve, RECTO, 'neu')).code).toBe(200);

    expect((await demander(proprietaire, 'DELETE', url(eleve.id))).code).toBe(204);
    expect(await lire()).toStrictEqual([]);
    expect((await corriger(eleve, 'neu', 'neuer')).code).toBe(404);
    // Le droit d'apprendre n'a pas bougé, et les routes des droits ne parlent que de lui.
    const droits = await demander(proprietaire, 'GET', '/api/admin/autorisations');
    expect(droits.reponse.body).toContain(eleve.id);
    expect(droits.reponse.body).not.toContain('modifier');
  });

  it('le_proprietaire_se_donne_le_droit_de_verifier_et_le_retire', async () => {
    const mettre = async (verifie: boolean) => {
      const mis = await demander(proprietaire, 'PUT', url(proprietaire.id), { verifie });
      expect(mis.code).toBe(204);
      const { corps } = await demander(proprietaire, 'GET', '/api/admin/editeurs');
      return corps.editeurs.filter(
        ({ personne }: { personne: string }) => personne === proprietaire.id,
      );
    };

    expect(await mettre(true)).toStrictEqual([
      { cours: COURS.id, personne: proprietaire.id, verifie: true, apprend: true },
    ]);
    expect(await mettre(false)).toStrictEqual([]);
    expect((await corriger(proprietaire, RECTO, 'eins')).code).toBe(200);
  });

  it('un_editeur_qui_n_apprend_plus_est_dit_sans_effet', async () => {
    const fremde = creerCompte('Fremde Test', ['modifier'], { apprend: false });

    const { corps } = await demander(proprietaire, 'GET', '/api/admin/editeurs');

    expect(corps.editeurs).toContainEqual({
      cours: COURS.id,
      personne: fremde.id,
      verifie: false,
      apprend: false,
    });
    expect(corps.cours).toStrictEqual([
      { id: COURS.id, titre: COURS.titre, modifiable: true },
      { id: ID_SOURCE, titre: COURS_SOURCE.titre, modifiable: false },
    ]);
  });

  it('ce_qui_ne_se_donne_pas_est_refuse', async () => {
    const corps = { verifie: false };
    const refus = async (adresse: string, envoye: object = corps) =>
      (await demander(proprietaire, 'PUT', adresse, envoye)).code;

    expect(await refus(url('personne-inconnue'))).toBe(404);
    expect(await refus(url(editeur.id, ID_INEXISTANT))).toBe(404);
    expect(await refus(url(editeur.id), {})).toBe(400);
    expect(await refus(url(editeur.id, ID_SOURCE))).toBe(409);
  });
});

describe('le suivi', () => {
  it('il_dit_la_carte_son_texte_son_auteur_et_ce_qui_attend', async () => {
    await corriger(editeur, RECTO, 'eins');

    expect(await suivi()).toStrictEqual({
      corrections: [
        {
          id: expect.any(String),
          cours: COURS.id,
          coursTitre: COURS.titre,
          carte: CARTE,
          question: 'eins',
          champs: [{ champ: 'recto', avant: RECTO, apres: 'eins' }],
          creeLe: T0.toISOString(),
          etat: 'active',
          auteur: { id: editeur.id, nom: 'Bearbeitung Test' },
        },
      ],
      enAttente: 1,
      depuis: T0.toISOString(),
      ecarts: [],
    });
  });

  it('une_correction_s_annule_et_toutes_celles_d_une_personne_aussi', async () => {
    await corriger(editeur, RECTO, 'eins');
    const [{ id }] = (await suivi()).corrections;

    const inconnue = '/api/admin/corrections/inconnue/annulation';
    expect((await demander(proprietaire, 'POST', inconnue)).code).toBe(404);
    const une = await demander(proprietaire, 'POST', `/api/admin/corrections/${id}/annulation`);
    expect(une.code).toBe(204);
    expect(await suivi()).toMatchObject({ enAttente: 0, depuis: null });

    await corriger(editeur, RECTO, 'zwei');
    await corriger(proprietaire, 'zwei', 'drei');
    const toutes = '/api/admin/corrections/annulations';
    expect((await demander(proprietaire, 'POST', toutes, {})).code).toBe(400);
    const siennes = await demander(proprietaire, 'POST', toutes, { personne: editeur.id });
    expect(siennes.code).toBe(204);
    // Celle du propriétaire, faite par-dessus, se montre toujours.
    expect(await rectoServi(editeur)).toBe('drei');
    expect(await suivi()).toMatchObject({ enAttente: 1 });
  });

  it('le_fichier_de_report_se_telecharge_a_la_date_du_jour', async () => {
    await corriger(editeur, RECTO, 'eins');

    const { reponse, corps } = await demander(proprietaire, 'GET', '/api/admin/corrections/report');

    expect(reponse.headers['content-disposition']).toBe(
      'attachment; filename="corrections-2026-10-16.json"',
    );
    expect(corps).toMatchObject({
      format: 'ancrage-corrections',
      cours: [{ cours: COURS.id, cartes: [{ carte: CARTE }] }],
    });
    expect(reponse.body).not.toContain(editeur.id);
  });
});
