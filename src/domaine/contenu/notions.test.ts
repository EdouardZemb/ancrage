import { expect, it } from 'vitest';
import type { Carte, ModuleCartes } from './modele.js';
import { avertissementsDeNotions, rapportDeNotions } from './notions.js';

/** Une carte inventée : son identifiant est son recto, sauf s'il est donné. */
function carte(recto: string, verso = 'etwas', plus: Partial<Carte> = {}): Carte {
  return { id: recto, type: 'k', recto, verso, statut: 'source', ...plus };
}

function module(fichier: string, cartes: Carte[]): ModuleCartes {
  return { type: 'cartes', id: fichier, fichier, numero: 1, titre: fichier, cartes };
}

/** Les avertissements d'un cours qui déclare son public, sous la forme « lieu message ». */
function avertis(cartes: Carte[], acquis?: string[]): string[] {
  return avertissementsDeNotions({
    public: 'Wer kochen lernt',
    ...(acquis === undefined ? {} : { acquis }),
    modules: [module('a', cartes)],
  }).map(({ fichier, lieu, message }) => `${fichier} ${lieu} ${message}`);
}

function cite(rang: number, cible: number): string {
  return `a cartes[${rang}].verso Cette définition cite le terme de a:cartes[${cible}], sans lien « emploie ».`;
}

it('ordre_une_ligne_par_lien_dans_un_module', () => {
  const modules = [
    module('a', [
      carte('A'),
      carte('B', 'x', { emploie: ['A', 'D', 'C'] }),
      carte('C'),
      carte('D', 'x', { emploie: ['C'] }),
    ]),
  ];
  expect(avertissementsDeNotions({ modules })).toEqual([
    {
      fichier: 'a',
      lieu: 'cartes[1].emploie[1]',
      message: "Cette carte est posée avant celle qu'elle emploie, cartes[3].",
    },
    {
      fichier: 'a',
      lieu: 'cartes[1].emploie[2]',
      message: "Cette carte est posée avant celle qu'elle emploie, cartes[2].",
    },
  ]);
});

it('ordre_une_ligne_par_couple_de_modules', () => {
  const modules = [
    module('a', [carte('A', 'x', { emploie: ['C', 'E'] }), carte('B', 'x', { emploie: ['D'] })]),
    module('b', [carte('C'), carte('D', 'x', { emploie: ['A', 'E'] })]),
    module('c', [carte('E')]),
  ];
  const message = (vers: string, n: number) =>
    `Liens « emploie » vers un module posé plus loin, ${vers} : ${n}.`;
  expect(avertissementsDeNotions({ modules })).toEqual([
    { fichier: 'a', lieu: '', message: message('b', 2) },
    { fichier: 'a', lieu: '', message: message('c', 1) },
    { fichier: 'b', lieu: '', message: message('c', 1) },
  ]);
});

it('lien_manquant_dit_les_deux_places_et_se_tait_une_fois_ecrit', () => {
  const teig = carte('Teig', 'Masse aus Mehl');
  expect(avertis([carte('Mehl'), teig])).toEqual([cite(1, 0)]);
  expect(avertis([carte('Mehl'), { ...teig, emploie: ['Mehl'] }])).toEqual([]);
});

it('lien_manquant_seulement_si_le_cours_declare_son_public', () => {
  const modules = [module('a', [carte('Mehl'), carte('Teig', 'Masse aus Mehl')])];
  expect(avertissementsDeNotions({ modules })).toEqual([]);
  expect(avertissementsDeNotions({ public: 'Wer', modules })).toHaveLength(1);
});

it('lien_manquant_une_fois_par_carte_citee_et_jamais_vers_elle_meme', () => {
  expect(avertis([carte('Mehl'), carte('Teig', 'Teig aus Mehl, viel Mehl')])).toEqual([cite(1, 0)]);
});

it('lien_manquant_ordre_du_cours', () => {
  // Les liens vers l'arrière se calculent d'abord, mais se disent à leur place.
  expect(avertis([carte('Brot', 'aus Teig'), carte('Teig'), carte('Pizza', 'aus Teig')])).toEqual([
    cite(0, 1),
    cite(2, 1),
  ]);
});

