import { expect, it } from 'vitest';
import { analyserContenus } from './analyse.js';
import { exempleDeCours, modifier } from './exemple.fixture.js';

/* Les paliers et les objectifs d'un planning (M26-D1 à M26-D5). Données inventées. */

const COURS = 'essai/cours.yaml';
const OBJECTIF = 'd4k7m2qa';
const UN = 'e5n8p3rb';
const DEUX = 'g6q9r4sc';
const PLANNING = `planning:
  decalage: true
  paliers:
    - id: "${UN}"
      titre: "Die Backstube"
      but: "Ein Rezept lesen"
      examen:
        semaine: 2
        taille: 20
        barre: 0.6
    - id: "${DEUX}"
      titre: "Die Konditorei"
      but: "Eine Torte backen"
  etapes:
    - titre: "Woche 1"
      semaine: 1
      palier: "${UN}"
      objectifs:
        - id: "${OBJECTIF}"
          texte: "Ich kann ein Rezept lesen."
      modules: ["epas79zz"]
    - titre: "Woche 3"
      semaine: 3
      palier: "${DEUX}"
      modules: ["f9qmb1xs"]
`;
const BUT_DEUX = '      but: "Eine Torte backen"\n';

/** Donne au second palier un examen de cette semaine. */
const examenDeux = (semaine: number): [string, string] => [
  BUT_DEUX,
  `${BUT_DEUX}      examen: { semaine: ${semaine}, taille: 20, barre: 0.6 }\n`,
];

/** Le cours d'essai avec ces paliers, `remplacements` faits dans leur bloc. */
function avecPaliers(...remplacements: [string, string][]): Map<string, string> {
  let bloc = PLANNING;
  for (const [avant, apres] of remplacements) {
    if (!bloc.includes(avant)) throw new Error(`Absent du planning : ${avant}`);
    bloc = bloc.replace(avant, apres);
  }
  const fichiers = modifier(exempleDeCours(), COURS, 'modules:\n', `${bloc}modules:\n`);
  return modifier(fichiers, 'ids.lock', 'j5by5stz\n', `j5by5stz\n${OBJECTIF}\n${UN}\n${DEUX}\n`);
}

const messages = (fichiers: Map<string, string>): string =>
  analyserContenus(fichiers)
    .erreurs.map(({ message }) => message)
    .join('\n');

it('paliers_acceptes_et_recopies_avec_leurs_objectifs', () => {
  const { cours, erreurs } = analyserContenus(avecPaliers());
  expect(erreurs).toEqual([]);
  expect(cours[0].planning).toStrictEqual({
    etapes: [
      {
        titre: 'Woche 1',
        semaine: 1,
        genre: 'cours',
        modules: ['epas79zz'],
        objectifs: [{ id: OBJECTIF, texte: 'Ich kann ein Rezept lesen.' }],
        palier: UN,
      },
      { titre: 'Woche 3', semaine: 3, genre: 'cours', modules: ['f9qmb1xs'], palier: DEUX },
    ],
    paliers: [
      {
        id: UN,
        titre: 'Die Backstube',
        but: 'Ein Rezept lesen',
        examen: { semaine: 2, taille: 20, barre: 0.6 },
      },
      { id: DEUX, titre: 'Die Konditorei', but: 'Eine Torte backen' },
    ],
    decalage: true,
  });
});

/** Les remplacements qui datent les étapes, et l'examen du premier palier, celui-ci à `jour`. */
const dates = (jour: string): [string, string][] => [
  ['semaine: 2\n        taille', `date: "${jour}"\n        taille`],
  ['semaine: 1\n      palier', 'seance: "2030-03-04"\n      palier'],
  ['semaine: 3\n', 'seance: "2030-03-18"\n'],
];

it('un_examen_s_ouvre_au_plus_tot_avec_la_derniere_etape_de_son_palier', () => {
  expect(analyserContenus(avecPaliers(...dates('2030-03-04'))).erreurs).toEqual([]);
  expect(analyserContenus(avecPaliers(['semaine: 2', 'semaine: 1'])).erreurs).toEqual([]);
  expect(analyserContenus(avecPaliers(...dates('2030-03-03'))).erreurs).toEqual([
    {
      fichier: COURS,
      lieu: 'planning.paliers[0].examen.date',
      message: "L'examen précède la dernière étape de son palier.",
    },
  ]);
  const second = `${BUT_DEUX}      examen: { date: "2030-03-20", taille: 20, barre: 0.6 }\n`;
  const deux = avecPaliers(...dates('2030-03-20'), [BUT_DEUX, second]);
  expect(analyserContenus(deux).erreurs).toEqual([
    {
      fichier: COURS,
      lieu: 'planning.paliers[1].examen.date',
      message: "L'examen vient après celui du palier d'avant.",
    },
  ]);
});

