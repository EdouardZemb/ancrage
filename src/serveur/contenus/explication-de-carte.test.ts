import { expect, it } from 'vitest';
import { analyserContenus } from '../../domaine/contenu/analyse.js';
import { exempleDeCours, modifier } from '../../domaine/contenu/exemple.fixture.js';
import { preparerCours } from '../../domaine/cours/prepare.js';
import {
  type CoursServi,
  coursServiUtilisable,
  versCoursServi,
} from '../../domaine/cours/servi.js';
import { listeAVerifier } from './a-verifier.js';
import { textesDuCours } from './client.js';
import { calculerReference } from './reference.js';

const CARTES = 'essai/cartes/02-vorsilben.yaml';
const PROTO = '4g84caqa';
const KONTRA = 'rzbyrqna';
const SVG = 'essai/cartes/muster.svg';
const svg = (interieur: string, viewbox = '0 0 40 20') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewbox}">\n${interieur}\n</svg>\n`;

const IDEE = [{ texte: 'Ein Muster kommt zuerst, alles andere folgt ihm.' }];
const FORMULE = [
  {
    titre: 'Wie viele Muster?',
    texte: 'Man teilt die Bögen auf die Muster auf.',
    formule: 'm = b ÷ 2',
    symboles: [
      { signe: 'm', nom: 'Anzahl der Muster' },
      { signe: 'b', nom: 'Anzahl der Bögen' },
    ],
    calcul: ['m = 8 ÷ 2', 'm = 4 Muster aus acht Bögen'],
    tableau: {
      colonnes: ['Bögen im Stapel', 'Muster daraus'],
      lignes: [
        ['8', '4'],
        ['10', '5'],
      ],
    },
    dessin: 'muster.svg',
  },
];
const THEORIE = [{ texte: 'Ohne ein erstes Muster gibt es kein zweites.' }];
const ENTIERE = { idee: IDEE, formule: FORMULE, theorie: THEORIE, retenir: [KONTRA] };

/** L'exemple, dont la carte « proto- » porte cette explication, écrite telle quelle. */
function avecExplication(explication: unknown, dessins: Record<string, string> = {}) {
  const fichiers = exempleDeCours();
  modifier(
    fichiers,
    CARTES,
    'verso: "erfunden, nur zur Übung"',
    `verso: "erfunden, nur zur Übung"\n    explication: ${JSON.stringify(explication)}`,
  );
  for (const [chemin, texte] of Object.entries(dessins)) fichiers.set(chemin, texte);
  return fichiers;
}

const DESSINS = { [SVG]: svg('<rect id="a"/>') };

const refus = (explication: unknown, dessins?: Record<string, string>): string[] =>
  analyserContenus(avecExplication(explication, dessins)).erreurs.map(
    ({ fichier, lieu, message }) =>
      `${fichier === CARTES ? '' : `${fichier} `}${lieu} ${message}`.replace(
        'cartes[0].explication',
        'E',
      ),
  );

function lu(explication: unknown = ENTIERE, dessins: Record<string, string> = DESSINS) {
  const { cours, erreurs } = analyserContenus(avecExplication(explication, dessins));
  expect(erreurs).toEqual([]);
  return cours[0];
}

const { dessin: _dessin, ...SANS_DESSIN } = FORMULE[0];
const RESOLUE = {
  ...ENTIERE,
  formule: [{ ...SANS_DESSIN, dessin: { viewbox: '0 0 40 20', dessin: '<rect id="a"/>' } }],
};

it('une_carte_porte_son_explication_dessin_joint', () => {
  const cartes = lu().modules.flatMap((m) => (m.type === 'cartes' ? m.cartes : []));
  expect(cartes.find(({ id }) => id === PROTO)?.explication).toEqual(RESOLUE);
  expect(cartes.find(({ id }) => id === KONTRA)).not.toHaveProperty('explication');
});

it('l_idee_suffit_et_elle_est_obligatoire', () => {
  expect(refus({ idee: IDEE })).toEqual([]);
  expect(refus({ theorie: THEORIE })).toEqual(['E.idee Champ obligatoire absent.']);
  expect(refus({ idee: [] })).toEqual(['E.idee La liste est vide.']);
  expect(refus({ idee: IDEE, pratique: IDEE })).toEqual([
    "E.pratique Clé inconnue : le format 1 ne l'admet pas ici.",
  ]);
});

it('les_etages_sortent_dans_l_ordre_quel_que_soit_celui_du_fichier', () => {
  const cours = lu({ theorie: THEORIE, idee: IDEE }, {});
  const [reference] = calculerReference(cours).explications ?? [];
  expect(Object.keys(reference)).toEqual(['carte', 'idee', 'theorie']);
});

