import { canonique } from '../cartes/reponses.js';
import type { ErreurContenu } from './erreurs.js';
import type { Carte, Cours, Module } from './modele.js';

/*
 * Le graphe des notions d'un cours (lot N1) : une carte est une notion, et `emploie` nomme les
 * cartes qu'il faut comprendre avant elle. Rien ici ne sert à l'application : c'est l'aide de la
 * personne qui écrit le cours. Un avertissement ne cite jamais un texte du cours, comme une erreur.
 */

/** Une carte, et la place où son fichier l'écrit. */
export interface CarteSituee {
  carte: Carte;
  fichier: string;
  /** Le rang de la carte dans son module. */
  rang: number;
}

/** Les cartes d'un cours, dans l'ordre du cours. */
export function cartesSituees(modules: readonly Module[]): CarteSituee[] {
  return modules.flatMap((module) =>
    module.type === 'cartes'
      ? module.cartes.map((carte, rang) => ({ carte, fichier: module.fichier, rang }))
      : [],
  );
}

/** Pour chaque carte, les cartes qu'elle emploie. */
export type Liens = ReadonlyMap<string, readonly string[]>;

/** Vrai si, de `depart`, on arrive à `cible` en suivant un lien au moins. */
function mene(liens: Liens, depart: string, cible: string): boolean {
  // Une boucle sur un ensemble parcourt aussi ce qu'on y ajoute, et chaque carte une seule fois.
  const atteintes = new Set(liens.get(depart));
  for (const id of atteintes)
    for (const suivante of employeesPar(liens, id)) atteintes.add(suivante);
  return atteintes.has(cible);
}

/** Le contenu est valide : un lien ne vise qu'une carte du cours. */
function employeesPar(liens: Liens, id: string): readonly string[] {
  return liens.get(id) as readonly string[];
}

/** En dessous, une forme est trop banale pour se chercher dans une définition (« de », « à »). */
const LONGUEUR_MINIMALE_D_UN_TERME = 3;

/** Un sigle au pluriel, « API » écrit « APIs ». */
const SIGLE_AU_PLURIEL = /(\p{Lu}{2,})s(?!\p{L})/gu;

/** La marque la plus courante du pluriel, si le mot garde quatre lettres sans elle. */
const PLURIEL = /(?<=.{4})[sx]$/;

/**
 * Un terme ou une définition, prêt à se comparer mot à mot : en forme canonique, sans marque de
 * pluriel. Une apostrophe sépare deux mots : `canonique` la retirerait et les collerait. Un `+` ou un
 * `#` final reste : « C++ » n'est pas « C ».
 */