it('cite_un_mot_entier_jamais_un_morceau', () => {
  expect(avertis([carte('Rahm'), carte('Bild', 'im Rahmen')])).toEqual([]);
});

it('cite_un_terme_apres_une_apostrophe', () => {
  for (const apostrophe of ["'", '’']) {
    expect(avertis([carte('Huile'), carte('Friture', `bain d${apostrophe}huile`)])).toEqual([
      cite(1, 0),
    ]);
  }
});

it('cite_un_pluriel_des_deux_cotes', () => {
  expect(avertis([carte('Sauce'), carte('Fond', 'base des sauces')])).toEqual([cite(1, 0)]);
  expect(avertis([carte('Sauces'), carte('Fond', 'base de sauce')])).toEqual([cite(1, 0)]);
  expect(avertis([carte('Gâteau'), carte('Moule', 'pour les gâteaux')])).toEqual([cite(1, 0)]);
  // Seule la fin d'un mot est une marque de pluriel.
  expect(avertis([carte('Mehlieb'), carte('Gerät', 'ein Mehlsieb')])).toEqual([]);
  // Un mot trop court garde sa dernière lettre : « Dens » n'est pas « den ».
  expect(avertis([carte('Dens'), carte('Mund', 'öffnet den Weg')])).toEqual([]);
});

it('cite_un_sigle_au_pluriel_ou_entre_parentheses', () => {
  const machine = carte('Küchenmaschine (KMA)');
  expect(avertis([machine, carte('Rührer', 'Teil der KMA')])).toEqual([cite(1, 0)]);
  expect(avertis([machine, carte('Rührer', 'Teil der KMAs')])).toEqual([cite(1, 0)]);
  expect(avertis([machine, carte('Rührer', 'KMAs und Teile')])).toEqual([cite(1, 0)]);
  expect(avertis([carte('KMAtor'), carte('Rührer', 'ein KMAstor')])).toEqual([]);
  // Une seule majuscule ne fait pas un sigle.
  expect(avertis([carte('Vitamin C'), carte('Obst', 'hat Vitamin Cs')])).toEqual([]);
  // Un mot court qui n'est pas un sigle garde son « s ».
  expect(avertis([carte('Eis'), carte('Glace', 'süsses Eis')])).toEqual([cite(1, 0)]);
});

it('une_precision_entre_parentheses_n_est_pas_un_terme', () => {
  expect(avertis([carte('Garzeit (Küche)'), carte('Herd', 'steht in der Küche')])).toEqual([]);
  expect(avertis([carte('Garzeit (Küche)'), carte('Uhr', 'misst die Garzeit')])).toEqual([
    cite(1, 0),
  ]);
});

it('cite_chaque_partie_d_un_recto_et_ses_reponses', () => {
  const four = carte('Umluft / Heissluft, Gebläse', 'x', { reponses: ['Warmluft'] });
  for (const mot of ['Umluft', 'Heissluft', 'Gebläse', 'Warmluft']) {
    expect(avertis([four, carte('Ofen', `mit ${mot}`)]), mot).toEqual([cite(1, 0)]);
  }
});

it('un_recto_a_barre_est_aussi_un_terme_entier', () => {
  // « AB/CDE 1 » ne cite pas « AB/CDE 2 », qui a une partie en commun avec lui.
  const cartes = [carte('ABC/DEF 1'), carte('ABC/DEF 2'), carte('Regel', 'steht in ABC/DEF 2')];
  expect(avertis(cartes)).toEqual([cite(2, 1)]);
});

it('un_terme_de_moins_de_trois_caracteres_ne_compte_pas', () => {
  expect(avertis([carte('Ei'), carte('Teig', 'mit Ei')])).toEqual([]);
  expect(avertis([carte('Eis'), carte('Teig', 'mit Eis')])).toEqual([cite(1, 0)]);
});

it('une_precision_collee_separe_deux_mots', () => {
  expect(avertis([carte('Mehl(fein)Typ'), carte('Brot', 'aus Mehl Typ')])).toEqual([cite(1, 0)]);
});

