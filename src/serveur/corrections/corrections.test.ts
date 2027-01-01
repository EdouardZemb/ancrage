import { beforeEach, describe, expect, it, vi } from 'vitest';
import { valeursDe } from '../../domaine/corrections/champs.js';
import { cartesSituees } from '../../domaine/corrections/cours-corrige.js';
import type { Base } from '../base/base.js';
import type { Depot } from '../comptes/depot.js';
import { supprimerPersonne } from '../comptes/suppression.js';
import { coursDExemple, DOSSIER_EXEMPLE } from '../contenus/exemple.disque.fixture.js';
import { installerEnvironnement } from '../environnement.fixture.js';
import { type Analyser, analyserIci } from './analyse-corrigee.js';
import { type Corrections, creerCorrections } from './corrections.js';
import { creerDepotCorrections } from './depot-corrections.js';

const COURS = coursDExemple();
const CARTE = 'pg1458ga';
const AUTRE = 'hvxcj27n';
const A_EXPLICATION = 'jdd4axcc';
const ecrite = (id: string) => {
  const situee = cartesSituees(COURS).get(id);
  if (situee === undefined) throw new Error('carte de l’exemple introuvable');
  return situee.carte;
};
const GIT = valeursDe(ecrite(CARTE));

let base: Base;
let depot: Depot;
let auteur: string;
const { horloge } = installerEnvironnement((environnement) => {
  ({ base, depot } = environnement);
});
beforeEach(() => {
  auteur = depot.creerPersonne({ nomAffiche: 'Bearbeitung Test', langue: 'de' }).id;
});

const creer = (analyser: Analyser = analyserIci(DOSSIER_EXEMPLE)): Corrections =>
  creerCorrections({ base, cours: [COURS], analyser, horloge: () => horloge.maintenant });

/** Un redémarrage : ce que la base porte se repose sur les cours de git. */
async function redemarrer(analyser?: Analyser): Promise<Corrections> {
  const corrections = creer(analyser);
  await corrections.charger((erreur) => {
    throw erreur;
  });
  return corrections;
}

const recto = (avant: string, apres: string) => ({ recto: { avant, apres } });
const corriger = (
  corrections: Corrections,
  champs: Parameters<Corrections['corriger']>[0]['champs'],
  { carte = CARTE, verifie = false } = {},
) => corrections.corriger({ cours: COURS.id, carte, champs, auteur, verifie });

const servie = (corrections: Corrections, id = CARTE) =>
  cartesSituees(corrections.catalogue.cours()[0]).get(id)?.carte;

/** Une correction écrite droit dans la base : ce qu'un contenu d'avant a accepté. */
const ranger = (element: string, avant: string, apres: string, cours = COURS.id) =>
  creerDepotCorrections(base).ajouter(
    {
      cours,
      element,
      champs: [{ champ: 'recto', base: avant, avant, apres }],
      verifieLe: null,
      auteur,
    },
    horloge.maintenant,
  );