function motsDe(texte: string): string[] {
  const forme = canonique(texte.replace(/['’]/g, ' ').replace(SIGLE_AU_PLURIEL, '$1'));
  return [...forme.matchAll(/[\p{L}\p{N}]+[+#]*/gu)].map(([mot]) => mot.replace(PLURIEL, ''));
}

/** Un sigle entre parenthèses, « (API) », nomme la notion ; une précision, « (cuisson) », non. */
const SIGLE = /\((\p{Lu}[\p{Lu}\p{N}]+)\)/gu;

/**
 * Les formes sous lesquelles un texte cite un terme : le terme entier et chacune de ses parties,
 * hors parenthèses, un sigle entre parenthèses, et les réponses que la carte écrit.
 */
function formesDuTerme(terme: string, reponses: readonly string[] = []): Set<string> {
  const entier = terme.replace(/\([^)]*\)/g, ' ');
  const sigles = [...terme.matchAll(SIGLE)].map(([, sigle]) => sigle);
  const formes = [entier, ...entier.split(/[/,]/), ...sigles, ...reponses];
  return new Set(formes.map((forme) => motsDe(forme).join(' ')).filter((forme) => forme !== ''));
}

function formesDeCarte({ recto, reponses }: Carte): Set<string> {
  return formesDuTerme(recto, reponses);
}

/** Les rangs des acquis qui sont aussi le terme d'une carte. */
export function acquisQuiSontDesCartes(
  acquis: readonly string[],
  cartes: readonly CarteSituee[],
): number[] {
  const formes = new Set(cartes.flatMap(({ carte }) => [...formesDeCarte(carte)]));
  return acquis.flatMap((terme, rang) =>
    [...formesDuTerme(terme)].some((forme) => formes.has(forme)) ? [rang] : [],
  );
}

/** Les rangs des acquis déjà écrits plus haut dans la liste, sous la même forme. */
export function acquisEnDouble(acquis: readonly string[]): number[] {
  const formes = acquis.map((terme) => motsDe(terme).join(' '));
  return formes.flatMap((forme, rang) => (formes.indexOf(forme) < rang ? [rang] : []));
}

/**
 * Pour chaque terme cité par `definition`, les cartes qui le portent (plusieurs, si deux cartes ont
 * le même terme). À chaque place, seul le terme le plus long compte : « test de charge » ne cite pas
 * « test ». Un acquis occupe sa place de même, et ne cite aucune carte.
 */
function citations(
  definition: string,
  termes: ReadonlyMap<string, readonly string[]>,
): (readonly string[])[] {
  const nombresDeMots = [...new Set([...termes.keys()].map((terme) => terme.split(' ').length))];
  const longueurs = nombresDeMots.sort((a, b) => b - a);
  const citees: (readonly string[])[] = [];
  let reste = motsDe(definition);
  while (reste.length > 0) {
    const debuts = longueurs.map((longueur) => reste.slice(0, longueur).join(' '));
    const terme = debuts.find((debut) => termes.has(debut));
    if (terme === undefined) {
      reste = reste.slice(1);
    } else {
      citees.push(termes.get(terme) as readonly string[]);
      reste = reste.slice(terme.split(' ').length);
    }
  }
  return citees;
}

function lieuDeCarte({ fichier, rang }: CarteSituee): string {
  return `${fichier}:cartes[${rang}]`;
}

/**
 * Les cartes posées avant une carte qu'elles emploient. Dans un module, chaque lien a sa ligne :
 * l'auteur peut y changer l'ordre. Entre deux modules, une ligne les compte : des chapitres
 * s'emploient souvent l'un l'autre, et aucun ordre n'y convient à tous les liens.
 */
function avertissementsDOrdre(cartes: readonly CarteSituee[]): ErreurContenu[] {
  const parId = new Map(cartes.map((situee) => [situee.carte.id, situee]));
  const posees = new Set<string>();
  const avertissements: ErreurContenu[] = [];
  const entreModules = new Map<string, { fichier: string; vers: string; liens: number }>();
  cartes.forEach(({ carte, fichier, rang }) => {
    carte.emploie?.forEach((id, n) => {
      if (posees.has(id)) return;
      const employee = parId.get(id) as CarteSituee;
      if (employee.fichier === fichier) {
        avertissements.push({
          fichier,
          lieu: `cartes[${rang}].emploie[${n}]`,
          message: `Cette carte est posée avant celle qu'elle emploie, cartes[${employee.rang}].`,
        });
        return;
      }
      const cle = `${fichier} ${employee.fichier}`;
      const { liens } = entreModules.get(cle) ?? { liens: 0 };
      entreModules.set(cle, { fichier, vers: employee.fichier, liens: liens + 1 });
    });
    posees.add(carte.id);
  });
  for (const { fichier, vers, liens } of entreModules.values()) {
    avertissements.push({
      fichier,
      lieu: '',
      message: `Liens « emploie » vers un module posé plus loin, ${vers} : ${liens}.`,
    });
  }
  return avertissements;
}

/** Les cartes par forme de leur terme ; une forme d'un acquis n'en a aucune. */
function indexerTermes(
  cartes: readonly CarteSituee[],
  acquis: readonly string[] | undefined,
): Map<string, string[]> {
  const termes = new Map<string, string[]>();
  const ajouter = (formes: Iterable<string>, ids: readonly string[]): void => {
    for (const forme of formes) {
      if (forme.length < LONGUEUR_MINIMALE_D_UN_TERME) continue;
      termes.set(forme, [...(termes.get(forme) ?? []), ...ids]);
    }
  };
  acquis?.forEach((terme) => {
    ajouter(formesDuTerme(terme), []);
  });
  for (const { carte } of cartes) ajouter(formesDeCarte(carte), [carte.id]);
  return termes;
}

/**
 * Les définitions qui citent le terme d'une autre carte sans la nommer dans `emploie`. Suivre tous
 * ces avertissements ne ferme jamais un cycle : un lien demandé compte aussitôt comme écrit, et ceux
 * qui vont vers une carte déjà posée passent d'abord. Un terme que porte une carte qui mène déjà à
 * celle-ci ne demande rien.
 */
function avertissementsDeLien(
  cartes: readonly CarteSituee[],
  acquis: readonly string[] | undefined,
): ErreurContenu[] {
  const termes = indexerTermes(cartes, acquis);
  const liens = new Map(cartes.map(({ carte }) => [carte.id, [...(carte.emploie ?? [])]]));
  const places = new Map(cartes.map(({ carte }, place) => [carte.id, place]));
  const placeDe = (id: string): number => places.get(id) as number;
  const citees = cartes.map(({ carte }) => citations(carte.verso, termes));
  const demandes: { place: number; vers: number }[] = [];

  for (const versLArriere of [true, false]) {
    cartes.forEach(({ carte }, place) => {
      const siens = liens.get(carte.id) as string[];
      for (const porteuses of citees[place]) {
        if (porteuses.some((id) => id === carte.id || siens.includes(id))) continue;
        if (porteuses.some((id) => mene(liens, id, carte.id))) continue;
        const [vers] = porteuses;
        // Stryker disable next-line EqualityOperator: seul `<=` est équivalent, une carte qui se cite elle-même est écartée plus haut. `>=` est tué par `lien_manquant_dit_les_deux_places_et_se_tait_une_fois_ecrit`
        if (vers === undefined || placeDe(vers) < place !== versLArriere) continue;
        siens.push(vers);
        demandes.push({ place, vers: placeDe(vers) });
      }
    });
  }

  return demandes
    .sort((a, b) => a.place - b.place)
    .map(({ place, vers }) => ({
      fichier: cartes[place].fichier,
      lieu: `cartes[${cartes[place].rang}].verso`,
      message: `Cette définition cite le terme de ${lieuDeCarte(cartes[vers])}, sans lien « emploie ».`,
    }));
}

/** À partir de ce nombre de cartes qui l'emploient, une notion mérite son explication (N5-D6). */
const EMPLOIS_D_UNE_NOTION_PIVOT = 5;

/** Combien de cartes emploient chacune ; une carte que rien n'emploie n'y est pas. */
function compterLesEmplois(cartes: readonly Carte[]): Map<string, number> {
  const comptes = new Map<string, number>();
  for (const { emploie } of cartes) {
    for (const id of emploie ?? []) comptes.set(id, (comptes.get(id) ?? 0) + 1);
  }
  return comptes;
}

/**
 * Les explications dont rien ne part en révision, et les notions très employées qui n'en ont pas
 * (N5-D6). Un cours sans explication n'en reçoit aucun.
 */
function avertissementsDExplication(situees: readonly CarteSituee[]): ErreurContenu[] {
  if (situees.every(({ carte }) => carte.explication === undefined)) return [];
  const emplois = compterLesEmplois(situees.map(({ carte }) => carte));
  return situees.flatMap(({ carte, fichier, rang }) => {
    const { explication, questions } = carte;
    const avertir = (lieu: string, message: string) => [
      { fichier, lieu: `cartes[${rang}]${lieu}`, message },
    ];
    if (explication !== undefined) {
      return explication.retenir === undefined && questions === undefined
        ? avertir(
            '.explication',
            'Rien de cette explication ne part en révision : ni retenir, ni question sur sa carte.',
          )
        : [];
    }
    const par = emplois.get(carte.id) ?? 0;
    return par >= EMPLOIS_D_UNE_NOTION_PIVOT
      ? avertir('', `${par} cartes emploient cette notion, qui n'a pas d'explication.`)
      : [];
  });
}

/**
 * Ce que l'auteur d'un cours sans erreur gagne à relire (N1-D4, N1-D5). Le second contrôle ne joue
 * que si le cours déclare son `public` : c'est dire qu'il suit la règle de fermeture.
 */
export function avertissementsDeNotions(
  cours: Pick<Cours, 'public' | 'acquis' | 'modules'>,
): ErreurContenu[] {
  const cartes = cartesSituees(cours.modules);
  return [
    ...avertissementsDOrdre(cartes),
    ...(cours.public === undefined ? [] : avertissementsDeLien(cartes, cours.acquis)),
    ...avertissementsDExplication(cartes),
  ];
}

export interface RapportDeNotions {
  cartes: number;
  liens: number;
  /** Les cartes employées, la plus employée d'abord ; à égalité, dans l'ordre du cours. */
  employees: { carte: Carte; par: number }[];
  /** La plus longue suite de cartes dont chacune emploie la suivante ; vide sans lien. */
  chaine: Carte[];
  /** Les cartes qui n'emploient rien et que rien n'emploie. */
  isolees: Carte[];
}

/** Le graphe d'un cours sans erreur, donc sans cycle, tel que `contenus:notions` l'écrit. */
export function rapportDeNotions(modules: readonly Module[]): RapportDeNotions {
  const cartes = cartesSituees(modules).map(({ carte }) => carte);
  const parId = new Map(cartes.map((carte) => [carte.id, carte]));
  const comptes = compterLesEmplois(cartes);

  const chaines = new Map<string, Carte[]>();
  const chaineDepuis = (carte: Carte): Carte[] => {
    const connue = chaines.get(carte.id);
    if (connue !== undefined) return connue;
    let suite: Carte[] = [];
    for (const id of carte.emploie ?? []) {
      const candidate = chaineDepuis(parId.get(id) as Carte);
      if (candidate.length > suite.length) suite = candidate;
    }
    const chaine = [carte, ...suite];
    chaines.set(carte.id, chaine);
    return chaine;
  };
  let chaine: Carte[] = [];
  for (const carte of cartes) {
    const candidate = chaineDepuis(carte);
    if (candidate.length > Math.max(chaine.length, 1)) chaine = candidate;
  }

  return {
    cartes: cartes.length,
    liens: [...comptes.values()].reduce((somme, compte) => somme + compte, 0),
    employees: cartes
      .flatMap((carte) => {
        const par = comptes.get(carte.id);
        return par === undefined ? [] : [{ carte, par }];
      })
      .sort((a, b) => b.par - a.par),
    chaine,
    isolees: cartes.filter((carte) => carte.emploie === undefined && !comptes.has(carte.id)),
  };
}
