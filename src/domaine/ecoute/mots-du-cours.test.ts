import { expect, it } from 'vitest';
import type { Carte, Cours, LangueApprise, Module } from '../contenu/modele.js';
import { motsDits } from './mots-du-cours.js';
import { paquetsDuCours } from './paquets.js';
import { cleDuSon } from './sons.js';

const carte = (recto: string, verso: string, reste: Partial<Carte> = {}): Carte => ({
  id: recto,
  type: 'k',
  recto,
  verso,
  statut: 'source',
  ...reste,
});
const cartes = (...liste: Carte[]): Module => ({
  type: 'cartes',
  id: 'm1',
  numero: 1,
  titre: 'Chapitre',
  fichier: 'essai/cartes.yaml',
  cartes: liste,
});
const fiche = (...taches: object[]): Module =>
  ({
    type: 'feuille',
    id: 'f1',
    numero: 1,
    titre: 'Fiche',
    fichier: 'essai/fiche.yaml',
    parties: [{ titre: 'Partie', taches }],
  }) as unknown as Module;

const cours = (modules: Module[], langueApprise?: LangueApprise, sons?: string[]): Cours => ({
  id: 'x1',
  dossier: 'essai',
  titre: 'Essai',
  langue: 'fr',
  typesDeCarte: { k: 'Mot' },
  leitner: { intervalles: [0, 1, 2, 4, 8, 16], nouvellesParSeance: 5 },
  modules,
  ...(langueApprise === undefined ? {} : { langueApprise }),
  ...(sons === undefined ? {} : { sons: new Set(sons) }),
});
const formes = (modules: Module[], langue: LangueApprise = 'de') =>
  [...motsDits(cours(modules, langue)).keys()].toSorted();

const TOPF = carte('der grosse Topf', 'la grande casserole');
const LOEFFEL = carte('Ich spüle den Löffel.', 'Je lave la cuillère.');

it('hors d’un cours de langue, aucun mot ne se dit', () => {
  expect(motsDits(cours([cartes(TOPF)])).size).toBe(0);
});

it('les mots viennent des rectos, de leurs mauvaises réponses et des textes', () => {
  const texte: Module = {
    type: 'texte-annote',
    id: 't',
    fichier: 'essai/t.yaml',
    titre: 'Textes',
    reussite: 0.6,
    textes: [
      {
        id: 't1',
        titre: 'Titre',
        texte: 'Brut|nié|abc',
        statut: 'source',
        segments: [{ texte: 'Die ' }, { jeton: { id: 'j', forme: 'Gabel', sens: 'fourchette' } }],
        questions: [],
      },
    ],
  } as unknown as Module;
  const avecChoix = carte('das Messer', 'le couteau', {
    distracteurs: { recto: ['den Teller'], verso: ['une assiette'] },
    reponses: ['Klinge'],
  });
  expect(formes([cartes(avecChoix), texte])).toEqual([
    'das',
    'den',
    'die',
    'gabel',
    'messer',
    'teller',
  ]);
});

const BASE = ['den', 'der', 'grosse', 'ich', 'löffel', 'spüle', 'topf'];
const avecAide = (...aides: string[]) =>
  formes([cartes({ ...TOPF, aide: aides.join('. ') }, LOEFFEL)]).filter((f) => !BASE.includes(f));

it('un mot inconnu prend la langue de la majorité de ses passages', () => {
  expect(formes([cartes(TOPF, LOEFFEL)])).toEqual(BASE);
  expect(avecAide('On dit « der rote Topf », pas autre chose')).toEqual(['rote']);
  // À égalité, ou sans aucun mot connu autour, il reste dehors.
  expect(avecAide('der Topf la cuillère xaver', 'seul')).toEqual([]);
  // Deux passages contre un, puis un contre deux.
  expect(avecAide('der rote', 'rote Topf', 'la rote')).toEqual(['rote']);
  expect(avecAide('der rote', 'la rote', 'grande rote')).toEqual([]);
  // Un passage ne vaut qu'une voix, si sûr soit-il.
  expect(avecAide('der grosse Topf rote', 'la rote', 'grande rote')).toEqual([]);
});

it('un mot trouvé en fait reconnaître un autre, pendant trois tours', () => {
  const chaine = ['der rote', 'rote runde', 'runde blaue', 'blaue kleine'];
  expect(avecAide(...chaine)).toEqual(['blaue', 'rote', 'runde']);
  // « brille », reconnu de l'autre langue, fait pencher son voisin au tour suivant.
  expect(avecAide('grande cuillère brille', 'neuf brille der la', 'der rote', 'neuf rote')).toEqual(
    ['rote'],
  );
  // Un recto reste un recto, même cité dans une phrase en français.
  expect(avecAide('der rote', 'grande cuillère Topf', 'rote Topf la blaue')).toEqual([
    'blaue',
    'rote',
  ]);
});

