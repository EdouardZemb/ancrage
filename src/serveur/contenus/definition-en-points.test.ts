import { expect, it } from 'vitest';
import { analyserContenus } from '../../domaine/contenu/analyse.js';
import { exempleDeCours, modifier } from '../../domaine/contenu/exemple.fixture.js';
import { preparerCours } from '../../domaine/cours/prepare.js';
import {
  type CoursServi,
  coursServiUtilisable,
  versCoursServi,
} from '../../domaine/cours/servi.js';
import {
  type ElementSignalable,
  elementsSignalables,
  reponseSignalee,
} from '../../domaine/signalements.js';
import { listeAVerifier } from './a-verifier.js';
import { textesDuCours } from './client.js';
import { calculerReference } from './reference.js';

const CARTES = 'essai/cartes/02-vorsilben.yaml';
const PROTO = '4g84caqa';

const ECRITE = {
  indispensables: ['etwas ganz Neues', 'es steht vorne im Wort'],
  en_plus: ['es gibt noch kein Vorbild'],
  a_ne_pas_dire: [
    { texte: 'etwas sehr Altes', pourquoi: 'Alt ist eine andere Vorsilbe.' },
    { texte: 'etwas Grosses und Rundes' },
  ],
};
const RESOLUE = {
  indispensables: ECRITE.indispensables,
  enPlus: ECRITE.en_plus,
  aNePasDire: ECRITE.a_ne_pas_dire,
};
const SEULE = { indispensables: ECRITE.indispensables };

/** L'exemple, dont la carte « proto- » porte cette définition, écrite telle quelle. */
function avecDefinition(definition: unknown): Map<string, string> {
  return modifier(
    exempleDeCours(),
    CARTES,
    'verso: "erfunden, nur zur Übung"',
    `verso: "erfunden, nur zur Übung"\n    definition: ${JSON.stringify(definition)}`,
  );
}

const refusDe = (fichiers: Map<string, string>): string[] =>
  analyserContenus(fichiers).erreurs.map(({ lieu, message }) =>
    `${lieu} ${message}`.replace('cartes[0].definition', 'D'),
  );
const refus = (definition: unknown) => refusDe(avecDefinition(definition));

function lu(definition: unknown) {
  const { cours, erreurs } = analyserContenus(avecDefinition(definition));
  expect(erreurs).toEqual([]);
  return cours[0];
}

const cartesDe = (cours: ReturnType<typeof lu>) =>
  cours.modules.flatMap((module) => (module.type === 'cartes' ? module.cartes : []));

const sansLaCle = () => analyserContenus(exempleDeCours()).cours[0];

it('une_carte_porte_sa_definition_en_points', () => {
  const definitionDe = (definition: unknown) =>
    cartesDe(lu(definition)).find(({ id }) => id === PROTO)?.definition;
  expect(definitionDe(ECRITE)).toEqual(RESOLUE);
  expect(definitionDe(SEULE)).toStrictEqual(SEULE);
  for (const carte of cartesDe(sansLaCle())) expect(carte).not.toHaveProperty('definition');
});

it('le_nombre_de_points_de_chaque_sorte_est_borne', () => {
  const points = (n: number) => Array.from({ length: n }, (_, i) => `Punkt ${i}`);
  const faux = (n: number) => points(n).map((texte) => ({ texte: `falsch ${texte}` }));
  const plus = (n: number) => points(n).map((texte) => `mehr ${texte}`);
  expect(refus({})).toEqual(['D.indispensables Champ obligatoire absent.']);
  for (const n of [2, 4]) expect(refus({ indispensables: points(n) })).toEqual([]);
  for (const n of [0, 1, 5]) {
    expect(refus({ indispensables: points(n) })).toEqual([
      'D.indispensables Attendu de 2 à 4 points.',
    ]);
  }
  for (const n of [1, 3]) {
    expect(refus({ ...SEULE, en_plus: plus(n), a_ne_pas_dire: faux(n) })).toEqual([]);
  }
  for (const n of [0, 4]) {
    expect(refus({ ...SEULE, en_plus: plus(n), a_ne_pas_dire: faux(n) }).toSorted()).toEqual([
      'D.a_ne_pas_dire Attendu de 1 à 3 points.',
      'D.en_plus Attendu de 1 à 3 points.',
    ]);
  }
});

