import { expect, it } from 'vitest';
import { unitesDeCartes } from '../../domaine/cartes/unites.js';
import { analyserContenus } from '../../domaine/contenu/analyse.js';
import { exempleDeCours, modifier } from '../../domaine/contenu/exemple.fixture.js';
import { coursServiUtilisable, versCoursServi } from '../../domaine/cours/servi.js';
import { sonsDuCours, sonsParUnite } from '../../domaine/ecoute/sons.js';
import { listeAVerifier } from './a-verifier.js';
import { textesDuCours } from './client.js';
import { calculerReference } from './reference.js';

/* La clé `musique.tirage` d'une carte (lot MU2), posée sur les cartes du cours d'essai. Tirages inventés. */

const CARTES = 'essai/cartes/02-vorsilben.yaml';
const PROTO = '4g84caqa';
const KONTRA = 'rzbyrqna';

const TIRAGE = { portee: 'sol', de: 'C', a: 'g', secondes: 60, seuil: 30 };
const DO = { portee: 'sol', notes: 'C' };

function avecMusique(musique: unknown, fichiers = exempleDeCours()): Map<string, string> {
  return modifier(
    fichiers,
    CARTES,
    'verso: "erfunden, nur zur Übung"',
    `verso: "erfunden, nur zur Übung"\n    musique: ${JSON.stringify(musique)}`,
  );
}

const refusDe = (fichiers: Map<string, string>): string[] =>
  analyserContenus(fichiers).erreurs.map(({ lieu, message }) =>
    `${lieu} ${message}`.replace('cartes[0].musique', 'M'),
  );
const refus = (tirage: unknown, autres = {}) => refusDe(avecMusique({ tirage, ...autres }));

function lu(fichiers: Map<string, string>) {
  const { cours, erreurs } = analyserContenus(fichiers);
  expect(erreurs).toEqual([]);
  return cours[0];
}

const cartesDe = (cours: ReturnType<typeof lu>) =>
  cours.modules.flatMap((module) => (module.type === 'cartes' ? module.cartes : []));

it('une_carte_porte_son_tirage_tel_qu_il_est_ecrit', () => {
  const musiqueDe = (tirage: unknown) =>
    cartesDe(lu(avecMusique({ tirage }))).find(({ id }) => id === PROTO)?.musique;
  expect(musiqueDe(TIRAGE)).toStrictEqual({ tirage: TIRAGE });
  const arme = { ...TIRAGE, portee: 'fa', armure: '2b', de: 'F,,', a: 'C' };
  expect(musiqueDe(arme)).toStrictEqual({ tirage: arme });
});

it('le_tirage_ne_va_avec_aucune_autre_cle_de_musique', () => {
  const seul = ['M.tirage tirage ne va avec aucune autre clé de musique.'];
  expect(refus(TIRAGE, { question: DO })).toEqual(seul);
  expect(refus(TIRAGE, { reponse: DO })).toEqual(seul);
  expect(refus(TIRAGE, { reponse: DO, distracteurs: [{ portee: 'sol', notes: 'D' }] })).toEqual(
    seul,
  );
  expect(refusDe(avecMusique({}))).toEqual(['M musique demande question, reponse ou tirage.']);
});

it('un_tirage_mal_ecrit_dit_chacune_de_ses_fautes', () => {
  expect(refus({ ...TIRAGE, de: 'C', a: 'F' })).toEqual([
    'M.tirage l’étendue a moins de cinq degrés',
  ]);
  expect(refus({ ...TIRAGE, de: '^C', secondes: 20, seuil: 200, armure: '9#' })).toEqual([
    'M.tirage « armure » : attendu de « 1# » à « 7# » ou de « 1b » à « 7b »',
    'M.tirage « de » : une seule note, sans altération ni durée',
    'M.tirage « secondes » : un entier de 30 à 120',
    'M.tirage « seuil » : un entier de 5 à 120',
  ]);
});

it('le_schema_refuse_la_portee_du_piano_une_cle_inconnue_et_une_cle_qui_manque', () => {
  for (const ecrit of [
    { ...TIRAGE, portee: 'piano' },
    { ...TIRAGE, notes: 'C' },
    { ...TIRAGE, secondes: '60' },
    { portee: 'sol', de: 'C', a: 'g', secondes: 60 },
    { portee: 'sol', de: 'C', secondes: 60, seuil: 30 },
  ]) {
    const refuses = refus(ecrit);
    expect(refuses).toHaveLength(1);
    expect(refuses[0]).toMatch(/^M\.tirage/);
  }
});