it('une_etape_mal_formee_est_refusee', () => {
  const etape = (cles: object) => ({ idee: [{ texte: 'Kurz.', ...cles }] });
  expect(refus({ idee: [{ titre: 'Nur ein Titel' }] })).toEqual([
    'E.idee[0].texte Champ obligatoire absent.',
  ]);
  expect(refus(etape({ symboles: [{ signe: 'a', nom: 'Anzahl' }] }))).toEqual([
    'E.idee[0].symboles symboles demande formule.',
  ]);
  expect(refus(etape({ calcul: [] }))).toEqual(['E.idee[0].calcul La liste est vide.']);
  expect(refus(etape({ dessin: 'muster.svg' }), DESSINS)[0]).toMatch(
    /^E\.idee\[0\]\.dessin Un dessin demande un titre/,
  );
});

it('une_formule_dont_un_signe_n_a_pas_de_nom_est_refusee_a_son_lieu', () => {
  const formule = [
    { texte: 'Rechne.', formule: 'm = b ÷ 2', symboles: [{ signe: 'm', nom: 'M' }] },
  ];
  expect(refus({ idee: IDEE, formule })).toEqual([
    "E.formule[0].formule Le caractère 5 de la formule n'a pas de nom dans symboles.",
  ]);
  expect(refus({ idee: IDEE, formule: [{ texte: 'Rechne.', formule: 'm' }] })).toHaveLength(1);
  expect(refus({ idee: IDEE, formule: [{ texte: 'Rechne.', formule: '1 + 1 = 2' }] })).toEqual([]);
});

it('un_tableau_a_deux_a_cinq_colonnes_et_des_lignes_completes', () => {
  const tableau = (colonnes: number, lignes: number[]) => ({
    idee: [
      {
        texte: 'Schau.',
        tableau: {
          colonnes: Array.from({ length: colonnes }, () => 'x'),
          lignes: lignes.map((cases) => Array.from({ length: cases }, () => '1')),
        },
      },
    ],
  });
  expect(refus(tableau(2, [2]))).toEqual([]);
  expect(
    refus(
      tableau(
        5,
        Array.from({ length: 10 }, () => 5),
      ),
    ),
  ).toEqual([]);
  const T = 'E.idee[0].tableau';
  expect(refus(tableau(1, [1]))).toEqual([`${T}.colonnes Attendu de 2 à 5 colonnes.`]);
  expect(refus(tableau(6, [6]))).toEqual([`${T}.colonnes Attendu de 2 à 5 colonnes.`]);
  expect(refus(tableau(2, []))).toEqual([`${T}.lignes Attendu de 1 à 10 lignes.`]);
  expect(
    refus(
      tableau(
        2,
        Array.from({ length: 11 }, () => 2),
      ),
    ),
  ).toEqual([`${T}.lignes Attendu de 1 à 10 lignes.`]);
  expect(refus(tableau(3, [3, 2]))).toEqual([`${T}.lignes[1] Attendu 3 cases, une par colonne.`]);
});

it('un_dessin_suit_les_regles_d_un_schema', () => {
  expect(refus(ENTIERE)[0]).toBe(`E.formule[0].dessin Dessin introuvable : ${SVG}.`);
  expect(refus(ENTIERE, { [SVG]: '<svg/>' })[0]).toMatch(/cadre du format 1/);
  expect(refus(ENTIERE, { [SVG]: svg('<script/>') })[0]).toMatch(/« script » interdit/);
  expect(refus(ENTIERE, { [SVG]: svg('<rect/>', '0 0 40') })[0]).toMatch(/viewBox/);
});

it('deux_dessins_d_une_explication_ne_partagent_aucun_id', () => {
  const autre = 'essai/cartes/zwei.svg';
  const deux = {
    idee: [
      { texte: 'Eins.', titre: 'Eins', dessin: 'muster.svg' },
      { texte: 'Zwei.', titre: 'Zwei', dessin: 'zwei.svg' },
    ],
  };
  expect(refus(deux, { ...DESSINS, [autre]: svg('<rect id="b"/>') })).toEqual([]);
  expect(refus(deux, { ...DESSINS, [autre]: svg("<g><rect id='a'/></g>") })).toEqual([
    "E.idee[1].dessin Un id de ce dessin est aussi celui d'un autre dessin de la même explication.",
  ]);
});

it('retenir_nomme_d_autres_cartes_une_fois', () => {
  const retenir = (ids: string[]) => refus({ idee: IDEE, retenir: ids });
  expect(retenir([])).toEqual(['E.retenir La liste est vide.']);
  expect(retenir([PROTO, 'dd4444dd', KONTRA, KONTRA])).toEqual([
    "E.retenir[0] L'explication d'une carte ne la retient pas elle-même.",
    'E.retenir[1] Ce terme ne désigne aucune carte de ce cours.',
    'E.retenir[3] Carte retenue deux fois.',
  ]);
});

it('retenir_ne_ferme_aucun_cycle', () => {
  const fichiers = avecExplication({ idee: IDEE, retenir: [KONTRA] });
  modifier(fichiers, CARTES, 'verso: "gegen"', `verso: "gegen"\n    emploie: ["${PROTO}"]`);
  expect(analyserContenus(fichiers).erreurs).toEqual([]);
});