it('un_point_mal_forme_est_refuse', () => {
  expect(refus({ ...SEULE, en_plus: [' Bord'] })).toEqual([
    'D.en_plus[0] Le texte commence ou finit par un espace.',
  ]);
  expect(refus({ ...SEULE, a_ne_pas_dire: [{ texte: 'falsch', warum: 'x' }] })).toEqual([
    "D.a_ne_pas_dire[0].warum Clé inconnue : le format 1 ne l'admet pas ici.",
  ]);
  expect(refus({ ...SEULE, a_ne_pas_dire: [{ texte: 'falsch', pourquoi: '' }] })).toEqual([
    'D.a_ne_pas_dire[0].pourquoi Le texte est vide.',
  ]);
});

it('un_texte_ne_se_repete_pas_dans_la_carte', () => {
  const doublon = ['D Points en double.'];
  expect(refus({ indispensables: ['etwas Neues', 'Etwas neues.'] })).toEqual(doublon);
  // D'une sorte à l'autre aussi.
  expect(refus({ ...SEULE, en_plus: [SEULE.indispensables[0]] })).toEqual(doublon);
  expect(refus({ ...SEULE, a_ne_pas_dire: [{ texte: SEULE.indispensables[1] }] })).toEqual(doublon);
  // Une virgule, un accent font un autre texte.
  expect(refus({ indispensables: ['schon neu', 'schön neu', 'schon, neu'] })).toEqual([]);
  const repete = ['D Un point répète un autre texte de sa carte.'];
  expect(refus({ ...SEULE, en_plus: ['Erfunden, nur zur Übung.'] })).toEqual(repete);
  expect(refus({ ...SEULE, en_plus: ['proto-'] })).toEqual(repete);
  expect(
    refus({
      ...SEULE,
      en_plus: ['zu alt'],
      a_ne_pas_dire: [{ texte: 'alt', pourquoi: 'Zu alt!' }],
    }),
  ).toEqual(repete);
  // Un point d'une question de la même carte.
  const fichiers = avecDefinition(SEULE);
  const question = { id: 'aa1111aa', niveau: 'expliquer', question: 'Warum?' };
  const avecPoints = (...points: string[]) =>
    refusDe(
      modifier(
        modifier(new Map(fichiers), 'ids.lock', 'j5by5stz\n', 'j5by5stz\naa1111aa\n'),
        CARTES,
        '    definition: ',
        `    questions: ${JSON.stringify([{ ...question, points }])}\n    definition: `,
      ),
    );
  expect(avecPoints('eins', 'zwei')).toEqual([]);
  expect(avecPoints('eins', 'Etwas ganz Neues')).toEqual(repete);
});

it('un_point_juste_n_est_pas_un_mauvais_choix_du_quiz', () => {
  const avecChoix = (cote: string, texte: string) =>
    refusDe(
      modifier(
        avecDefinition(ECRITE),
        CARTES,
        '    definition: ',
        `    distracteurs: ${JSON.stringify({ [cote]: ['ganz falsch', texte] })}\n    definition: `,
      ),
    ).filter((texte) => texte.startsWith('D '));
  const refuse = ['D Un point juste est un mauvais choix de sa carte.'];
  expect(avecChoix('verso', 'Etwas ganz Neues.')).toEqual(refuse);
  expect(avecChoix('verso', 'es gibt noch kein Vorbild')).toEqual(refuse);
  // À ne pas dire, c'est la même confusion ; et l'autre sens choisit parmi des termes.
  expect(avecChoix('verso', 'etwas sehr Altes')).toEqual([]);
  expect(avecChoix('recto', 'etwas ganz Neues')).toEqual([]);
});

it('un_cours_de_langue_la_refuse', () => {
  const fichiers = avecDefinition(SEULE);
  modifier(fichiers, 'essai/cours.yaml', 'langue: "de"', 'langue: "de"\nlangue_apprise: "fr"');
  expect(refusDe(fichiers).filter((texte) => texte.startsWith('D '))).toEqual([
    "D Dans un cours de langue, le verso est une traduction : il n'a pas de points.",
  ]);
});

it('ses_textes_sont_des_textes_du_cours', () => {
  const textes = textesDuCours(lu(ECRITE));
  for (const texte of [
    ...ECRITE.indispensables,
    ...ECRITE.en_plus,
    ...ECRITE.a_ne_pas_dire.flatMap(({ texte, pourquoi }) => [texte, pourquoi ?? texte]),
  ]) {
    expect(textes).toContain(texte);
  }
});

