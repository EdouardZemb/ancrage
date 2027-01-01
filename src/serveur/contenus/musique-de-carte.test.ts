import { expect, it } from 'vitest';
import {
  extraitDeLOption,
  indexerReponses,
  type UniteDeCarte,
  unitesDeCartes,
} from '../../domaine/cartes/unites.js';
import { analyserContenus } from '../../domaine/contenu/analyse.js';
import { exempleDeCours, modifier } from '../../domaine/contenu/exemple.fixture.js';
import { coursServiUtilisable, versCoursServi } from '../../domaine/cours/servi.js';
import { sonsDuCours, sonsParUnite } from '../../domaine/ecoute/sons.js';
import { hasardDeterministe } from '../../domaine/hasard.js';
import { optionsQcm } from '../../domaine/seances/quiz.js';
import { listeAVerifier } from './a-verifier.js';
import { textesDuCours } from './client.js';
import { calculerReference } from './reference.js';

/* Extraits inventés, écrits à la main, posés sur les cartes du cours d'essai. */

const CARTES = 'essai/cartes/02-vorsilben.yaml';
const PROTO = '4g84caqa';
const KONTRA = 'rzbyrqna';

const DO = { portee: 'sol', notes: 'C' };
const RE = { portee: 'sol', notes: 'D' };
const MI = { portee: 'sol', notes: 'E' };
const FA = { portee: 'sol', notes: 'F' };
const PIANO = { portee: 'piano', armure: '2b', mesure: '2/4', haut: 'd2 & B2', bas: '[B,,F,]2' };

/** L'exemple, dont la carte « proto- » porte cette clé `musique`, écrite telle quelle. */
function avecMusique(musique: unknown, fichiers = exempleDeCours()): Map<string, string> {
  return modifier(
    fichiers,
    CARTES,
    'verso: "erfunden, nur zur Übung"',
    `verso: "erfunden, nur zur Übung"\n    musique: ${JSON.stringify(musique)}`,
  );
}

/** Le même, dont la carte « kontra- » prend le recto de « proto- » et cette autre clé `musique`. */
function avecDeuxCartes(premiere: unknown, seconde: unknown): Map<string, string> {
  const ajout = seconde === undefined ? '' : `\n    musique: ${JSON.stringify(seconde)}`;
  return modifier(
    premiere === undefined ? exempleDeCours() : avecMusique(premiere),
    CARTES,
    'recto: "kontra-"\n    verso: "gegen"',
    `recto: "proto-"\n    verso: "gegen"${ajout}`,
  );
}

const refusDe = (fichiers: Map<string, string>): string[] =>
  analyserContenus(fichiers).erreurs.map(({ lieu, message }) =>
    `${lieu} ${message}`.replace('cartes[0].musique', 'M'),
  );
const refus = (musique: unknown) => refusDe(avecMusique(musique));

function lu(fichiers: Map<string, string>) {
  const { cours, erreurs } = analyserContenus(fichiers);
  expect(erreurs).toEqual([]);
  return cours[0];
}

const cartesDe = (cours: ReturnType<typeof lu>) =>
  cours.modules.flatMap((module) => (module.type === 'cartes' ? module.cartes : []));

it('une_carte_porte_ses_extraits_tels_qu_ils_sont_ecrits', () => {
  const musiqueDe = (musique: unknown) =>
    cartesDe(lu(avecMusique(musique))).find(({ id }) => id === PROTO)?.musique;
  const complete = {
    question: { ...PIANO, mode: 'les-deux' },
    reponse: DO,
    distracteurs: [RE, MI, FA],
  };
  expect(musiqueDe(complete)).toStrictEqual(complete);
  expect(musiqueDe({ question: DO })).toStrictEqual({ question: DO });
  expect(musiqueDe({ reponse: DO })).toStrictEqual({ reponse: DO });
  for (const mode of ['vue', 'oreille', 'les-deux']) {
    expect(refus({ question: { ...DO, mode } })).toEqual([]);
  }
  for (const portee of ['sol', 'sol-8', 'fa']) {
    expect(refus({ question: { portee, notes: 'C' } })).toEqual([]);
  }
  for (const carte of cartesDe(lu(exempleDeCours()))) expect(carte).not.toHaveProperty('musique');
});