it('un mot d’explication en français reste dehors, même près d’un mot appris', () => {
  const explique = [
    'der Topf devient être',
    "der Topf l'affaire",
    'der Topf qu’il',
    'der Topf geht’s',
  ];
  expect(avecAide(...explique)).toEqual(["geht's"]);
  const enAllemand = { ...cours([cartes({ ...TOPF, aide: 'der Topf nom' })], 'en'), langue: 'de' };
  expect([...motsDits(enAllemand).keys()]).toContain('nom');
  const francais = cartes(carte('le pot est grand', 'der Topf', { aide: 'le pot devient' }));
  expect(formes([francais], 'fr')).toContain('devient');
});

it('ce que le contenu ne montre pas n’apporte aucun mot', () => {
  const muettes = 'id type fichier code statut genre dessin niveau fautif emploie confonduAvec';
  for (const cle of [...muettes.split(' '), 'verifieLe', 'variantes', 'unites']) {
    const tache = { consigne: 'der rote', [cle]: ['der blaue Topf'] };
    expect([cle, formes([cartes(TOPF, LOEFFEL), fiche(tache)])]).toEqual([
      cle,
      [...BASE, 'rote'].toSorted(),
    ]);
  }
});

it('les titres, les questions et les consignes se trient comme le reste', () => {
  const titre = { ...cartes(TOPF, LOEFFEL), titre: 'der eine Topf' } as Module;
  const textes = {
    type: 'texte-annote',
    id: 't',
    fichier: 'essai/t.yaml',
    titre: 'der zweite Topf',
    reussite: 0.6,
    textes: [
      {
        id: 't1',
        titre: 'der dritte Topf',
        texte: 'x',
        segments: [{ texte: 'Topf' }, { jeton: { id: 'j', forme: 'Topf', sens: 'rote vase' } }],
        questions: [{ id: 'q', question: 'der vierte Topf', reponse: 'x', distracteurs: [] }],
      },
    ],
  } as unknown as Module;
  expect(formes([titre, textes])).toEqual(
    [...BASE, 'dritte', 'eine', 'vierte', 'zweite'].toSorted(),
  );
  // Le sens d'un terme est dans l'autre langue : il retient un mot de ce côté.
  const aide = cartes({ ...TOPF, aide: 'vase Topf neuf' }, LOEFFEL);
  expect(formes([aide, textes])).not.toContain('neuf');
});

it('un cours sans rien à trier n’a que ses rectos', () => {
  expect(
    [...motsDits(cours([cartes(carte('was here', 'x'))], 'de'))].map(([f, d]) => [f, d.ambigu]),
  ).toEqual([
    ['was', false],
    ['here', false],
  ]);
});

it('les listes et les réponses d’un exercice apportent leurs mots, pas ceux du français', () => {
  const trous = {
    id: 'a1',
    genre: 'trous',
    consigne: 'Complète',
    liste: ['Kanne', 'cuillère'],
    phrases: [{ id: 'p', texte: '___', reponses: ['Pfanne'], variantes: [['Wok']] }],
  };
  const faute = {
    id: 'a2',
    genre: 'orthographe',
    consigne: 'Corrige',
    mots: [{ id: 'o', fautif: 'der Topff', reponse: 'Herd' }],
  };
  const exercices = {
    type: 'exercices',
    id: 'e',
    fichier: 'essai/e.yaml',
    titre: 'Exercices',
    familles: [
      {
        code: 'Kode',
        libelle: 'Famille',
        exercices: [{ id: 'x', invite: '___', options: ['Ofen', 'Rost'], reponse: 'Sieb' }],
      },
    ],
  } as unknown as Module;
  const base = formes([cartes(TOPF, LOEFFEL)]);
  expect(formes([cartes(TOPF, LOEFFEL), fiche(trous, faute), exercices])).toEqual(
    [...base, 'kanne', 'ofen', 'pfanne', 'rost', 'sieb'].toSorted(),
  );
});

it('un mot se dit comme le cours l’écrit, sans majuscule s’il le peut', () => {
  const dits = motsDits(
    cours(
      [
        cartes(
          carte('Gern heiße ich', 'volontiers', { aide: 'topf, gern TOPF Herd' }),
          carte('Der Topf ist gern da', 'le pot'),
          carte('Heissen Gern', 'pause', { aide: 'der Wok ist, der wok ist' }),
        ),
      ],
      'de',
    ),
  );
  expect(dits.get('topf')?.texte).toBe('Topf.');
  expect(dits.get('gern')?.texte).toBe('gern.');
  // Un mot des seuls textes mêlés garde sa première écriture.
  expect(dits.get('wok')?.texte).toBe('Wok.');
  expect(dits.get('heisse')).toMatchObject({ texte: 'heiße.', langue: 'de' });
});

