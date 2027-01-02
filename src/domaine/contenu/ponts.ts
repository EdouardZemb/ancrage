import { parse } from 'yaml';
import { canonique } from '../cartes/reponses.js';
import type { Analyse } from './analyse-commun.js';
import { aDesDoublons, etatPropre, noterIdentifiant, signaler } from './analyse-commun.js';
import type { ErreurContenu } from './erreurs.js';
import type { Carte, Cours, Pont } from './modele.js';
import { type PontsEcrits, schemaDesPonts } from './schemas.js';

/*
 * `ponts.yaml`, à la racine d'un contenu (ADR-0028) : les questions qui demandent deux notions de deux
 * cours. Le fichier est facultatif. Un pont n'est dans aucun des deux cours : il ne sort qu'à qui peut
 * lire les deux (`acces.ts`).
 */

/** Le nom du fichier, à la racine du contenu. */
export const FICHIER_PONTS = 'ponts.yaml';

/** Les cartes d'un cours, par identifiant. */
export function cartesDuCours(cours: Cours): ReadonlyMap<string, Carte> {
  return new Map(
    cours.modules.flatMap((module) =>
      module.type === 'cartes'
        ? module.cartes.map((carte): [string, Carte] => [carte.id, carte])
        : [],
    ),
  );
}

/** Une notion est une carte du cours que le pont nomme au même rang (P2-D1). */
function controlerNotion(
  analyse: Analyse,
  cours: ReadonlyMap<string, ReadonlyMap<string, Carte>>,
  lieu: string,
  pont: PontsEcrits['ponts'][number],
  rang: 0 | 1,
): void {
  const cartes = cours.get(pont.cours[rang]);
  if (cartes === undefined) {
    const message = 'Aucun cours de ce contenu ne porte cet identifiant.';
    signaler(analyse, FICHIER_PONTS, `${lieu}.cours[${rang}]`, message);
  } else if (!cartes.has(pont.notions[rang])) {
    const message = 'Ce terme ne désigne aucune carte du cours nommé au même rang.';
    signaler(analyse, FICHIER_PONTS, `${lieu}.notions[${rang}]`, message);
  }
}

/**
 * Les ponts, contrôlés contre les cours lus. Les notions ne se cherchent que si tout a pu être lu : une
 * carte d'un fichier illisible y paraîtrait absente, alors que son fichier est déjà signalé.
 */
export function resoudrePonts(
  analyse: Analyse,
  ecrits: PontsEcrits,
  lus: readonly Cours[],
): Pont[] {
  const cours = new Map(lus.map((unCours) => [unCours.id, cartesDuCours(unCours)]));
  const paires = new Map<string, number>();
  return ecrits.ponts.map((ecrit, rang): Pont => {
    const lieu = `ponts[${rang}]`;
    noterIdentifiant(analyse, ecrit.id, FICHIER_PONTS, `${lieu}.id`);
    if (ecrit.cours[0] === ecrit.cours[1]) {
      const message = 'Un pont relie deux cours : le même est nommé deux fois.';
      signaler(analyse, FICHIER_PONTS, `${lieu}.cours`, message);
    } else if (analyse.complet) {
      controlerNotion(analyse, cours, lieu, ecrit, 0);
      controlerNotion(analyse, cours, lieu, ecrit, 1);
    }
    const paire = [...ecrit.notions].sort().join(' ');
    const premier = paires.get(paire);
    if (premier === undefined) paires.set(paire, rang);
    else {
      const message = `Ces deux notions sont déjà reliées, en ponts[${premier}].`;
      signaler(analyse, FICHIER_PONTS, `${lieu}.notions`, message);
    }
    if (aDesDoublons(ecrit.points.map(canonique))) {
      signaler(analyse, FICHIER_PONTS, `${lieu}.points`, 'Points en double.');
    }
    return {
      id: ecrit.id,
      cours: ecrit.cours,
      notions: ecrit.notions,
      question: ecrit.question,
      points: ecrit.points,
      ...(ecrit.aide === undefined ? {} : { aide: ecrit.aide }),
      ...etatPropre(ecrit.statut, ecrit.verifie_le),
    };
  });
}

/**
 * Le cours d'attache d'un pont ne change pas (P2-D2) : ses réponses sont rangées au journal de ce cours.
 * Un pont absent d'un côté ne dit rien : `ids.lock` garde les retraits.
 */
export function comparerAttaches(
  base: readonly Pick<Pont, 'id' | 'cours'>[],
  courant: readonly Pont[],
): ErreurContenu[] {
  const attaches = new Map(base.map(({ id, cours }) => [id, cours[0]]));
  return courant.flatMap(({ id, cours }, rang) => {
    const avant = attaches.get(id);
    if (avant === undefined || avant === cours[0]) return [];
    return [
      {
        fichier: FICHIER_PONTS,
        lieu: `ponts[${rang}].cours[0]`,
        message: `Le cours d'attache du pont ${id} a changé : ses réponses sont rangées dans le premier cours de la base. Remettre l'ordre d'avant, ou retirer ce pont et en écrire un autre.`,
      },
    ];
  });
}

/** Ce que `comparerAttaches` lit de la base. Un texte vide n'a aucun pont ; illisible, il lève. */
export function attachesEcrites(texte: string): Pick<Pont, 'id' | 'cours'>[] {
  if (texte === '') return [];
  return schemaDesPonts.parse(parse(texte)).ponts.map(({ id, cours }) => ({ id, cours }));
}