it('une_cle_musique_sans_extrait_est_refusee', () => {
  expect(refus({})).toEqual(['M musique demande question, reponse ou tirage.']);
  expect(refus({ distracteurs: [RE] }).toSorted()).toEqual([
    'M musique demande question, reponse ou tirage.',
    'M.distracteurs distracteurs demande reponse.',
  ]);
});

it('un_extrait_mal_forme_est_refuse_par_le_format', () => {
  expect(refus({ question: { ...DO, tempo: 90 } })).toEqual([
    "M.question.tempo Clé inconnue : le format 1 ne l'admet pas ici.",
  ]);
  expect(refus({ reponse: { ...DO, mode: 'vue' } })).toEqual([
    "M.reponse.mode Clé inconnue : le format 1 ne l'admet pas ici.",
  ]);
  expect(refus({ question: DO, reponse: DO, distracteurs: [{ ...RE, mode: 'vue' }] })).toEqual([
    "M.distracteurs[0].mode Clé inconnue : le format 1 ne l'admet pas ici.",
  ]);
  expect(refus({ question: DO, paroles: 'la' })).toEqual([
    "M.paroles Clé inconnue : le format 1 ne l'admet pas ici.",
  ]);
  expect(refus({ question: { notes: 'C' } }).map((x) => x.split(' ')[0])).toEqual([
    'M.question.portee',
  ]);
  expect(refus({ question: { portee: 'ut', notes: 'C' } }).map((x) => x.split(' ')[0])).toEqual([
    'M.question.portee',
  ]);
  expect(refus({ question: { ...DO, mode: 'muet' } }).map((x) => x.split(' ')[0])).toEqual([
    'M.question.mode',
  ]);
  expect(refus({ question: { portee: 'sol', notes: 12 } }).map((x) => x.split(' ')[0])).toEqual([
    'M.question.notes',
  ]);
});

it('un_extrait_mal_ecrit_dit_sa_place_et_sa_raison', () => {
  expect(refus({ question: { portee: 'sol', notes: 'C D H' } })).toEqual([
    'M.question « notes », position 5 : caractère inattendu « H »',
  ]);
  expect(refus({ reponse: { portee: 'fa', mesure: '3/4', notes: 'C, D,' } })).toEqual([
    'M.reponse « notes », voix 1, mesure 1 : 2 noires au lieu de 3',
  ]);
  expect(
    refus({ question: DO, reponse: DO, distracteurs: [RE, { portee: 'piano', notes: 'C' }] }),
  ).toEqual([
    'M.distracteurs[1] une portée « piano » s’écrit dans « haut » et « bas », sans « notes »',
  ]);
  expect(refus({ question: { portee: 'sol', armure: '9#', notes: '(' } })).toEqual([
    'M.question armure inconnue « 9# »',
    'M.question « notes », position 1 : caractère inattendu « ( »',
  ]);
});

it('les_mauvais_extraits_sont_un_a_trois_tous_differents_et_faux', () => {
  const avec = (...distracteurs: unknown[]) =>
    refus({ question: PIANO, reponse: DO, distracteurs });
  expect(avec(RE)).toEqual([]);
  expect(avec(RE, MI, FA)).toEqual([]);
  expect(avec()).toEqual(['M.distracteurs Attendu de 1 à 3 extraits.']);
  expect(avec(RE, MI, FA, PIANO)).toEqual(['M.distracteurs Attendu de 1 à 3 extraits.']);
  expect(avec(RE, { portee: 'sol', notes: ' D ' })).toEqual(['M.distracteurs Extraits en double.']);
  // La même portée écrite autrement est la même portée.
  expect(avec({ portee: 'sol', notes: '[CE]/' }, { portee: 'sol', notes: '[EC]/2' })).toEqual([
    'M.distracteurs Extraits en double.',
  ]);
  expect(avec(RE, { portee: 'sol', notes: '  C' })).toEqual([
    'M.distracteurs Un mauvais extrait est celui de la réponse.',
  ]);
  // La question peut être un des mauvais extraits : elle ne se montre pas dans ce sens.
  expect(avec(PIANO)).toEqual([]);
});

