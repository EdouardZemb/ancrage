import { type Analyse, signaler } from './analyse-commun.js';
import type { Module } from './modele.js';
import {
  acquisEnDouble,
  acquisQuiSontDesCartes,
  type CarteSituee,
  cartesSituees,
  type Liens,
} from './notions.js';

/*
 * Les refus du graphe des notions (lot N1). Ils attendent que tous les modules soient lus : une
 * carte peut en employer une d'un module posé plus loin.
 */

/**
 * Les liens qui ferment un cycle, trouvés en parcourant les cartes dans l'ordre du cours. Sans eux,
 * le graphe n'a plus de cycle. Une cible inconnue ne mène nulle part.
 */
function liensQuiFermentUnCycle(liens: Liens): { carte: string; vers: string }[] {
  const fermants: { carte: string; vers: string }[] = [];
  const enCours = new Set<string>();
  const finies = new Set<string>();
  const visiter = (carte: string): void => {
    if (finies.has(carte)) return;
    enCours.add(carte);
    for (const vers of liens.get(carte) ?? []) {
      if (enCours.has(vers)) fermants.push({ carte, vers });
      else visiter(vers);
    }
    enCours.delete(carte);
    finies.add(carte);
  };
  for (const carte of liens.keys()) visiter(carte);
  return fermants;
}

const EMPLOYEE = {
  soiMeme: "Une carte ne peut pas s'employer elle-même.",
  deuxFois: 'Carte employée deux fois.',
};
const RETENUE = {
  soiMeme: "L'explication d'une carte ne la retient pas elle-même.",
  deuxFois: 'Carte retenue deux fois.',
};

/**
 * `emploie` nomme d'autres cartes du cours, chacune une fois, sans cycle (N1-D1, N1-D2). Les liens d'une
 * question suivent la même règle, sauf le cycle : une situation peut employer une notion qui emploie la
 * sienne (N3-D1). Les cartes que retient une explication non plus n'entrent dans aucun cycle (N5-D5).
 */
function controlerEmplois(analyse: Analyse, cartes: readonly CarteSituee[]): void {
  const parId = new Map(cartes.map((situee) => [situee.carte.id, situee]));
  const refuser = (
    { fichier, rang }: CarteSituee,
    n: number,
    message: string,
    liste = 'emploie',
  ): void => signaler(analyse, fichier, `cartes[${rang}].${liste}[${n}]`, message);
  const controler = (
    situee: CarteSituee,
    citees: readonly string[] = [],
    liste?: string,
    mots = EMPLOYEE,
  ): void =>
    citees.forEach((citee, n) => {
      if (citee === situee.carte.id) {
        refuser(situee, n, mots.soiMeme, liste);
      } else if (!parId.has(citee)) {
        refuser(situee, n, 'Ce terme ne désigne aucune carte de ce cours.', liste);
      } else if (citees.indexOf(citee) < n) {
        refuser(situee, n, mots.deuxFois, liste);
      }
    });

  for (const situee of cartes) {
    controler(situee, situee.carte.emploie);
    situee.carte.questions?.forEach((question, n) => {
      controler(situee, question.emploie, `questions[${n}].emploie`);
    });
    controler(situee, situee.carte.explication?.retenir, 'explication.retenir', RETENUE);
  }

  // Un lien vers la carte elle-même, ou écrit deux fois, est déjà refusé : pas de second refus.
  const liens = new Map(
    cartes.map(({ carte: { id, emploie } }) => [
      id,
      [...new Set(emploie)].filter((employee) => employee !== id),
    ]),
  );
  for (const { carte, vers } of liensQuiFermentUnCycle(liens)) {
    const situee = parId.get(carte) as CarteSituee;
    refuser(
      situee,
      (situee.carte.emploie as string[]).indexOf(vers),
      'Ce lien ferme un cycle : la carte visée mène déjà à celle-ci, par « emploie ».',
    );
  }
}

/** `acquis` va avec `public`, sans doublon, et ne nomme aucune carte du cours (N1-D3). */
function controlerAcquis(
  analyse: Analyse,
  fichierCours: string,
  ecrit: { public?: string; acquis?: readonly string[] },
  cartes: readonly CarteSituee[],
): void {
  const { acquis } = ecrit;
  if (acquis === undefined) return;
  if (ecrit.public === undefined) {
    signaler(analyse, fichierCours, 'acquis', 'acquis demande public : à qui sont-ils acquis ?');
  }
  for (const rang of acquisEnDouble(acquis)) {
    signaler(analyse, fichierCours, `acquis[${rang}]`, 'Acquis en double.');
  }
  for (const rang of acquisQuiSontDesCartes(acquis, cartes)) {
    signaler(
      analyse,
      fichierCours,
      `acquis[${rang}]`,
      "Cet acquis est aussi une carte du cours : c'est l'un ou l'autre.",
    );
  }
}

export function controlerNotions(
  analyse: Analyse,
  fichierCours: string,
  ecrit: { public?: string; acquis?: readonly string[] },
  modules: readonly Module[],
): void {
  const cartes = cartesSituees(modules);
  controlerEmplois(analyse, cartes);
  controlerAcquis(analyse, fichierCours, ecrit, cartes);
}
