import { expect, it } from 'vitest';
import { analyserContenus } from '../contenu/analyse.js';
import { exempleDeCours } from '../contenu/exemple.fixture.js';
import { idsDeFeuille, idsDeTache } from '../contenu/feuille.js';
import type { Tache } from '../contenu/modele.js';
import { coursServiDeTest } from '../cours/cours.fixture.js';
import {
  correctionFermee,
  ficheARemplir,
  modeDuPremierPassage,
  premiereARemplir,
} from './premier-passage.js';
import { idsDeTacheAVenir } from './saisies.js';

/* Le premier passage d'une fiche corrigée (ancrage#241), sur la fiche du cours de test, inventée. */

function fiche() {
  const feuille = coursServiDeTest().modules.find((m) => m.type === 'feuille');
  if (feuille?.type !== 'feuille') throw new Error('pas de feuille');
  return feuille;
}

const taches = () => fiche().parties.flatMap((partie) => partie.taches);
const aRemplir = () => ficheARemplir(fiche()).parties.flatMap((partie) => partie.taches);

function tacheDuGenre<G extends Tache['genre']>(genre: G) {
  return aRemplir().find((tache) => tache.genre === genre);
}

it('la_correction_est_fermee_tant_qu_aucun_element_n_a_de_reponse', () => {
  const [premier, ...autres] = idsDeFeuille(fiche());
  expect(correctionFermee(fiche(), new Set())).toBe(true);
  expect(correctionFermee(fiche(), new Set(['c1000001']))).toBe(true);
  expect(correctionFermee(fiche(), new Set([premier]))).toBe(false);
  expect(correctionFermee(fiche(), new Set([autres[autres.length - 1]]))).toBe(false);
});

it('la_fiche_a_remplir_garde_ses_titres_ses_consignes_et_ses_identifiants', () => {
  const remplie = ficheARemplir(fiche());
  const { id, numero, titre } = fiche();
  expect(remplie).toMatchObject({ type: 'feuille-a-venir', id, numero, titre });
  expect(remplie.parties.map((partie) => partie.titre)).toEqual(
    fiche().parties.map((partie) => partie.titre),
  );
  expect(aRemplir().map(({ id, genre, consigne }) => [id, genre, consigne])).toEqual(
    taches().map(({ id, genre, consigne }) => [id, genre, consigne]),
  );
  expect(aRemplir().map(idsDeTacheAVenir)).toEqual(taches().map(idsDeTache));
});

it('la_fiche_a_remplir_garde_le_lien_d_une_tache_et_n_en_ajoute_pas', () => {
  const lien = { texte: 'Rezept ansehen', adresse: 'https://example.org/rezept' };
  const corrigee = fiche();
  const [partie] = corrigee.parties;
  partie.taches = partie.taches.map((tache, rang) => (rang === 0 ? { ...tache, lien } : tache));
  const [avec, sans] = ficheARemplir(corrigee).parties[0].taches;
  expect(avec.lien).toEqual(lien);
  expect(Object.hasOwn(sans, 'lien')).toBe(false);
});

it('la_fiche_a_remplir_ne_porte_aucune_cle_de_reponse', () => {
  const cles = new Set<string>();
  JSON.stringify(ficheARemplir(fiche()), (cle, valeur) => {
    cles.add(cle);
    return valeur;
  });
  for (const cle of [
    'reponse',
    'reponses',
    'vrai',
    'correction',
    'explication',
    'cible',
    'categorie',
    'distracteurs',
    'variantes',
    'statut',
  ]) {
    expect(cles.has(cle), cle).toBe(false);
  }
});

it('chaque_genre_garde_ce_qui_se_remplit', () => {
  expect(tacheDuGenre('classement')).toMatchObject({
    categories: ['Tempo', 'Lage'],
    elements: [
      { id: 'fb000004', terme: 'tachy-' },
      { id: 'fb000005', terme: 'brady-' },
      { id: 'fb000006', terme: 'endo-' },
    ],
  });
  expect(tacheDuGenre('vrai-faux')).toMatchObject({
    affirmations: [
      { id: 'fb000008', affirmation: 'Die Milz filtert das Blut.' },
      { id: 'fb000009', affirmation: 'Der Magen ist ein paariges Organ.' },
    ],
  });
  expect(tacheDuGenre('orthographe')).toMatchObject({
    mots: [{ id: 'fb000012', fautif: 'Tachykardi' }],
  });
  expect(tacheDuGenre('ouverte')).toMatchObject({
    questions: [{ id: 'fb000013', question: 'Wozu dient die Leber?' }],
  });
  // La liste d'une tâche à trous reste ; sans liste, la clé n'y est pas.
  const [avec, sans] = aRemplir().filter((tache) => tache.genre === 'trous');
  const origine = taches().find((tache) => tache.genre === 'trous');
  expect('liste' in avec && avec.liste).toEqual(origine?.genre === 'trous' && origine.liste);
  expect('liste' in sans).toBe(false);
  expect(sans).toMatchObject({
    phrases: [{ id: 'fb000011', texte: 'Die Vorsilbe ___ bedeutet schnell.' }],
  });
});

/** Une tâche seule, à remplir. */
function seule(tache: Tache) {
  return ficheARemplir({ ...fiche(), parties: [{ titre: 'Teil A', taches: [tache] }] }).parties[0]
    .taches[0];
}