it('une_carte_a_extrait_garde_son_explication_et_ses_questions', () => {
  const explication = { idee: [{ texte: 'Eine Linie höher als vorher.' }] };
  const questions = [
    { id: 'aa1111aa', niveau: 'expliquer', question: 'Warum?', points: ['eins', 'zwei'] },
  ];
  const fichiers = modifier(
    modifier(avecMusique({ question: DO }), 'ids.lock', 'j5by5stz\n', 'j5by5stz\naa1111aa\n'),
    CARTES,
    '    musique: ',
    `    explication: ${JSON.stringify(explication)}\n    questions: ${JSON.stringify(questions)}\n    musique: `,
  );
  expect(refusDe(fichiers)).toEqual([]);
});

it('une_carte_a_extrait_n_a_pas_de_points_a_cocher', () => {
  const definition = { indispensables: ['etwas ganz Neues', 'es steht vorne im Wort'] };
  const fichiers = modifier(
    avecMusique({ question: DO }),
    CARTES,
    '    musique: ',
    `    definition: ${JSON.stringify(definition)}\n    musique: `,
  );
  expect(refusDe(fichiers)).toEqual([
    'cartes[0].definition Une carte à extrait n’a pas de points.',
  ]);
});

it('deux_cartes_partagent_leur_recto_si_leurs_extraits_de_question_different', () => {
  const double = ['cartes[1].recto Recto en double : déjà en cartes[0].recto.'];
  expect(refusDe(avecDeuxCartes(undefined, undefined))).toEqual(double);
  expect(refusDe(avecDeuxCartes({ question: DO }, { question: RE }))).toEqual([]);
  expect(
    refusDe(avecDeuxCartes({ question: DO }, { question: { ...RE, mode: 'oreille' } })),
  ).toEqual([]);
  expect(refusDe(avecDeuxCartes({ question: DO }, { question: { ...DO, notes: ' C ' } }))).toEqual(
    double,
  );
  expect(refusDe(avecDeuxCartes({ question: DO }, { question: { ...DO, mode: 'vue' } }))).toEqual(
    double,
  );
  // Lire une note et la reconnaître à l'oreille sont deux questions.
  expect(
    refusDe(avecDeuxCartes({ question: DO }, { question: { ...DO, mode: 'oreille' } })),
  ).toEqual([]);
  // L'extrait de la réponse ne distingue pas deux questions.
  expect(refusDe(avecDeuxCartes({ reponse: DO }, { reponse: RE }))).toEqual(double);
  expect(refusDe(avecDeuxCartes({ question: DO }, undefined))).toEqual([]);
  expect(refusDe(avecDeuxCartes({ question: DO }, { reponse: DO }))).toEqual([]);
});

it('la_carte_servie_porte_ses_extraits_et_le_client_la_lit', () => {
  const complete = { question: { ...PIANO, mode: 'oreille' }, reponse: DO, distracteurs: [RE, MI] };
  const cours = lu(avecDeuxCartes(complete, { question: RE }));
  const servi = versCoursServi(cours);
  const servies = servi.modules.flatMap((module) =>
    module.type === 'cartes' ? module.cartes : [],
  );
  const [proto, kontra] = [PROTO, KONTRA].map((id) => servies.find((x) => x.id === id));
  expect(proto?.musique).toStrictEqual(complete);
  expect(kontra?.musique).toStrictEqual({ question: RE });
  // Une copie : ce qui part au client ne tient pas le cours en mémoire.
  const source = cartesDe(cours).find(({ id }) => id === PROTO)?.musique;
  expect(proto?.musique).not.toBe(source);
  expect(proto?.musique?.question).not.toBe(source?.question);
  expect(proto?.musique?.distracteurs?.[0]).not.toBe(source?.distracteurs?.[0]);
  expect(coursServiUtilisable(JSON.parse(JSON.stringify(servi)))).toBe(true);
  for (const carte of versCoursServi(lu(exempleDeCours())).modules.flatMap((module) =>
    module.type === 'cartes' ? module.cartes : [],
  )) {
    expect(carte).not.toHaveProperty('musique');
  }
});

const COMPLETE = { question: { ...PIANO, mode: 'oreille' }, reponse: DO, distracteurs: [RE, MI] };