it('deux_examens_qui_se_suivent_sont_acceptes', () => {
  expect(analyserContenus(avecPaliers(examenDeux(4))).erreurs).toEqual([]);
  const second = `${BUT_DEUX}      examen: { date: "2030-03-20", taille: 20, barre: 0.6 }\n`;
  const deux = avecPaliers(...dates('2030-03-04'), [BUT_DEUX, second]);
  expect(analyserContenus(deux).erreurs).toEqual([]);
});

it('un_palier_date_sans_etape_ne_donne_que_cette_erreur', () => {
  const second = `${BUT_DEUX}      examen: { date: "2030-03-20", taille: 20, barre: 0.6 }\n`;
  const deux = avecPaliers(
    ...dates('2030-03-18'),
    [BUT_DEUX, second],
    [`palier: "${DEUX}"`, `palier: "${UN}"`],
  );
  expect(analyserContenus(deux).erreurs.map(({ lieu }) => lieu)).toEqual(['planning.paliers[1]']);
});

it('un_planning_date_a_des_examens_dates', () => {
  const fichiers = avecPaliers(
    ['semaine: 2\n        taille', 'date: "2030-03-10"\n        taille'],
    ['semaine: 1\n      palier', 'seance: "2030-03-04"\n      palier'],
    ['semaine: 3\n', 'seance: "2030-03-18"\n'],
  );
  const { cours, erreurs } = analyserContenus(fichiers);
  expect(erreurs).toEqual([]);
  expect(cours[0].planning?.paliers?.[0]?.examen).toStrictEqual({
    date: '2030-03-10',
    taille: 20,
    barre: 0.6,
  });
});

it('un_identifiant_de_palier_ou_d_objectif_est_dans_ids_lock', () => {
  for (const id of [OBJECTIF, UN]) {
    const sans = modifier(avecPaliers(), 'ids.lock', `${id}\n`, '');
    expect(messages(sans)).toContain(id);
    const retire = modifier(avecPaliers(), 'ids.lock', `${id}\n`, `${id} retiré\n`);
    expect(messages(retire)).toContain('retiré');
  }
  // Un identifiant déjà pris est refusé, à l'un des deux endroits qui le portent.
  const lieux = (avant: string) =>
    analyserContenus(avecPaliers([`id: "${avant}"`, 'id: "epas79zz"']))
      .erreurs.filter(({ message }) => message.includes('epas79zz'))
      .map(({ lieu, message }) => `${lieu} ${message}`)
      .join('\n');
  expect(lieux(OBJECTIF)).toContain('planning.etapes[0].objectifs[0].id');
  expect(lieux(UN)).toContain('planning.paliers[0].id');
});

const REFUS: [nom: string, change: [string, string][], lieu: string, message: RegExp][] = [
  ['étape sans palier', [[`      palier: "${UN}"\n`, '']], 'etapes[0].palier', /obligatoire/],
  [
    'palier inconnu',
    [[`palier: "${DEUX}"`, 'palier: "h7r2s5td"']],
    'etapes[1].palier',
    /aucun palier/,
  ],
  [
    'paliers dans le désordre',
    [
      [`palier: "${UN}"`, 'palier: "x"'],
      [`palier: "${DEUX}"`, `palier: "${UN}"`],
      ['palier: "x"', `palier: "${DEUX}"`],
    ],
    'etapes[1].palier',
    /se suivent/,
  ],
  ['palier sans étape', [[`palier: "${DEUX}"`, `palier: "${UN}"`]], 'paliers[1]', /Aucune étape/],
  ['examen avant la dernière étape', [examenDeux(2)], 'paliers[1].examen.semaine', /précède/],
  [
    'deux examens la même semaine',
    [['semaine: 2', 'semaine: 3'], examenDeux(3)],
    'paliers[1].examen.semaine',
    /après celui/,
  ],
  [
    'examen daté dans un planning en semaines',
    [['semaine: 2', 'date: "2030-03-10"']],
    'paliers[0].examen',
    /forme des étapes/,
  ],
  ['examen sans date', [['        semaine: 2\n', '']], 'paliers[0].examen', /une seule des deux/],
  [
    'examen à deux dates',
    [['semaine: 2', 'date: "2030-03-10"\n        semaine: 2']],
    'paliers[0].examen',
    /une seule des deux/,
  ],
  ['quatre questions', [['taille: 20', 'taille: 4']], 'paliers[0].examen.taille', /entre 5 et 60/],
  [
    'trop de questions',
    [['taille: 20', 'taille: 61']],
    'paliers[0].examen.taille',
    /entre 5 et 60/,
  ],
  ['barre basse', [['barre: 0.6', 'barre: 0.4']], 'paliers[0].examen.barre', /entre 0.5 et 1/],
  [
    'barre en pour cent',
    [['barre: 0.6', 'barre: 60']],
    'paliers[0].examen.barre',
    /entre 0.5 et 1/,
  ],
  ['but vide', [['but: "Ein Rezept lesen"', 'but: " "']], 'paliers[0].but', /vide/],
  [
    'objectif vide',
    [['texte: "Ich kann ein Rezept lesen."', 'texte: " "']],
    'etapes[0].objectifs[0].texte',
    /vide/,
  ],
];

