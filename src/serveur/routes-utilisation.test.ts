import { describe, expect, it } from 'vitest';
import type { Cours } from '../domaine/contenu/modele.js';
import { decalageDeTest } from '../domaine/evenements.fixture.js';
import type { Evenement } from '../domaine/journal/evenement.js';
import type { Utilisation } from '../domaine/utilisation.js';
import type { Base } from './base/base.js';
import type { Depot, PersonneEnregistree } from './comptes/depot.js';
import {
  COURS_A_VERIFIER,
  COURS_SOURCE,
  ID_A_VERIFIER,
  ID_SOURCE,
} from './cours-factices.fixture.js';
import { installerEnvironnement, profilsDeTest, T0 } from './environnement.fixture.js';
import { creerDepotJournal } from './journal/depot-journal.js';
import { examenDeTest, reponseDeTest } from './journal/evenements.fixture.js';
import { demander, empreinteReponse } from './reponses.fixture.js';

const URL_UTILISATION = '/api/admin/utilisation';
const UN_JOUR = 24 * 60 * 60 * 1000;
const RECU_A = '2026-10-17T08:16:00.000Z';

/** Les réponses des fixtures sont du 17/10/2026. */
const LE_JOUR = new Date('2026-10-17T12:00:00.000Z');

const [CARTE] = COURS_SOURCE.modules.flatMap((module) =>
  module.type === 'cartes' ? module.cartes.map(({ id, recto }) => ({ id, recto })) : [],
);

let base: Base;
let depot: Depot;
const { creerApp, horloge } = installerEnvironnement(
  (environnement) => {
    ({ base, depot } = environnement);
  },
  { cours: [COURS_A_VERIFIER, COURS_SOURCE] },
);
const { creerPersonne, connecter: connecterJusqua } = profilsDeTest(() => depot, T0);
/** Une session qui dure au-delà de tous ces tests. */
const connecter = (personne: PersonneEnregistree) =>
  connecterJusqua(personne, 'Android', new Date(T0.getTime() + 180 * UN_JOUR));

/** Une réponse à la première carte, ou un examen. */
function repondre(personne: string, cours = ID_SOURCE, juste = false): void {
  creerDepotJournal(base).ajouter(
    personne,
    [{ ...reponseDeTest(cours, 1, juste), unite: CARTE.id }, examenDeTest(cours, 2)],
    RECU_A,
  );
}

/** `n` élèves du cours, chacune avec une session. */
function classe(n: number) {
  return Array.from({ length: n }, (_, i) => {
    const personne = creerPersonne(`Lernende ${i}`);
    depot.autoriser({ cours: ID_SOURCE, sujet: { type: 'personne', id: personne.id } });
    return { ...personne, ...connecter(personne) };
  });
}

function proprietaire() {
  const personne = creerPersonne('Prüfer Test', true);
  return { ...personne, ...connecter(personne) };
}

async function lire(jeton: string, cours?: Cours[]): Promise<Utilisation> {
  const reponse = await demander(creerApp(cours), URL_UTILISATION, jeton);
  expect(reponse.statusCode).toBe(200);
  expect(reponse.headers['cache-control']).toBe('no-store');
  return reponse.json();
}

const duCours = (utilisation: Utilisation, id = ID_SOURCE) => {
  const trouve = utilisation.cours.find(({ cours }) => cours === id);
  if (trouve === undefined) throw new Error('cours absent');
  return trouve;
};