it('seul_le_terme_le_plus_long_compte', () => {
  const cartes = [carte('Mehl'), carte('Mehl Typ 550'), carte('Brot', 'aus Mehl Typ 550')];
  expect(avertis(cartes)).toEqual([cite(2, 1)]);
  // La lecture reprend après lui : le terme suivant est trouvé.
  const suite = [carte('Mehl'), carte('Mehl Typ'), carte('Brot', 'aus Mehl Typ Mehl')];
  expect(avertis(suite)).toEqual([cite(2, 1), cite(2, 0)]);
});

it('un_acquis_occupe_sa_place_sans_citer_de_carte', () => {
  const cartes = [carte('Mehl'), carte('Brot', 'aus Mehl Typ 550')];
  expect(avertis(cartes, ['Mehl Typ 550'])).toEqual([]);
  expect(avertis(cartes, ['Mehl Typ 550 (Schweiz)'])).toEqual([]);
  expect(avertis(cartes, ['Salz'])).toEqual([cite(1, 0)]);
});

it('deux_cartes_du_meme_terme_un_lien_vers_l_une_suffit', () => {
  const un = carte('Form (Gefäss)');
  const deux = carte('Form (Umriss)');
  expect(avertis([un, deux, carte('Kuchen', 'in einer Form')])).toEqual([cite(2, 0)]);
  expect(avertis([un, deux, carte('Kuchen', 'in einer Form', { emploie: [deux.id] })])).toEqual([]);
});

it('deux_cartes_du_meme_terme_rien_si_l_une_mene_deja_a_celle_ci', () => {
  const un = carte('Form (Gefäss)', 'x', { emploie: ['Kuchen'] });
  const cartes = [carte('Kuchen', 'in einer Form'), un, carte('Form (Umriss)')];
  expect(avertis(cartes).filter((ligne) => ligne.includes('verso'))).toEqual([]);
});

it('un_lien_qui_fermerait_un_cycle_n_est_pas_demande_meme_de_loin', () => {
  const cartes = [
    carte('Mehl', 'wird zu Teig'),
    carte('Masse', 'x', { emploie: ['Mehl'] }),
    carte('Teig', 'x', { emploie: ['Masse'] }),
  ];
  expect(avertis(cartes)).toEqual([]);
});

it('un_lien_est_demande_vers_une_carte_qui_mene_ailleurs', () => {
  const cartes = [
    carte('Korn'),
    carte('Mehl', 'x', { emploie: ['Korn'] }),
    carte('Teig', 'aus Mehl'),
  ];
  expect(avertis(cartes)).toEqual([cite(2, 1)]);
});

/** Trente étages de deux cartes, chacune employant les deux de l'étage suivant : 2^30 chemins. */
function grapheDense(): Carte[] {
  return Array.from({ length: 60 }, (_, i) => {
    const etage = Math.floor(i / 2);
    const suivant = [`c${2 * etage + 2}`, `c${2 * etage + 3}`];
    return carte(`c${i}`, 'x', etage < 29 ? { emploie: suivant } : {});
  });
}

it('lien_manquant_un_graphe_dense_se_parcourt_une_fois_par_carte', () => {
  const cartes = [...grapheDense(), carte('Netz', 'beginnt bei Start'), carte('Start')];
  cartes[61].emploie = ['c0'];
  expect(avertis(cartes).filter((ligne) => ligne.includes('verso'))).toEqual([cite(60, 61)]);
});

it('deux_cartes_qui_se_citent_un_seul_lien_vers_la_carte_deja_posee', () => {
  expect(avertis([carte('Mehl', 'wird zu Teig'), carte('Teig', 'aus Mehl')])).toEqual([cite(1, 0)]);
});

it('suivre_tous_les_avertissements_ne_ferme_aucun_cycle', () => {
  // Trois cartes qui se citent en rond : deux liens au plus, et rien de plus une fois écrits.
  const cartes = [carte('Mehl', 'zu Teig'), carte('Teig', 'zu Brot'), carte('Brot', 'aus Mehl')];
  expect(avertis(cartes)).toEqual([cite(0, 1), cite(2, 0)]);
  cartes[0].emploie = ['Teig'];
  cartes[2].emploie = ['Mehl'];
  expect(avertis(cartes).filter((ligne) => ligne.includes('verso'))).toEqual([]);
});