function unitesDe(fichiers: Map<string, string>) {
  const cours = lu(fichiers);
  const modules = cours.modules.filter((module) => module.type === 'cartes');
  return unitesDeCartes(modules, cours.langueApprise).filter((x) => x.module === 'f9qmb1xs');
}

it('la_carte_a_extrait_se_demande_dans_le_sens_direct_avec_ses_extraits', () => {
  const unites = unitesDe(avecMusique({ question: DO, reponse: RE }));
  expect(unites.map((x) => x.id)).toEqual([PROTO, KONTRA, `${KONTRA}:inverse`]);
  expect(unites[0].musique).toStrictEqual({ question: DO, reponse: RE });
  expect(unites[1]).not.toHaveProperty('musique');
  expect(unites[2]).not.toHaveProperty('musique');
  for (const unite of unites) expect(unite).not.toHaveProperty('portees');
  // Sans la clé, la même carte a ses deux sens.
  expect(unitesDe(exempleDeCours()).map((x) => x.id)).toContain(`${PROTO}:inverse`);
  // Un extrait pour la seule réponse ne donne pas d'inverse non plus.
  expect(unitesDe(avecMusique({ reponse: DO })).map((x) => x.id)).not.toContain(`${PROTO}:inverse`);
});

it('avec_de_mauvais_extraits_la_carte_se_demande_aussi_du_texte_vers_les_portees', () => {
  const unites = unitesDe(avecMusique(COMPLETE));
  expect(unites.map((x) => x.id)).toEqual([PROTO, `${PROTO}:inverse`, KONTRA, `${KONTRA}:inverse`]);
  const [directe, inverse] = unites;
  expect(directe.musique).toStrictEqual(COMPLETE);
  expect(directe).not.toHaveProperty('portees');
  // Le verso entier se demande, et la réponse est la notation de l'extrait (MU1-D15).
  expect(inverse).toMatchObject({
    carte: PROTO,
    sens: 'inverse',
    question: 'erfunden, nur zur Übung',
    reponse: 'sol : C',
    distracteurs: ['sol : D', 'sol : E'],
    portees: [DO, RE, MI],
  });
  expect(inverse).not.toHaveProperty('musique');
  expect(inverse).not.toHaveProperty('reponses');
  // Chaque option retrouve sa portée par sa notation ; un autre texte n'en a pas.
  expect(extraitDeLOption(inverse, 'sol : D')).toStrictEqual(RE);
  expect(extraitDeLOption(inverse, 'sol : C')).toStrictEqual(DO);
  expect(extraitDeLOption(inverse, 'sol : F')).toBeUndefined();
  expect(extraitDeLOption(directe, 'sol : C')).toBeUndefined();
});

it('l_inverse_a_portees_nait_meme_quand_le_recto_est_une_question', () => {
  // Les règles qui retirent une inverse (un recto en question, un recto à tiret) ne la touchent pas (MU1-D9).
  const question = modifier(
    avecMusique(COMPLETE),
    CARTES,
    'recto: "proto-"',
    'recto: "Welcher Ton – welcher Name?"',
  );
  expect(unitesDe(question).map((x) => x.id)).toContain(`${PROTO}:inverse`);
});

it('l_inverse_a_portees_ne_prete_pas_sa_notation_aux_reponses_tapees', () => {
  const unites = unitesDe(avecMusique(COMPLETE));
  const index = indexerReponses(unites);
  // Sa question n'est la clé d'aucune réponse acceptée : l'index n'a que l'autre carte.
  expect(index.size).toBe(indexerReponses(unites.filter((x) => x.portees === undefined)).size);
  expect(index.size).toBe(1);
});

it('au_quiz_l_inverse_a_portees_n_a_pour_options_que_ses_extraits', () => {
  const unites = unitesDe(avecMusique({ ...COMPLETE, distracteurs: [RE] }));
  const inverse = unites.find((x) => x.id === `${PROTO}:inverse`) as UniteDeCarte;
  const index = indexerReponses(unites);
  for (let graine = 1; graine <= 5; graine++) {
    const options = optionsQcm(inverse, unites, index, hasardDeterministe(graine));
    // Deux options seulement : aucune carte voisine ne complète des portées par un texte.
    expect(options.toSorted()).toEqual(['sol : C', 'sol : D']);
  }
  // Et sa notation ne sert de mauvaise réponse à aucune autre carte.
  const autre = unites.find((x) => x.id === `${KONTRA}:inverse`) as UniteDeCarte;
  for (let graine = 1; graine <= 5; graine++) {
    expect(optionsQcm(autre, unites, index, hasardDeterministe(graine))).not.toContain('sol : C');
  }
});