it('ses_textes_sont_des_textes_du_cours', () => {
  const textes = textesDuCours(lu());
  for (const texte of [
    IDEE[0].texte,
    FORMULE[0].titre,
    FORMULE[0].texte,
    'Anzahl der Muster',
    'm = 4 Muster aus acht Bögen',
    'Bögen im Stapel',
    THEORIE[0].texte,
  ]) {
    expect(textes).toContain(texte);
  }
});

it('sa_formule_et_les_cases_de_son_tableau_en_sont_aussi', () => {
  const formule = [
    {
      texte: 'Rechne.',
      formule: 'Muster = Bogen ÷ 2',
      symboles: [
        { signe: 'Muster', nom: 'M' },
        { signe: 'Bogen', nom: 'B' },
      ],
      tableau: { colonnes: ['a', 'b'], lignes: [['acht grosse Bögen', 'vier']] },
    },
  ];
  const textes = textesDuCours(lu({ idee: IDEE, formule }, {}));
  expect(textes).toContain('Muster = Bogen ÷ 2');
  expect(textes).toContain('acht grosse Bögen');
});

it('les_mots_d_un_dessin_sont_des_textes_du_cours', () => {
  const dessin = '<text x="1" y="1">Der Stapel wird kleiner</text>\n<rect/>';
  expect(textesDuCours(lu(ENTIERE, { [SVG]: svg(dessin) }))).toContain('Der Stapel wird kleiner');
  expect(refus(ENTIERE, { [SVG]: svg('<text>Offen') })[0]).toMatch(/Balise non fermée/);
});

it('la_liste_a_relire_la_donne_etage_par_etage', () => {
  const cours = lu();
  for (const module of cours.modules) {
    if (module.type === 'cartes') for (const carte of module.cartes) carte.statut = 'à vérifier';
  }
  const champs = listeAVerifier(cours)
    .flatMap(({ elements }) => elements)
    .find(({ id }) => id === PROTO)?.champs;
  expect(champs?.slice(-4)).toEqual([
    { libelle: 'So funktioniert es: die Idee', valeur: [IDEE[0].texte] },
    {
      libelle: 'So funktioniert es: die Formel',
      valeur: [
        FORMULE[0].titre,
        FORMULE[0].texte,
        'm = b ÷ 2',
        '– m: Anzahl der Muster',
        '– b: Anzahl der Bögen',
        ...FORMULE[0].calcul,
        'Bögen im Stapel | Muster daraus',
        '8 | 4',
        '10 | 5',
        'Zeichnung: siehe App',
      ],
    },
    { libelle: 'So funktioniert es: die Theorie', valeur: [THEORIE[0].texte] },
    { libelle: 'Zu behalten', valeur: ['kontra-'] },
  ]);
});

it('l_instantane_la_porte_et_reste_celui_d_avant_sans_elle', () => {
  expect(calculerReference(lu()).explications).toEqual([{ carte: PROTO, ...RESOLUE }]);
  const { cours } = analyserContenus(exempleDeCours());
  expect(calculerReference(cours[0])).not.toHaveProperty('explications');
});

const servi = (): CoursServi => JSON.parse(JSON.stringify(versCoursServi(lu())));

/** La carte servie, telle qu'un autre serveur aurait pu l'écrire. */
const carteDe = (recu: CoursServi) =>
  recu.modules
    .flatMap((module) => (module.type === 'cartes' ? module.cartes : []))
    .find(({ id }) => id === PROTO) as unknown as Record<string, unknown>;

const explicationLue = (recu: CoursServi) =>
  preparerCours(recu).unites.find(({ id }) => id === PROTO)?.explication;

it('le_cours_servi_la_porte_sur_les_deux_sens', () => {
  const recu = servi();
  expect(coursServiUtilisable(recu)).toBe(true);
  const unites = preparerCours(recu).unites.filter(({ carte }) => carte === PROTO);
  expect(unites.map(({ sens }) => sens)).toEqual(['direct', 'inverse']);
  for (const { explication } of unites) expect(explication).toEqual(RESOLUE);
});

it('une_part_illisible_est_ignoree_et_la_carte_reste', () => {
  const recu = servi();
  const carte = carteDe(recu);
  for (const illisible of [null, 42, [], {}, { idee: [] }, { idee: [{ titre: 'x' }] }]) {
    carte.explication = illisible;
    expect(coursServiUtilisable(recu)).toBe(true);
    expect(preparerCours(recu).unites.find(({ id }) => id === PROTO)).toBeDefined();
    expect(explicationLue(recu)).toBeUndefined();
  }
  carte.explication = {
    idee: [null, { texte: 'Gut', calcul: 3, neu: 1 }],
    formule: [{}],
    pratique: IDEE,
    retenir: 'x',
  };
  expect(explicationLue(recu)).toEqual({ idee: [{ texte: 'Gut' }] });
});