it('un_palier_mal_ecrit_est_refuse_a_son_endroit', () => {
  for (const [nom, change, lieu, message] of REFUS) {
    const { erreurs } = analyserContenus(avecPaliers(...change));
    expect(
      erreurs.some((erreur) => erreur.lieu === `planning.${lieu}` && message.test(erreur.message)),
      `${nom} : ${JSON.stringify(erreurs)}`,
    ).toBe(true);
  }
});

it('de_un_a_cinq_objectifs_par_etape', () => {
  const objectifs = (n: number) =>
    Array.from({ length: n }, (_, i) => `{ id: "d4k7m2q${i + 2}", texte: "Ich kann ${i}." }`);
  const avec = (n: number) => {
    const bloc = PLANNING.replace(
      /objectifs:\n.*\n.*\n/,
      `objectifs: [${objectifs(n).join(', ')}]\n`,
    );
    const fichiers = modifier(exempleDeCours(), COURS, 'modules:\n', `${bloc}modules:\n`);
    return analyserContenus(fichiers).erreurs.filter(({ message }) => /cinq/.test(message));
  };
  expect([0, 1, 5, 6].map((n) => avec(n).length)).toEqual([1, 0, 0, 1]);
});

it('un_examen_de_palier_demande_un_module_examen', () => {
  const fichiers = avecPaliers();
  modifier(fichiers, COURS, '  - "examen.yaml"\n', '');
  fichiers.delete('essai/examen.yaml');
  expect(analyserContenus(fichiers).erreurs).toContainEqual({
    fichier: COURS,
    lieu: 'planning.paliers[0].examen',
    message: "Le cours n'a pas de module « examen », dont il prend le tirage.",
  });

  // Le module est cité mais son fichier manque : l'examen du cours peut être celui-là.
  const perdu = avecPaliers();
  perdu.delete('essai/examen.yaml');
  expect(messages(perdu)).toContain('Module introuvable');
  expect(messages(perdu)).not.toContain('dont il prend le tirage');
});

const ETAPE_UNE = 'h7r2s5td';
const ETAPE_DEUX = 'j8s3t6ve';

/** Le même planning, qui suit l'effort : chaque étape a son identifiant, inscrit dans `ids.lock`. */
const aLEffort = (...remplacements: [string, string][]): Map<string, string> =>
  modifier(
    avecPaliers(
      ['  decalage: true\n', '  decalage: true\n  effort: true\n'],
      ['    - titre: "Woche 1"', `    - id: "${ETAPE_UNE}"\n      titre: "Woche 1"`],
      ['    - titre: "Woche 3"', `    - id: "${ETAPE_DEUX}"\n      titre: "Woche 3"`],
      ...remplacements,
    ),
    'ids.lock',
    `${DEUX}\n`,
    `${DEUX}\n${ETAPE_UNE}\n${ETAPE_DEUX}\n`,
  );

it('effort_accepte_et_recopie_avec_l_identifiant_de_chaque_etape', () => {
  const { cours, erreurs } = analyserContenus(aLEffort());
  expect(erreurs).toEqual([]);
  expect(cours[0].planning).toMatchObject({
    effort: true,
    decalage: true,
    etapes: [{ id: ETAPE_UNE, titre: 'Woche 1' }, { id: ETAPE_DEUX }],
  });
});

it('effort_demande_un_identifiant_a_chaque_etape', () => {
  const { erreurs } = analyserContenus(aLEffort([`id: "${ETAPE_DEUX}"\n      titre`, 'titre']));
  expect(erreurs).toContainEqual(
    expect.objectContaining({
      lieu: 'planning.etapes[1].id',
      message: "Champ obligatoire absent : le programme suit l'effort.",
    }),
  );
  // Sans la clé, ou fausse, aucun identifiant n'est demandé.
  const sans = avecPaliers(['  decalage: true\n', '  effort: false\n']);
  expect(analyserContenus(sans).erreurs).toEqual([]);
});

it('l_identifiant_d_une_etape_est_unique_et_verrouille', () => {
  const double = aLEffort([`id: "${ETAPE_DEUX}"`, `id: "${ETAPE_UNE}"`]);
  expect(messages(double)).toContain(ETAPE_UNE);
  expect(JSON.stringify(analyserContenus(double).erreurs)).toContain('planning.etapes[0].id');
});