describe('GET /api/admin/utilisation', () => {
  it('n_existe_pas_pour_une_autre_personne', async () => {
    const [eleve] = classe(1);
    const app = creerApp();
    const refus = await demander(app, URL_UTILISATION, eleve.jeton);
    const absente = await demander(app, '/api/admin/nexiste-pas', eleve.jeton);
    expect(empreinteReponse(refus)).toStrictEqual(empreinteReponse(absente));
    expect((await demander(app, URL_UTILISATION)).statusCode).toBe(401);
  });

  it('compte_la_classe_sans_le_proprietaire_ni_qui_n_a_plus_le_droit', async () => {
    horloge.maintenant = LE_JOUR;
    const chef = proprietaire();
    repondre(chef.id);
    repondre(creerPersonne('Sans droit').id);
    for (const { id } of classe(5)) repondre(id);

    const lu = duCours(await lire(chef.jeton));

    expect(lu).toMatchObject({ titre: 'Quellenkurs', personnes: 5, activite: [5, 0, 0, 0] });
    expect(lu.ratees).toMatchObject([
      { unite: CARTE.id, texte: CARTE.recto, erreur: 100, personnes: 5 },
    ]);
    expect(lu.fonctions).toContainEqual({ fonction: 'cartes', personnes: 5 });
    expect(lu.fonctions).toContainEqual({ fonction: 'examen', personnes: 5 });
    expect(lu.etapes[0]).toMatchObject({ personnes: 5, reussite: 0 });
    // L'autre cours, que personne n'a.
    expect(duCours(await lire(chef.jeton), ID_A_VERIFIER)).toMatchObject({ personnes: 0 });
  });

  it('le_programme_decale_d_une_personne_ne_change_pas_les_chiffres_de_la_classe', async () => {
    horloge.maintenant = LE_JOUR;
    const chef = proprietaire();
    const eleves = classe(5);
    for (const { id } of eleves) repondre(id);
    // Un planning daté et décalable, dont le geste refermerait la seconde étape pour chaque personne.
    const etape = (titre: string, seance: string) => ({
      titre,
      seance,
      genre: 'cours' as const,
      modules: [],
    });
    const etapes = [etape('Tag 1', '2026-10-05'), etape('Tag 2', '2026-10-12')];
    const catalogue = [{ ...COURS_SOURCE, planning: { decalage: true, etapes } }];
    const avant = duCours(await lire(chef.jeton, catalogue));
    expect(avant.etapes.map(({ titre, enCours }) => [titre, enCours])).toEqual([
      ['Tag 2', true],
      ['Tag 1', false],
    ]);

    const decalage = decalageDeTest(ID_SOURCE, 9, '2026-10-06T08:00:00.000+02:00', [
      { depuis: '2026-10-06', semaines: 4 },
    ]);
    for (const { id } of eleves) creerDepotJournal(base).ajouter(id, [decalage], RECU_A);
    expect(duCours(await lire(chef.jeton, catalogue))).toEqual(avant);
  });

  it('une_reponse_a_un_niveau_haut_ne_rate_pas_la_definition_mais_compte_dans_l_activite', async () => {
    horloge.maintenant = LE_JOUR;
    const chef = proprietaire();
    for (const { id } of classe(5)) {
      const haute: Evenement = {
        ...reponseDeTest(ID_SOURCE, 1, false),
        unite: CARTE.id,
        type: 'reponse',
        resultat: { juste: false, niveau: 'discerner' },
      };
      creerDepotJournal(base).ajouter(id, [haute], RECU_A);
    }

    const lu = duCours(await lire(chef.jeton));

    expect(lu).toMatchObject({ activite: [5, 0, 0, 0], ratees: [] });
    expect(lu.etapes).toEqual([]);
  });

  it('compare_les_deux_dernieres_periodes_de_quatre_semaines', async () => {
    horloge.maintenant = LE_JOUR;
    const chef = proprietaire();
    const module = COURS_SOURCE.modules.find(({ type }) => type === 'cartes');
    const etapes = [
      {
        titre: 'Tag 1',
        seance: '2026-08-20',
        genre: 'cours' as const,
        modules: [module?.id ?? ''],
      },
    ];
    const catalogue = [{ ...COURS_SOURCE, planning: { etapes } }];
    const faire = (eleves: ReturnType<typeof classe>) => {
      for (const { id } of eleves) {
        const le = (n: number, jour: string, juste: boolean) => ({
          ...reponseDeTest(ID_SOURCE, n, juste),
          unite: CARTE.id,
          repondu_a: `${jour}T08:00:00.000+02:00`,
        });
        creerDepotJournal(base).ajouter(
          id,
          [le(1, '2026-08-20', true), le(2, '2026-09-01', true), le(3, '2026-10-01', false)],
          RECU_A,
        );
      }
    };
    const comparaison = async () => duCours(await lire(chef.jeton, catalogue)).comparaison;
    faire(classe(4));
    expect(await comparaison()).toMatchObject({
      personnes: null,
      mesures: Array.from({ length: 5 }, () => ({ avant: null, maintenant: null })),
      fonctions: expect.arrayContaining([{ fonction: 'cartes', avant: null, maintenant: null }]),
    });
    faire(classe(1));
    const lu = await comparaison();
    expect(lu).toMatchObject({
      avant: { debut: '2026-08-17', fin: '2026-09-13' },
      maintenant: { debut: '2026-09-14', fin: '2026-10-11' },
      personnes: 5,
      fonctions: expect.arrayContaining([{ fonction: 'cartes', avant: 5, maintenant: 5 }]),
    });
    expect(lu?.mesures).toContainEqual({ mesure: 'reussite', avant: 100, maintenant: 0 });
    // Le programme se compte sur ce qui se pose : la part vue n'est ni nulle ni vide.
    expect(lu?.mesures.find(({ mesure }) => mesure === 'programme')?.maintenant).toBeGreaterThan(0);
  });

  it('masque_une_petite_classe', async () => {
    horloge.maintenant = LE_JOUR;
    const chef = proprietaire();
    for (const { id } of classe(4)) repondre(id);

    expect(duCours(await lire(chef.jeton))).toMatchObject({
      personnes: null,
      activite: [null, 0, 0, 0],
      ratees: [],
      etapes: [{ personnes: null, reussite: null }],
    });
  });

  it('ne_rend_ni_nom_ni_note_ni_reponse_d_une_personne', async () => {
    horloge.maintenant = LE_JOUR;
    const chef = proprietaire();
    const eleves = classe(6);
    for (const { id } of eleves) repondre(id);
    const corps = JSON.stringify(await lire(chef.jeton));
    for (const { id, nomAffiche } of eleves) {
      expect(corps).not.toContain(id);
      expect(corps).not.toContain(nomAffiche);
    }
    expect(corps).not.toMatch(/"(note|minutes|points)"/);
  });

  it('les_personnes_a_relancer_ont_un_cours_et_une_raison', async () => {
    const chef = proprietaire();
    const [muette, partie] = classe(2);
    creerPersonne('Sans cours');
    repondre(partie.id);
    horloge.maintenant = new Date(T0.getTime() + 14 * UN_JOUR);

    expect((await lire(connecter(chef).jeton)).aRelancer).toEqual([
      { id: muette.id, raison: 'sans_reponse' },
      { id: partie.id, raison: 'sans_activite' },
    ]);
  });

  it('la_version_vient_de_l_en_tete_de_l_application', async () => {
    const chef = proprietaire();
    const eleves = classe(10);
    const app = creerApp();
    const dire = (jeton: string, revision: string) =>
      app.inject({
        url: '/api/moi',
        headers: { 'x-ancrage-revision': revision },
        cookies: { ancrage_session: jeton },
      });
    for (const { jeton } of eleves.slice(0, 5)) await dire(jeton, 'local');
    // Une valeur qui n'a pas la forme d'une révision ne s'écrit pas.
    for (const { jeton } of eleves.slice(5)) await dire(jeton, 'un texte libre');
    expect((await lire(chef.jeton)).versions).toEqual({ aJour: 5, ancienne: 0, inconnue: 5 });

    for (const { jeton } of eleves.slice(5)) await dire(jeton, 'abcdef0');
    expect((await lire(chef.jeton)).versions).toEqual({ aJour: 5, ancienne: 5, inconnue: 0 });

    // Vingt-huit jours plus tard, plus aucun appareil n'est récent.
    horloge.maintenant = new Date(T0.getTime() + 28 * UN_JOUR);
    expect((await lire(chef.jeton)).versions).toEqual({ aJour: 0, ancienne: 0, inconnue: 0 });
  });
});