it.each([
  [
    'definition',
    { indispensables: ['etwas ganz Neues', 'es steht vorne im Wort'] },
    'cartes[0].definition Une carte à extrait n’a pas de points.',
  ],
  [
    'explication',
    { idee: [{ texte: 'Eine Linie höher als vorher.' }] },
    'cartes[0].explication Une carte tirée n’a pas d’explication.',
  ],
  [
    'questions',
    [{ id: 'aa1111aa', niveau: 'expliquer', question: 'Warum?', points: ['eins', 'zwei'] }],
    'cartes[0].questions Une carte tirée n’a pas de questions de niveau.',
  ],
])('une_carte_tiree_refuse_la_cle_%s', (cle, valeur, message) => {
  const avec = avecMusique({ tirage: TIRAGE });
  // Seule une question porte un identifiant, à inscrire.
  const inscrits =
    cle === 'questions' ? modifier(avec, 'ids.lock', 'j5by5stz\n', 'j5by5stz\naa1111aa\n') : avec;
  const fichiers = modifier(
    inscrits,
    CARTES,
    '    musique: ',
    `    ${cle}: ${JSON.stringify(valeur)}\n    musique: `,
  );
  expect(refusDe(fichiers)).toEqual([message]);
});

it('deux_cartes_tirees_de_meme_recto_sont_refusees', () => {
  const fichiers = modifier(
    avecMusique({ tirage: TIRAGE }),
    CARTES,
    'recto: "kontra-"\n    verso: "gegen"',
    `recto: "proto-"\n    verso: "gegen"\n    musique: ${JSON.stringify({ tirage: { ...TIRAGE, portee: 'fa', de: 'C,', a: 'C' } })}`,
  );
  expect(refusDe(fichiers)).toEqual(['cartes[1].recto Recto en double : déjà en cartes[0].recto.']);
});

it('la_carte_servie_porte_son_tirage_en_copie_et_le_client_la_lit', () => {
  const cours = lu(avecMusique({ tirage: TIRAGE }));
  const servi = versCoursServi(cours);
  const servie = servi.modules
    .flatMap((module) => (module.type === 'cartes' ? module.cartes : []))
    .find(({ id }) => id === PROTO);
  expect(servie?.musique).toStrictEqual({ tirage: TIRAGE });
  const source = cartesDe(cours).find(({ id }) => id === PROTO)?.musique;
  expect(servie?.musique?.tirage).not.toBe(source?.tirage);
  expect(coursServiUtilisable(JSON.parse(JSON.stringify(servi)))).toBe(true);
});

it('l_unite_porte_son_tirage_sans_sens_inverse', () => {
  const cours = lu(avecMusique({ tirage: TIRAGE }));
  const unites = unitesDeCartes(
    cours.modules.filter((module) => module.type === 'cartes'),
    cours.langueApprise,
  );
  const deProto = unites.filter(({ id }) => id.startsWith(PROTO));
  expect(deProto.map(({ id }) => id)).toEqual([PROTO]);
  expect(deProto[0].musique).toStrictEqual({ tirage: TIRAGE });
  // Sans la clé, la même carte a son sens inverse.
  const sans = lu(exempleDeCours());
  const nues = unitesDeCartes(
    sans.modules.filter((module) => module.type === 'cartes'),
    sans.langueApprise,
  );
  expect(nues.map(({ id }) => id)).toContain(`${PROTO}:inverse`);
});

it('l_ecoute_et_les_sons_a_fabriquer_ne_la_comptent_pas', () => {
  const sans = lu(exempleDeCours());
  const avec = lu(avecMusique({ tirage: TIRAGE }));
  expect([...sonsParUnite(sans).keys()]).toContain(PROTO);
  expect([...sonsParUnite(avec).keys()].filter((id) => id.startsWith(PROTO))).toEqual([]);
  expect([...sonsParUnite(avec).keys()]).toContain(KONTRA);
  expect(sonsDuCours(sans).attendus.size - sonsDuCours(avec).attendus.size).toBe(2);
});

it('la_recherche_du_cours_dans_le_code_public_ne_lit_pas_le_tirage', () => {
  expect(textesDuCours(lu(avecMusique({ tirage: TIRAGE })))).toEqual(
    textesDuCours(lu(exempleDeCours())),
  );
});

it('l_instantane_de_reference_ecrit_le_tirage', () => {
  expect(calculerReference(lu(avecMusique({ tirage: TIRAGE }))).musiques).toEqual([
    { carte: PROTO, tirage: TIRAGE },
  ]);
});

it('la_liste_a_relire_ecrit_le_tirage_en_une_ligne', () => {
  const champs = (tirage: unknown) => {
    const cours = lu(avecMusique({ tirage }));
    for (const carte of cartesDe(cours)) carte.statut = 'à vérifier';
    return listeAVerifier(cours)
      .flatMap(({ elements }) => elements)
      .find(({ id }) => id === PROTO)
      ?.champs.slice(2, -1);
  };
  expect(champs(TIRAGE)).toEqual([
    { libelle: 'Gezogene Noten', valeur: 'sol : C – g, 60 s, 30 pro Minute' },
  ]);
  expect(
    champs({ ...TIRAGE, portee: 'fa', armure: '2b', de: 'F,,', a: 'C', secondes: 90, seuil: 12 }),
  ).toEqual([{ libelle: 'Gezogene Noten', valeur: 'fa, 2b : F,, – C, 90 s, 12 pro Minute' }]);
});