it('le_signalement_de_la_carte_montre_ses_points', () => {
  const avec = elementsSignalables(lu(ECRITE).modules).get(PROTO) as ElementSignalable;
  // La réponse reste la phrase : c'est elle que l'autre sens demande, et que montre l'utilisation.
  expect(avec.reponse).toBe('erfunden, nur zur Übung');
  expect(reponseSignalee(avec)).toBe(
    'erfunden, nur zur Übung · etwas ganz Neues · es steht vorne im Wort · ' +
      'es gibt noch kein Vorbild · à ne pas dire : etwas sehr Altes (Alt ist eine andere Vorsilbe.) · ' +
      'à ne pas dire : etwas Grosses und Rundes',
  );
  const sans = elementsSignalables(sansLaCle().modules).get(PROTO) as ElementSignalable;
  expect(sans).not.toHaveProperty('points');
  expect(reponseSignalee(sans)).toBe('erfunden, nur zur Übung');
  expect(reponseSignalee({ fichier: 'x', texte: 'y' })).toBeNull();
});

it('la_liste_a_relire_la_donne_par_sorte', () => {
  const champs = (definition: unknown) => {
    const cours = lu(definition);
    for (const carte of cartesDe(cours)) carte.statut = 'à vérifier';
    return listeAVerifier(cours)
      .flatMap(({ elements }) => elements)
      .find(({ id }) => id === PROTO)
      ?.champs.slice(2);
  };
  expect(champs(ECRITE)?.slice(0, 3)).toEqual([
    { libelle: 'Muss dabei sein', valeur: ECRITE.indispensables },
    { libelle: 'Gut, wenn dabei', valeur: ECRITE.en_plus },
    {
      libelle: 'Gehört nicht dazu',
      valeur: ['etwas sehr Altes – Alt ist eine andere Vorsilbe.', 'etwas Grosses und Rundes'],
    },
  ]);
  expect(champs(SEULE)?.map(({ libelle }) => libelle)).not.toContain('Gut, wenn dabei');
});

it('l_instantane_la_porte_et_reste_celui_d_avant_sans_elle', () => {
  expect(calculerReference(lu(ECRITE)).definitions).toEqual([{ carte: PROTO, ...RESOLUE }]);
  expect(calculerReference(sansLaCle())).not.toHaveProperty('definitions');
});

it('le_cours_servi_la_porte_et_le_sens_direct_seul_la_recoit', () => {
  for (const [ecrite, resolue] of [
    [ECRITE, RESOLUE],
    [SEULE, SEULE],
  ]) {
    const recu = JSON.parse(JSON.stringify(versCoursServi(lu(ecrite)))) as CoursServi;
    expect(coursServiUtilisable(recu)).toBe(true);
    const deLaCarte = preparerCours(recu).unites.filter(({ carte }) => carte === PROTO);
    expect(deLaCarte.map(({ sens }) => sens)).toEqual(['direct', 'inverse']);
    expect(deLaCarte[0]?.definition).toEqual(resolue);
    expect(deLaCarte[1]).not.toHaveProperty('definition');
  }
});

it('illisible_en_un_endroit_elle_est_ignoree_tout_entiere', () => {
  const recu = JSON.parse(JSON.stringify(versCoursServi(lu(SEULE)))) as CoursServi;
  const carte = recu.modules
    .flatMap((module) => (module.type === 'cartes' ? module.cartes : []))
    .find(({ id }) => id === PROTO) as unknown as Record<string, unknown>;
  const lire = (definition: unknown) => {
    carte.definition = definition;
    expect(coursServiUtilisable(recu)).toBe(true);
    const unite = preparerCours(recu).unites.find(({ id }) => id === PROTO);
    expect(unite).toBeDefined();
    return unite;
  };
  for (const illisible of [
    null,
    42,
    {},
    { indispensables: [] },
    { indispensables: ['a', 3] },
    { ...SEULE, enPlus: [null] },
    { ...SEULE, aNePasDire: [{ pourquoi: 'x' }] },
  ]) {
    expect(lire(illisible)).not.toHaveProperty('definition');
  }
  // Une clé qu'une version suivante ajouterait n'empêche rien.
  expect(lire({ ...SEULE, couleur: 'bleu' })?.definition).toEqual(SEULE);
});