it('les_choix_sont_melanges_toujours_de_la_meme_facon', () => {
  const statut = 'source' as const;
  const lettres = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  const appariement = seule({
    id: 'fa000071',
    genre: 'appariement',
    consigne: 'Ordnen.',
    paires: [...lettres, 'a'].map((cible, i) => ({
      id: `fb00007${i}`,
      terme: `T${i}`,
      cible,
      statut,
    })),
  });
  if (appariement.genre !== 'appariement') throw new Error('un appariement attendu');
  // Chaque cible une seule fois, jamais en face de son terme par l'ordre du contenu.
  expect([...appariement.cibles].sort()).toEqual(lettres);
  expect(appariement.cibles).not.toEqual(lettres);
  expect(appariement.paires[1]).toEqual({ id: 'fb000071', terme: 'T1' });

  const qcm = () =>
    seule({
      id: 'fa000072',
      genre: 'qcm',
      consigne: 'Wählen.',
      questions: lettres.map((x) => ({
        id: `fb00008${x}`,
        question: `${x}?`,
        reponse: 'richtig',
        distracteurs: ['eins', 'zwei', 'drei'],
        statut,
      })),
    });
  const tache = qcm();
  if (tache.genre !== 'qcm') throw new Error('un QCM attendu');
  for (const { options } of tache.questions) {
    expect([...options].sort()).toEqual(['drei', 'eins', 'richtig', 'zwei']);
  }
  // La bonne réponse change de place d'une question à l'autre, et pas d'une lecture à l'autre.
  expect(
    new Set(tache.questions.map(({ options }) => options.indexOf('richtig'))).size,
  ).toBeGreaterThan(1);
  expect(qcm()).toEqual(tache);
});

it('une_tache_d_un_genre_inconnu_est_sautee', () => {
  const inconnue = { id: 'fa000099', genre: 'dessin', consigne: 'Zeichnen.' } as unknown as Tache;
  const feuille = { ...fiche(), parties: [{ titre: 'Teil A', taches: [inconnue, ...taches()] }] };
  expect(ficheARemplir(feuille).parties[0].taches).toHaveLength(taches().length);
});

it('la_fiche_du_cours_d_exemple_se_remplit_aussi', () => {
  const feuille = analyserContenus(exempleDeCours()).cours[0].modules.find(
    (module) => module.type === 'feuille',
  );
  if (feuille?.type !== 'feuille') throw new Error('pas de feuille');
  const remplie = ficheARemplir(feuille);
  expect(remplie.parties.flatMap((partie) => partie.taches.flatMap(idsDeTacheAVenir))).toEqual(
    idsDeFeuille(feuille),
  );
});

it('le_mode_est_celui_de_la_fiche_corrigee', () => {
  expect(taches().map((tache) => [tache.genre, modeDuPremierPassage(tache)])).toEqual([
    ['appariement', 'association'],
    ['classement', 'association'],
    ['qcm', 'choix'],
    ['vrai-faux', 'choix'],
    ['trous', 'choix'],
    ['trous', 'saisie'],
    ['orthographe', 'saisie'],
    ['ouverte', 'montree'],
  ]);
});

/** Une fiche à venir inventée, et deux fiches corrigées tirées de celle du cours de test. */
function troisFiches() {
  const corrigee = fiche();
  const aVenir = { ...ficheARemplir(corrigee), id: 'fa000001' };
  const ancienne = { ...corrigee, id: 'fe0000aa' };
  return { aVenir, corrigee, ancienne };
}

const jamaisRendue = () => false;

it('la_premiere_a_remplir_est_la_premiere_de_la_liste_qui_n_est_pas_rendue', () => {
  const { aVenir, corrigee, ancienne } = troisFiches();
  const liste = [aVenir, corrigee, ancienne];
  // Rien de répondu, rien de rendu : la première de la liste, à venir ou corrigée.
  expect(premiereARemplir(liste, new Set(), jamaisRendue)).toBe(aVenir);
  expect(premiereARemplir([corrigee, aVenir], new Set(), jamaisRendue)).toBe(corrigee);
  // Rendue, une fiche laisse sa place à la suivante ; toutes rendues, il n'y en a pas.
  expect(premiereARemplir(liste, new Set(), (id) => id === aVenir.id)).toBe(corrigee);
  expect(premiereARemplir(liste, new Set(), (id) => id !== ancienne.id)).toBe(ancienne);
  expect(premiereARemplir(liste, new Set(), () => true)).toBeUndefined();
  expect(premiereARemplir([], new Set(), jamaisRendue)).toBeUndefined();
});

it('une_fiche_corrigee_deja_repondue_ne_se_remplit_plus_une_fiche_a_venir_si', () => {
  const { aVenir, corrigee } = troisFiches();
  const [premier] = idsDeFeuille(corrigee);
  // Sa correction est ouverte : la fiche corrigée n'est plus à remplir.
  expect(premiereARemplir([corrigee], new Set([premier]), jamaisRendue)).toBeUndefined();
  expect(premiereARemplir([corrigee, aVenir], new Set([premier]), jamaisRendue)).toBe(aVenir);
  // Une fiche à venir n'a pas de correction : seul son rendu la retire.
  expect(premiereARemplir([aVenir], new Set([premier]), jamaisRendue)).toBe(aVenir);
  expect(premiereARemplir([aVenir], new Set([premier]), () => true)).toBeUndefined();
});