it('une_cle_que_le_client_ne_sait_pas_lire_laisse_la_carte_en_texte', () => {
  const [module] = versCoursServi(lu(avecMusique(COMPLETE))).modules.filter(
    (x) => x.type === 'cartes' && x.id === 'f9qmb1xs',
  );
  if (module.type !== 'cartes') throw new Error('module attendu');
  const carte = module.cartes[0];
  (carte.musique as { question: { portee: string } }).question.portee = 'ut';
  const unites = unitesDeCartes([module], undefined);
  expect(unites[0]).not.toHaveProperty('musique');
  expect(unites.map((x) => x.id)).toContain(`${PROTO}:inverse`);
});

it('l_ecoute_mains_libres_ne_demande_aucun_son_de_voix_pour_elle', () => {
  const sans = lu(exempleDeCours());
  const avec = lu(avecMusique({ question: DO }));
  expect([...sonsParUnite(sans).keys()]).toContain(PROTO);
  expect([...sonsParUnite(avec).keys()]).not.toContain(PROTO);
  expect([...sonsParUnite(avec).keys()]).toContain(KONTRA);
  const textes = (cours: typeof sans) =>
    [...sonsDuCours(cours).attendus.values()].map((x) => x.texte);
  expect(textes(sans).length - textes(avec).length).toBe(2);
  // L'inverse à portées ne se dit pas non plus : sa réponse est une notation.
  const portees = lu(avecMusique(COMPLETE));
  expect([...sonsParUnite(portees).keys()].filter((id) => id.startsWith(PROTO))).toEqual([]);
  expect(textes(portees)).toHaveLength(textes(avec).length);
  expect(textes(portees)).not.toContain('sol : C');
});

it('la_notation_n_est_pas_un_texte_du_cours_mais_le_recto_le_reste', () => {
  const longue = { portee: 'sol', mesure: '4/4', notes: 'C D E F | G A B c' };
  const textes = textesDuCours(lu(avecMusique({ question: longue, reponse: PIANO })));
  expect(textes).toContain('erfunden, nur zur Übung');
  for (const texte of textes) {
    expect(texte).not.toContain('C D E F');
    expect(texte).not.toContain('[B,,F,]2');
  }
  expect(textes).toEqual(textesDuCours(lu(exempleDeCours())));
});

it('l_instantane_porte_les_extraits_des_cartes_qui_en_ont', () => {
  const reference = calculerReference(lu(avecDeuxCartes(COMPLETE, { question: RE })));
  expect(reference.musiques).toStrictEqual([
    { carte: PROTO, ...COMPLETE },
    { carte: KONTRA, question: RE },
  ]);
  expect(calculerReference(lu(exempleDeCours()))).not.toHaveProperty('musiques');
});

it('la_liste_a_relire_ecrit_la_notation_sous_le_recto_et_le_verso', () => {
  const champs = (musique: unknown) => {
    const cours = lu(avecMusique(musique));
    for (const carte of cartesDe(cours)) carte.statut = 'à vérifier';
    return listeAVerifier(cours)
      .flatMap(({ elements }) => elements)
      .find(({ id }) => id === PROTO)
      ?.champs.slice(2, -1);
  };
  expect(champs(COMPLETE)).toEqual([
    { libelle: 'Noten zur Frage', valeur: 'piano, 2b, 2/4, oreille : d2 & B2 / [B,,F,]2' },
    { libelle: 'Noten zur Antwort', valeur: 'sol : C' },
    { libelle: 'Falsche Noten', valeur: ['sol : D', 'sol : E'] },
  ]);
  expect(champs({ question: DO })).toEqual([{ libelle: 'Noten zur Frage', valeur: 'sol : C' }]);
  expect(champs({ reponse: DO })).toEqual([{ libelle: 'Noten zur Antwort', valeur: 'sol : C' }]);
});