describe('corriger', () => {
  it('le_cours_servi_change_et_la_carte_redevient_a_verifier', async () => {
    const corrections = creer();

    const reponse = await corriger(corrections, recto(GIT.recto, 'überbrühen'));

    expect(reponse).toStrictEqual({
      etat: 'faite',
      valeurs: { ...GIT, recto: 'überbrühen' },
    });
    expect(servie(corrections)).toMatchObject({ recto: 'überbrühen', statut: 'à vérifier' });
    expect(corrections.valeurs(COURS.id, CARTE)?.recto).toBe('überbrühen');
    expect(corrections.lister()).toMatchObject([
      {
        cours: COURS.id,
        element: CARTE,
        auteur,
        etat: 'active',
        verifieLe: null,
        creeLe: horloge.maintenant.toISOString(),
        champs: [{ champ: 'recto', base: GIT.recto, avant: GIT.recto, apres: 'überbrühen' }],
      },
    ]);
  });

  it('qui_verifie_laisse_la_carte_verifiee_au_jour_du_serveur', async () => {
    const corrections = creer();

    await corriger(corrections, recto(GIT.recto, 'überbrühen'), { verifie: true });

    expect(servie(corrections)).toMatchObject({ statut: 'vérifié', verifieLe: '2026-10-16' });
  });

  it('une_seconde_correction_garde_le_texte_de_git_pour_base', async () => {
    const corrections = creer();
    await corriger(corrections, recto(GIT.recto, 'eins'));

    await corriger(corrections, recto('eins', 'zwei'));

    expect(corrections.lister()[1].champs).toStrictEqual([
      { champ: 'recto', base: GIT.recto, avant: 'eins', apres: 'zwei' },
    ]);
    expect(servie(corrections)?.recto).toBe('zwei');
  });

  it('une_carte_changee_entre_temps_est_un_conflit_qui_rend_le_texte_montre', async () => {
    const corrections = creer();
    // Deux écrans ouverts sur le même texte envoient ensemble : le second attend son tour.
    const [premiere, seconde] = await Promise.all([
      corriger(corrections, recto(GIT.recto, 'eins')),
      corriger(corrections, recto(GIT.recto, 'zwei')),
    ]);

    expect(premiere.etat).toBe('faite');
    expect(seconde).toStrictEqual({ etat: 'conflit', valeurs: { ...GIT, recto: 'eins' } });
    expect(corrections.lister()).toHaveLength(1);
  });

  it('rien_de_change_n_ecrit_rien', async () => {
    const analyser = vi.fn(analyserIci(DOSSIER_EXEMPLE));
    const corrections = creer(analyser);

    expect(await corriger(corrections, recto(GIT.recto, GIT.recto))).toStrictEqual({
      etat: 'faite',
      valeurs: GIT,
    });
    expect(corrections.lister()).toStrictEqual([]);
    expect(analyser).not.toHaveBeenCalled();
  });

  it('un_texte_que_le_controle_refuse_ne_s_ecrit_pas', async () => {
    const corrections = creer();

    const reponse = await corriger(corrections, recto(GIT.recto, ecrite(AUTRE).recto));

    expect(reponse).toStrictEqual({
      etat: 'refusee',
      refus: [{ champ: 'recto', raison: 'question_en_double' }],
    });
    expect(corrections.lister()).toStrictEqual([]);
    expect(corrections.catalogue.cours()[0]).toBe(COURS);
  });

  it('une_carte_inconnue_ou_a_explication_ne_se_corrige_pas', async () => {
    const corrections = creer();

    for (const carte of ['zzzzzzz1', A_EXPLICATION]) {
      expect(await corriger(corrections, recto('a', 'b'), { carte })).toStrictEqual({
        etat: 'introuvable',
      });
      expect(corrections.valeurs(COURS.id, carte)).toBeUndefined();
    }
    expect(corrections.valeurs('zzzzzzzz', CARTE)).toBeUndefined();
  });

  it('un_controle_en_panne_rejette_sans_rien_ecrire_et_la_suivante_passe', async () => {
    const analyser = vi.fn(analyserIci(DOSSIER_EXEMPLE));
    analyser.mockRejectedValueOnce(new Error('processus mort'));
    const corrections = creer(analyser);

    await expect(corriger(corrections, recto(GIT.recto, 'eins'))).rejects.toThrow('processus mort');
    expect(corrections.lister()).toStrictEqual([]);
    expect((await corriger(corrections, recto(GIT.recto, 'zwei'))).etat).toBe('faite');
  });
});

describe('annuler', () => {
  it('le_texte_d_avant_revient_et_l_histoire_reste', async () => {
    const corrections = creer();
    await corriger(corrections, recto(GIT.recto, 'eins'));
    await corriger(corrections, recto('eins', 'zwei'));
    const [premiere, seconde] = corrections.lister();

    await corrections.annuler([seconde.id], auteur);
    expect(servie(corrections)?.recto).toBe('eins');

    await corrections.annuler([premiere.id], auteur);
    expect(corrections.catalogue.cours()[0]).toBe(COURS);
    expect(corrections.lister().map(({ etat }) => etat)).toStrictEqual(['annulee', 'annulee']);
  });

  it('une_date_d_annulation_ne_se_reecrit_pas', async () => {
    const corrections = creer();
    await corriger(corrections, recto(GIT.recto, 'eins'));
    const [{ id }] = corrections.lister();
    await corrections.annuler([id], auteur);
    const [{ annuleeLe }] = corrections.lister();

    horloge.maintenant = new Date(horloge.maintenant.getTime() + 60_000);
    await corrections.annuler([id], auteur);

    expect(corrections.lister()[0].annuleeLe).toBe(annuleeLe);
  });

  it('une_panne_du_controle_n_annule_rien', async () => {
    const analyser = vi.fn(analyserIci(DOSSIER_EXEMPLE));
    const corrections = creer(analyser);
    await corriger(corrections, recto(GIT.recto, 'eins'));
    await corriger(corrections, recto('eins', 'zwei'));
    analyser.mockRejectedValueOnce(new Error('processus mort'));

    await expect(corrections.annuler([corrections.lister()[1].id], auteur)).rejects.toThrow();

    expect(corrections.lister().map(({ etat }) => etat)).toStrictEqual(['active', 'active']);
    expect(servie(corrections)?.recto).toBe('zwei');
  });

  it('celle_d_un_cours_qui_n_est_plus_la_s_annule_aussi', async () => {
    const id = ranger(CARTE, 'a', 'b', 'zzzzzzzz');
    const corrections = await redemarrer();
    expect(corrections.lister()[0].etat).toBe('absente');

    await corrections.annuler([id], auteur);

    expect(corrections.lister()[0].etat).toBe('annulee');
  });
});