it('un mot qui est aussi français est ambigu, un mot à deux prononciations est muet', () => {
  const dits = motsDits(
    cours([cartes(carte('die Lampe dort, weg', 'la lampe'), carte('der Rat', 'x'))], 'de'),
  );
  expect([...dits].map(([forme, { ambigu }]) => [forme, ambigu])).toEqual([
    ['die', false],
    ['lampe', true],
    ['dort', true],
    ['der', false],
    ['rat', true],
  ]);
  expect(formes([cartes(carte('I read a b book', 'x'))], 'en')).toEqual(['a', 'book', 'i']);
  expect(formes([cartes(carte('il y a tous à l b', 'x'))], 'fr')).toEqual(['a', 'il', 'y', 'à']);
  expect(formes([cartes(carte('a b Topf', 'x'))])).toEqual(['topf']);
});

it('chaque langue a ses mots communs et ses mots à deux voix', () => {
  const ambigus = (recto: string, langue: LangueApprise) =>
    [...motsDits(cours([cartes(carte(recto, 'x'))], langue))]
      .filter(([, { ambigu }]) => ambigu)
      .map(([forme]) => forme);
  expect(ambigus('The chat table', 'en')).toEqual(['chat', 'table']);
  expect(ambigus('le rat noir', 'fr')).toEqual(['rat']);
  expect(formes([cartes(carte('wind blows', 'x'))], 'en')).toEqual(['blows']);
  expect(formes([cartes(carte('deux fils noirs', 'x'))], 'fr')).toEqual(['deux', 'noirs']);
  expect(formes([cartes(carte('modern kochen', 'x'))])).toEqual(['kochen']);
  // Un mot d'un autre alphabet ne se dit pas.
  expect(formes([cartes(carte('Борщ kochen', 'x'))])).toEqual(['kochen']);
  expect(motsDits(cours([cartes(carte('I do', 'x'))], 'en')).get('i')?.texte).toBe('I.');
});

it('un paquet ne porte que les mots qui ont leur son, et son nom les suit', () => {
  const modules = [cartes(TOPF, LOEFFEL)];
  const cles = [...motsDits(cours(modules, 'de')).values()].map(({ texte }) => cleDuSon(texte));
  expect(paquetsDuCours(cours(modules, 'de')).size).toBe(0);
  const tous = paquetsDuCours(cours(modules, 'de', cles));
  expect([...tous.values()].flat()).toHaveLength(cles.length);
  const [, ...sansUn] = cles;
  const moins = paquetsDuCours(cours(modules, 'de', sansUn));
  expect([...moins.values()].flat().map(({ cle }) => cle)).not.toContain(cles[0]);
  // Les autres paquets gardent leur nom : le téléphone ne les relit pas.
  const communs = [...moins.keys()].filter((nom) => tous.has(nom));
  expect(communs.length).toBeGreaterThanOrEqual(moins.size - 1);
});

it('un grand lexique tient en 64 paquets, chacun rangé par clé', () => {
  const recto = Array.from({ length: 200 }, (_, i) =>
    ['x', ...String(i)].map((c) => (c === 'x' ? 'wort' : 'abcdefghij'[Number(c)])).join(''),
  ).join(' ');
  const modules = [cartes(carte(recto, 'x'))];
  const dits = motsDits(cours(modules, 'de'));
  const cles = [...dits.values()].map(({ texte }) => cleDuSon(texte));
  const paquets = [...paquetsDuCours(cours(modules, 'de', cles)).values()];
  expect(dits.size).toBe(200);
  expect(paquets.length).toBeGreaterThan(50);
  expect(paquets.length).toBeLessThanOrEqual(64);
  for (const mots of paquets) {
    const rangs = mots.map(({ cle }) => cle);
    expect(rangs).toEqual(rangs.toSorted());
  }
  const [nom] = paquetsDuCours(cours([cartes(TOPF)], 'de', [cleDuSon('der.')])).keys();
  // Figé : un autre nom ferait relire tous les sons à tous les téléphones.
  expect(nom).toMatchInlineSnapshot(`"3cbfc551ab3f59c3"`);
});

it('une règle composée apporte les mots de ses phrases, pas ceux de ses modèles', () => {
  const exercices = {
    type: 'exercices',
    titre: '',
    familles: [
      {
        code: 'datif',
        libelle: '',
        exercices: [],
        compose: {
          id: 'gr000001',
          invite: '{ustensile} ___ der {topf}',
          reponse: '{topf.datif}',
          places: [
            { nom: 'ustensile', mots: [{ champs: { texte: 'Spüle' } }] },
            { nom: 'topf', mots: [{ champs: { texte: 'grosse Rechen', datif: 'dem' } }] },
          ],
          fautes: [{ code: 'cas', nom: 'der Nominativ', reponses: ['den'], explication: '' }],
        },
      },
    ],
  } as unknown as Module;
  const dits = formes([cartes(TOPF, LOEFFEL), exercices]);
  for (const mot of ['rechen', 'dem', 'nominativ']) expect(dits).toContain(mot);
  expect(dits).not.toContain('ustensile');
});