it('un_cours_sans_carte_ne_dit_rien', () => {
  expect(avertissementsDeNotions({ public: 'Wer', modules: [] })).toEqual([]);
});

it('rapport_compte_range_et_isole', () => {
  const modules = [
    module('a', [
      carte('A', 'x', { emploie: ['C'] }),
      carte('B', 'x', { emploie: ['C', 'A'] }),
      carte('Seul'),
    ]),
    module('b', [carte('C'), carte('D', 'x', { emploie: ['B'] })]),
  ];
  const { cartes, liens, employees, chaine, isolees } = rapportDeNotions(modules);
  expect({ cartes, liens }).toEqual({ cartes: 5, liens: 4 });
  expect(employees.map(({ carte: { id }, par }) => [id, par])).toEqual([
    ['C', 2],
    ['A', 1],
    ['B', 1],
  ]);
  expect(chaine.map(({ id }) => id)).toEqual(['D', 'B', 'A', 'C']);
  expect(isolees.map(({ id }) => id)).toEqual(['Seul']);
});

it('rapport_a_egalite_l_ordre_du_cours', () => {
  const modules = [
    module('a', [
      carte('X', 'x', { emploie: ['Q', 'P'] }),
      carte('P'),
      carte('Q'),
      carte('Y', 'x', { emploie: ['P', 'Q'] }),
    ]),
  ];
  const { employees, chaine } = rapportDeNotions(modules);
  expect(employees.map(({ carte: { id } }) => id)).toEqual(['P', 'Q']);
  expect(chaine.map(({ id }) => id)).toEqual(['X', 'Q']);
});

it('rapport_sans_lien_ni_chaine', () => {
  expect(rapportDeNotions([module('a', [carte('A')])])).toMatchObject({
    cartes: 1,
    liens: 0,
    employees: [],
    chaine: [],
  });
});

it('rapport_un_graphe_dense_se_lit_une_fois_par_carte', () => {
  expect(rapportDeNotions([module('a', grapheDense())]).chaine).toHaveLength(30);
});

/** Une explication, le strict nécessaire. */
const EXPLICATION = { idee: [{ texte: 'So geht es.' }] };

const DORT =
  'Rien de cette explication ne part en révision : ni retenir, ni question sur sa carte.';

it('une_explication_dont_rien_ne_part_en_revision_est_signalee', () => {
  const question = {
    id: 'q',
    niveau: 'discerner' as const,
    question: 'Ein Fall?',
    reponse: 'Ja',
  };
  const modules = [
    module('a', [
      carte('A'),
      carte('B', 'x', { explication: EXPLICATION }),
      carte('C', 'x', { explication: { ...EXPLICATION, retenir: ['A'] } }),
      carte('D', 'x', { explication: EXPLICATION, questions: [question] }),
    ]),
  ];
  expect(avertissementsDeNotions({ modules })).toEqual([
    { fichier: 'a', lieu: 'cartes[1].explication', message: DORT },
  ]);
});

it('une_notion_que_cinq_cartes_emploient_demande_une_explication', () => {
  const employeurs = (id: string, n: number) =>
    Array.from({ length: n }, (_, i) => carte(`${id}${i}`, 'x', { emploie: [id] }));
  const cartes = [
    carte('A'),
    ...employeurs('A', 5),
    carte('B'),
    ...employeurs('B', 4),
    carte('C', 'x', { explication: { ...EXPLICATION, retenir: ['A'] } }),
    ...employeurs('C', 6),
  ];
  expect(avertissementsDeNotions({ modules: [module('a', cartes)] })).toEqual([
    {
      fichier: 'a',
      lieu: 'cartes[0]',
      message: "5 cartes emploient cette notion, qui n'a pas d'explication.",
    },
  ]);
  // Sans aucune explication dans le cours, rien.
  const sans = cartes.map(({ explication: _explication, ...reste }) => reste);
  expect(avertissementsDeNotions({ modules: [module('a', sans)] })).toEqual([]);
});