describe('charger', () => {
  it('un_redemarrage_repose_les_corrections', async () => {
    await corriger(creer(), recto(GIT.recto, 'überbrühen'));

    expect(servie(await redemarrer())?.recto).toBe('überbrühen');
  });

  it('une_correction_que_git_porte_est_dite_reportee', async () => {
    ranger(CARTE, 'alt', GIT.recto);

    const corrections = await redemarrer();

    expect(corrections.lister()).toMatchObject([{ etat: 'reportee' }]);
    expect(corrections.catalogue.cours()[0]).toBe(COURS);
  });

  it('une_carte_que_le_controle_refuse_montre_git_les_autres_gardent_leurs_corrections', async () => {
    const refusee = ranger(CARTE, GIT.recto, ecrite(AUTRE).recto);
    ranger('xyv4pn7g', ecrite('xyv4pn7g').recto, 'Eierschläger');

    const corrections = await redemarrer();

    expect(servie(corrections)?.recto).toBe(GIT.recto);
    expect(servie(corrections, 'xyv4pn7g')?.recto).toBe('Eierschläger');
    expect(corrections.lister().map(({ etat }) => etat)).toStrictEqual(['ecartee', 'active']);
    expect(corrections.report().cours[0].cartes.map(({ carte }) => carte)).toStrictEqual([
      'xyv4pn7g',
    ]);
    // Une carte écartée ne se corrige plus : ce qu'on y écrirait ne se montrerait pas.
    expect(await corriger(corrections, recto(GIT.recto, 'neu'))).toStrictEqual({
      etat: 'refusee',
      refus: [{ champ: null, raison: 'ecartee' }],
    });
    // L'annulation la rend à son cours.
    await corrections.annuler([refusee], auteur);
    expect((await corriger(corrections, recto(GIT.recto, 'neu'))).etat).toBe('faite');
  });

  it('un_controle_en_panne_sert_git_et_avertit', async () => {
    ranger(CARTE, GIT.recto, 'überbrühen');
    const corrections = creer(() => Promise.reject(new Error('processus mort')));
    const avertir = vi.fn();

    await corrections.charger(avertir);

    expect(avertir).toHaveBeenCalledWith(new Error('processus mort'));
    expect(corrections.catalogue.cours()[0]).toBe(COURS);
    expect(corrections.lister()[0].etat).toBe('ecartee');
  });

  it('un_texte_change_dans_git_est_un_ecart', async () => {
    ranger(CARTE, 'alt', 'neu');

    const corrections = await redemarrer();

    expect(servie(corrections)?.recto).toBe('neu');
    expect(corrections.ecarts()).toStrictEqual([
      { cours: COURS.id, element: CARTE, champ: 'recto', git: GIT.recto, montre: 'neu' },
    ]);
  });
});

it('le_report_dit_ce_que_git_porte_et_ce_qu_il_doit_porter_sans_aucun_nom', async () => {
  const corrections = creer();
  expect(corrections.report()).toStrictEqual({
    format: 'ancrage-corrections',
    version: 1,
    cours: [],
  });
  await corriger(
    corrections,
    { ...recto(GIT.recto, 'eins'), aide: { avant: null, apres: 'Denk an heisses Wasser.' } },
    { verifie: true },
  );

  expect(corrections.report().cours).toStrictEqual([
    {
      cours: COURS.id,
      cartes: [
        {
          carte: CARTE,
          champs: [
            { champ: 'recto', git: GIT.recto, neuf: 'eins' },
            { champ: 'aide', git: null, neuf: 'Denk an heisses Wasser.' },
          ],
          verifieLe: '2026-10-16',
        },
      ],
    },
  ]);
  expect(JSON.stringify(corrections.report())).not.toContain(auteur);
});

it('un_compte_supprime_laisse_son_texte_et_detache_son_nom', async () => {
  const corrections = creer();
  await corriger(corrections, recto(GIT.recto, 'eins'));

  supprimerPersonne(base, auteur, horloge.maintenant);

  expect(corrections.lister()).toMatchObject([{ auteur: null, etat: 'active' }]);
  expect(servie(await redemarrer())?.recto).toBe('eins');
});
